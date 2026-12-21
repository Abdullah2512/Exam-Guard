require('dotenv').config();
process.env.RATE_LIMIT_DISABLED = 'true';
process.env.NODE_ENV = 'test';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const app = require('../app');
const pool = require('../config/db');

let server;
let baseUrl;
const runTag = crypto.randomBytes(6).toString('hex');
const createdEmails = [];

let adminToken;
let adminUserId;
let studentToken;
let studentUserId;
let coordinatorToken;
let coordinatorUserId;
let managedUserId;

const api = async (method, path, { body, token } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await response.json();
  return { status: response.status, body: json, headers: response.headers };
};

before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;

  // Seed a temporary administrator directly in DB for RBAC tests
  const adminEmail = `test-admin-${runTag}@examguard.test`;
  createdEmails.push(adminEmail);
  const hash = await bcrypt.hash('AdminPass!123', 10);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const roleRes = await client.query(`SELECT id FROM roles WHERE role_key = 'administrator'`);
    const uRes = await client.query(
      `INSERT INTO users (email, password_hash, given_name, family_name, account_status)
       VALUES ($1, $2, 'Test', 'Admin', 'active')
       RETURNING id`,
      [adminEmail, hash]
    );
    adminUserId = uRes.rows[0].id;
    await client.query(
      `INSERT INTO user_roles (user_id, role_id, assigned_by) VALUES ($1, $2, $1)`,
      [adminUserId, roleRes.rows[0].id]
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

after(async () => {
  // Clean up test data. Note: audit_logs is append-only with ON DELETE RESTRICT
  // referencing users.id, so we deactivate synthetic test accounts rather than
  // violating immutable audit trail triggers.
  if (createdEmails.length > 0) {
    await pool.query(
      `UPDATE users
          SET account_status = 'inactive'
        WHERE lower(btrim(email)) = ANY($1::text[])`,
      [createdEmails.map((e) => e.toLowerCase())]
    );
  }
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

describe('ExamGuard Auth & User Management Integration (Live Neon DB)', () => {
  it('preserves root and DB health endpoints with security headers', async () => {
    const root = await api('GET', '/');
    assert.equal(root.status, 200);
    assert.equal(root.body.success, true);
    assert.equal(root.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(root.headers.get('x-frame-options'), 'DENY');
    assert.equal(root.headers.get('x-powered-by'), null);

    const dbHealth = await api('GET', '/api/health/db');
    assert.equal(dbHealth.status, 200);
    assert.equal(dbHealth.body.success, true);
  });

  it('rejects self-registration attempting privileged role escalation', async () => {
    const res = await api('POST', '/api/v1/auth/register', {
      body: {
        email: `escalate-${runTag}@examguard.test`,
        password: 'StudentPass!123',
        givenName: 'Evil',
        familyName: 'User',
        role: 'administrator',
      },
    });
    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  it('registers a student account securely and never exposes password_hash', async () => {
    const email = `Student-${runTag}@ExamGuard.test`;
    createdEmails.push(email);

    const res = await api('POST', '/api/v1/auth/register', {
      body: {
        email,
        password: 'StudentPass!123',
        givenName: 'Test',
        familyName: 'Student',
      },
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.email, email.toLowerCase());
    assert.deepEqual(res.body.data.user.roles, ['student']);
    assert.equal(res.body.data.user.password_hash, undefined);
    assert.equal(res.body.data.user.passwordHash, undefined);
    assert.ok(res.body.data.token.accessToken);
    assert.equal(res.headers.get('cache-control'), 'no-store');

    studentToken = res.body.data.token.accessToken;
    studentUserId = res.body.data.user.id;

    // Duplicate email (different casing) returns 409
    const dup = await api('POST', '/api/v1/auth/register', {
      body: {
        email: email.toUpperCase(),
        password: 'StudentPass!123',
        givenName: 'Dup',
        familyName: 'Student',
      },
    });
    assert.equal(dup.status, 409);
  });

  it('logs in admin and student, rejects wrong password cleanly', async () => {
    const bad = await api('POST', '/api/v1/auth/login', {
      body: {
        email: createdEmails[0],
        password: 'WrongPassword!1',
      },
    });
    assert.equal(bad.status, 401);
    assert.equal(bad.body.code, 'INVALID_CREDENTIALS');

    const adminLogin = await api('POST', '/api/v1/auth/login', {
      body: {
        email: createdEmails[0],
        password: 'AdminPass!123',
      },
    });
    assert.equal(adminLogin.status, 200);
    assert.deepEqual(adminLogin.body.data.user.roles, ['administrator']);
    assert.ok(adminLogin.body.data.user.lastLoginAt);
    adminToken = adminLogin.body.data.token.accessToken;
  });

  it('supports /auth/me, self profile read/update, and blocks unauthenticated access', async () => {
    const unauth = await api('GET', '/api/v1/auth/me');
    assert.equal(unauth.status, 401);

    const me = await api('GET', '/api/v1/auth/me', { token: studentToken });
    assert.equal(me.status, 200);
    assert.equal(me.body.data.id, studentUserId);

    const profileUpdate = await api('PATCH', '/api/v1/users/me', {
      token: studentToken,
      body: { givenName: 'UpdatedStudent', familyName: 'Tester' },
    });
    assert.equal(profileUpdate.status, 200);
    assert.equal(profileUpdate.body.data.givenName, 'UpdatedStudent');

    // Student cannot self-modify roles or email
    const forbiddenField = await api('PATCH', '/api/v1/users/me', {
      token: studentToken,
      body: { roles: ['administrator'] },
    });
    assert.equal(forbiddenField.status, 400);

    // Student can view own /users/:id but not another user's
    const own = await api('GET', `/api/v1/users/${studentUserId}`, { token: studentToken });
    assert.equal(own.status, 200);

    const other = await api('GET', `/api/v1/users/${adminUserId}`, { token: studentToken });
    assert.equal(other.status, 403);
  });

  it('enforces RBAC on /roles and /users admin endpoints', async () => {
    const studentList = await api('GET', '/api/v1/users', { token: studentToken });
    assert.equal(studentList.status, 403);

    const studentRoles = await api('GET', '/api/v1/roles', { token: studentToken });
    assert.equal(studentRoles.status, 403);

    const adminRoles = await api('GET', '/api/v1/roles', { token: adminToken });
    assert.equal(adminRoles.status, 200);
    assert.equal(adminRoles.body.data.length, 6);
  });

  it('allows admin to create users with any of the six roles, filter, update, and manage roles', async () => {
    const coordEmail = `coord-${runTag}@examguard.test`;
    createdEmails.push(coordEmail);
    const coordRes = await api('POST', '/api/v1/users', {
      token: adminToken,
      body: {
        email: coordEmail,
        password: 'CoordPass!123',
        givenName: 'Exam',
        familyName: 'Coordinator',
        roles: ['exam_coordinator'],
      },
    });
    assert.equal(coordRes.status, 201);
    coordinatorUserId = coordRes.body.data.id;

    const coordLogin = await api('POST', '/api/v1/auth/login', {
      body: { email: coordEmail, password: 'CoordPass!123' },
    });
    assert.equal(coordLogin.status, 200);
    coordinatorToken = coordLogin.body.data.token.accessToken;

    // Exam coordinator can view /roles but cannot manage /users
    assert.equal((await api('GET', '/api/v1/roles', { token: coordinatorToken })).status, 200);
    assert.equal((await api('GET', '/api/v1/users', { token: coordinatorToken })).status, 403);

    // Admin creates multi-role staff user (instructor + moderator)
    const staffEmail = `staff-${runTag}@examguard.test`;
    createdEmails.push(staffEmail);
    const staffRes = await api('POST', '/api/v1/users', {
      token: adminToken,
      body: {
        email: staffEmail,
        password: 'StaffPass!123',
        givenName: 'Faculty',
        familyName: 'Member',
        roles: ['instructor', 'moderator'],
      },
    });
    assert.equal(staffRes.status, 201);
    managedUserId = staffRes.body.data.id;
    assert.deepEqual([...staffRes.body.data.roles].sort(), ['instructor', 'moderator']);

    // Assign invigilator role
    const assign = await api('POST', `/api/v1/users/${managedUserId}/roles`, {
      token: adminToken,
      body: { roleKey: 'invigilator' },
    });
    assert.equal(assign.status, 200);
    assert.deepEqual(
      [...assign.body.data.roles].sort(),
      ['instructor', 'invigilator', 'moderator']
    );

    // Revoke invigilator role (verifies merged validateParams for :id and :roleKey)
    const revoke = await api('DELETE', `/api/v1/users/${managedUserId}/roles/invigilator`, {
      token: adminToken,
    });
    assert.equal(revoke.status, 200);
    assert.deepEqual([...revoke.body.data.roles].sort(), ['instructor', 'moderator']);

    // Replace roles atomically
    const replaced = await api('PUT', `/api/v1/users/${managedUserId}/roles`, {
      token: adminToken,
      body: { roles: ['moderator'] },
    });
    assert.equal(replaced.status, 200);
    assert.deepEqual(replaced.body.data.roles, ['moderator']);

    // Search & filter list users
    const filtered = await api(
      'GET',
      `/api/v1/users?search=${runTag}&role=moderator&status=active&page=1&limit=10`,
      { token: adminToken }
    );
    assert.equal(filtered.status, 200);
    assert.equal(filtered.body.data.length, 1);
    assert.equal(filtered.body.data[0].id, managedUserId);
    assert.equal(filtered.body.meta.total, 1);

    // Admin cannot deactivate self or remove own admin role
    const selfDeact = await api('DELETE', `/api/v1/users/${adminUserId}`, { token: adminToken });
    assert.equal(selfDeact.status, 400);
    const selfRoleRem = await api('DELETE', `/api/v1/users/${adminUserId}/roles/administrator`, {
      token: adminToken,
    });
    assert.equal(selfRoleRem.status, 400);
  });

  it('supports password change and immediate JWT rejection on account deactivation', async () => {
    const chg = await api('PATCH', '/api/v1/auth/change-password', {
      token: studentToken,
      body: {
        currentPassword: 'StudentPass!123',
        newPassword: 'NewStudentPass!456',
      },
    });
    assert.equal(chg.status, 200);

    // Old password fails, new password succeeds
    const oldLogin = await api('POST', '/api/v1/auth/login', {
      body: { email: createdEmails[1], password: 'StudentPass!123' },
    });
    assert.equal(oldLogin.status, 401);

    const newLogin = await api('POST', '/api/v1/auth/login', {
      body: { email: createdEmails[1], password: 'NewStudentPass!456' },
    });
    assert.equal(newLogin.status, 200);
    const freshToken = newLogin.body.data.token.accessToken;

    // Logout records audit log
    const out = await api('POST', '/api/v1/auth/logout', { token: freshToken });
    assert.equal(out.status, 200);

    // Deactivate student via DELETE /users/:id
    const deact = await api('DELETE', `/api/v1/users/${studentUserId}`, { token: adminToken });
    assert.equal(deact.status, 200);
    assert.equal(deact.body.data.accountStatus, 'inactive');

    // Existing JWT is immediately rejected by live DB status check
    const rejectedMe = await api('GET', '/api/v1/auth/me', { token: freshToken });
    assert.equal(rejectedMe.status, 403);
    assert.equal(rejectedMe.body.code, 'ACCOUNT_INACTIVE');

    // Login rejected for inactive account
    const rejectedLogin = await api('POST', '/api/v1/auth/login', {
      body: { email: createdEmails[1], password: 'NewStudentPass!456' },
    });
    assert.equal(rejectedLogin.status, 403);
    assert.equal(rejectedLogin.body.code, 'ACCOUNT_INACTIVE');

    // Verify audit trail entries were recorded
    const auditRes = await pool.query(
      `SELECT action FROM audit_logs WHERE entity_id = $1 ORDER BY event_at ASC`,
      [studentUserId]
    );
    const actions = auditRes.rows.map((r) => r.action);
    assert.ok(actions.includes('auth.register'));
    assert.ok(actions.includes('user.profile_updated'));
    assert.ok(actions.includes('auth.password_changed'));
    assert.ok(actions.includes('auth.logout'));
    assert.ok(actions.includes('user.deactivated'));
  });

  it('returns clean 404 and 400 errors for unknown routes and invalid UUIDs', async () => {
    const nf = await api('GET', '/api/v1/nonexistent-route');
    assert.equal(nf.status, 404);
    assert.equal(nf.body.success, false);

    const badId = await api('GET', '/api/v1/users/not-a-uuid', { token: adminToken });
    assert.equal(badId.status, 400);
    assert.equal(badId.body.code, 'VALIDATION_ERROR');
  });
});
