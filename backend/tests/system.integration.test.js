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
const { signAccessToken } = require('../utils/jwt');

let server;
let baseUrl;
const tag = crypto.randomBytes(4).toString('hex').toUpperCase();
const createdEmails = [];

let adminUser, coordUser, modUser, instUser, invigUser, stuUser;
let adminToken, coordToken, modToken, instToken, invigToken, stuToken;
let sessionId, notifId;

const api = async (method, path, { body, token } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('text/csv')) {
    return { status: res.status, text: await res.text(), contentType: ct };
  }
  return { status: res.status, body: await res.json(), contentType: ct };
};

const seedUser = async (roleKey, label) => {
  const email = `sys-${label}-${tag.toLowerCase()}@examguard.test`;
  createdEmails.push(email);
  const hash = await bcrypt.hash('TestPass!123', 10);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const roleRes = await client.query(`SELECT id FROM roles WHERE role_key = $1`, [roleKey]);
    const uRes = await client.query(
      `INSERT INTO users (email, password_hash, given_name, family_name, account_status)
       VALUES ($1, $2, $3, 'SYSTest', 'active') RETURNING id, email`,
      [email, hash, label]
    );
    const user = { id: uRes.rows[0].id, email: uRes.rows[0].email, roles: [roleKey] };
    await client.query(
      `INSERT INTO user_roles (user_id, role_id, assigned_by) VALUES ($1, $2, $1)`,
      [user.id, roleRes.rows[0].id]
    );
    await client.query('COMMIT');
    return user;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  adminUser = await seedUser('administrator', 'admin');
  coordUser = await seedUser('exam_coordinator', 'coord');
  modUser = await seedUser('moderator', 'mod');
  instUser = await seedUser('instructor', 'inst');
  invigUser = await seedUser('invigilator', 'invig');
  stuUser = await seedUser('student', 'stu');

  adminToken = signAccessToken(adminUser).accessToken;
  coordToken = signAccessToken(coordUser).accessToken;
  modToken = signAccessToken(modUser).accessToken;
  instToken = signAccessToken(instUser).accessToken;
  invigToken = signAccessToken(invigUser).accessToken;
  stuToken = signAccessToken(stuUser).accessToken;

  const sRes = await pool.query(`SELECT id FROM exam_sessions ORDER BY created_at DESC LIMIT 1`);
  sessionId = sRes.rows[0] ? sRes.rows[0].id : null;
});

after(async () => {
  try {
    if (createdEmails.length > 0) {
      await pool.query(
        `UPDATE users SET account_status = 'inactive' WHERE lower(btrim(email)) = ANY($1::text[])`,
        [createdEmails.map((e) => e.toLowerCase())]
      );
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  }
});

describe('ExamGuard System Management (Live Neon DB)', () => {
  it('supports deduplicated notifications, unread counts, and mark-read isolation', async () => {
    // Student cannot dispatch notifications
    assert.equal(
      (await api('POST', '/api/v1/notifications', {
        token: stuToken,
        body: { recipientUserId: stuUser.id, notificationType: 'exam_schedule', title: 'Hi', message: 'Blocked' },
      })).status,
      403
    );

    const dedupKey = `sys-dedup-${tag}`;
    const send1 = await api('POST', '/api/v1/notifications', {
      token: coordToken,
      body: {
        recipientUserId: stuUser.id,
        notificationType: 'exam_schedule',
        title: `Schedule Notice ${tag}`,
        message: 'Your exam schedule has been posted.',
        deduplicationKey: dedupKey,
      },
    });
    assert.equal(send1.status, 201);
    assert.equal(send1.body.data.created, true);
    notifId = send1.body.data.notification.id;

    // Duplicate send with same deduplicationKey returns 200 without duplicating row
    const send2 = await api('POST', '/api/v1/notifications', {
      token: coordToken,
      body: {
        recipientUserId: stuUser.id,
        notificationType: 'exam_schedule',
        title: `Schedule Notice ${tag}`,
        message: 'Your exam schedule has been posted.',
        deduplicationKey: dedupKey,
      },
    });
    assert.equal(send2.status, 200);
    assert.equal(send2.body.data.deduplicated, true);
    assert.equal(send2.body.data.notification.id, notifId);

    // Bulk send to two recipients (stu already has dedupKey)
    const bulk = await api('POST', '/api/v1/notifications/bulk', {
      token: coordToken,
      body: {
        recipientUserIds: [stuUser.id, invigUser.id],
        notificationType: 'exam_schedule',
        title: `Schedule Notice ${tag}`,
        message: 'Bulk notice',
        deduplicationKey: dedupKey,
      },
    });
    assert.equal(bulk.status, 201);
    assert.equal(bulk.body.data.createdCount, 1);
    assert.equal(bulk.body.data.deduplicatedCount, 1);

    // Another user cannot mark student's notification read
    assert.equal((await api('PATCH', `/api/v1/notifications/${notifId}/read`, { token: invigToken })).status, 404);

    // Student checks unread count -> marks single read -> checks 0
    assert.equal((await api('GET', '/api/v1/notifications/unread-count', { token: stuToken })).body.data.unreadCount, 1);
    const marked = await api('PATCH', `/api/v1/notifications/${notifId}/read`, { token: stuToken });
    assert.equal(marked.status, 200);
    assert.equal(marked.body.data.isRead, true);
    assert.equal((await api('GET', '/api/v1/notifications/unread-count', { token: stuToken })).body.data.unreadCount, 0);

    // Invigilator marks all read
    const markAll = await api('PATCH', '/api/v1/notifications/read-all', { token: invigToken });
    assert.equal(markAll.status, 200);
    assert.equal(markAll.body.data.markedCount, 1);
  });

  it('returns role-scoped dashboards for all six system roles', async () => {
    const checks = [
      [adminToken, 'administrator'],
      [coordToken, 'exam_coordinator'],
      [modToken, 'moderator'],
      [instToken, 'instructor'],
      [invigToken, 'invigilator'],
      [stuToken, 'student'],
    ];
    for (const [token, expectedRole] of checks) {
      const res = await api('GET', '/api/v1/dashboards/me', { token });
      assert.equal(res.status, 200);
      assert.equal(res.body.data.role, expectedRole);
      assert.ok(res.body.data.kpis);
    }
  });

  it('generates JSON and CSV reports with RBAC enforcement', async () => {
    assert.equal((await api('GET', '/api/v1/reports/exam-schedule', { token: stuToken })).status, 403);
    assert.equal((await api('GET', '/api/v1/reports/moderation-incidents', { token: invigToken })).status, 403);

    const schedJson = await api('GET', '/api/v1/reports/exam-schedule', { token: coordToken });
    assert.equal(schedJson.status, 200);
    assert.ok(Array.isArray(schedJson.body.data.rows));

    const schedCsv = await api('GET', '/api/v1/reports/exam-schedule?format=csv', { token: coordToken });
    assert.equal(schedCsv.status, 200);
    assert.ok(schedCsv.contentType.includes('text/csv'));
    assert.ok(schedCsv.text.startsWith('Term,Course Code,Section'));

    const modRep = await api('GET', '/api/v1/reports/moderation-incidents', { token: modToken });
    assert.equal(modRep.status, 200);
    assert.ok(Array.isArray(modRep.body.data.incidents));
    assert.ok(Array.isArray(modRep.body.data.paperModerations));

    const dutyRep = await api('GET', '/api/v1/reports/invigilator-duties?format=csv', { token: coordToken });
    assert.equal(dutyRep.status, 200);
    assert.ok(dutyRep.text.startsWith('Session Title,Course Code'));

    if (sessionId) {
      const award = await api('GET', `/api/v1/reports/award-list?examSessionId=${sessionId}`, { token: coordToken });
      assert.equal(award.status, 200);
      assert.ok(Array.isArray(award.body.data.rows));
    }
  });

  it('restricts audit log inspection strictly to administrators', async () => {
    for (const token of [coordToken, modToken, instToken, invigToken, stuToken]) {
      assert.equal((await api('GET', '/api/v1/audit-logs', { token })).status, 403);
    }

    const list = await api('GET', `/api/v1/audit-logs?action=system.notification&limit=10`, { token: adminToken });
    assert.equal(list.status, 200);
    assert.ok(list.body.data.length >= 1);

    const single = await api('GET', `/api/v1/audit-logs/${list.body.data[0].id}`, { token: adminToken });
    assert.equal(single.status, 200);
    assert.equal(single.body.data.id, list.body.data[0].id);
  });
});
