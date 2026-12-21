const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');
const {
  ROLES,
  ALL_ROLES,
  ROLE_PERMISSIONS,
  getPermissionsForRoles,
} = require('../config/constants');
const {
  isValidEmail,
  isValidUuid,
  isValidDateString,
  validatePasswordStrength,
  sanitizeIpAddress,
  validateRegisterBody,
  validateLoginBody,
  validateChangePasswordBody,
  validateUpdateOwnProfileBody,
  validateCreateUserBody,
  validateUpdateUserStatusBody,
  validateReplaceRolesBody,
  validateListUsersQuery,
} = require('../utils/validators');
const { signAccessToken, verifyAccessToken } = require('../utils/jwt');
const { authorize, authorizeSelfOrRoles, requirePermission } = require('../middleware/authorize');
const { validateParams } = require('../middleware/validate');
const { errorHandler } = require('../middleware/errorHandler');
const AppError = require('../utils/AppError');

const makeMockRes = () => {
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    headersSent: false,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      this.headersSent = true;
      return this;
    },
  };
  return res;
};

describe('ExamGuard Auth Constants & RBAC', () => {
  it('defines all six fixed system roles', () => {
    assert.deepEqual(
      [...ALL_ROLES].sort(),
      ['administrator', 'exam_coordinator', 'instructor', 'invigilator', 'moderator', 'student']
    );
  });

  it('maps permissions for all six roles and deduplicates combined permissions', () => {
    for (const roleKey of ALL_ROLES) {
      assert.ok(Array.isArray(ROLE_PERMISSIONS[roleKey]));
      assert.ok(ROLE_PERMISSIONS[roleKey].length > 0);
    }
    const combined = getPermissionsForRoles([ROLES.STUDENT, ROLES.INSTRUCTOR]);
    assert.ok(combined.includes('results:read_own'));
    assert.ok(combined.includes('marks:enter_assigned'));
    assert.equal(new Set(combined).size, combined.length);
  });

  it('enforces deny-by-default in authorize middleware', () => {
    let captured;
    const next = (err) => {
      captured = err;
    };

    authorize(ROLES.ADMINISTRATOR)({}, {}, next);
    assert.ok(captured instanceof AppError);
    assert.equal(captured.statusCode, 401);

    captured = null;
    authorize(ROLES.ADMINISTRATOR)({ user: { id: '1', roles: [ROLES.STUDENT] } }, {}, next);
    assert.ok(captured instanceof AppError);
    assert.equal(captured.statusCode, 403);

    captured = null;
    authorize()({ user: { id: '1', roles: [ROLES.ADMINISTRATOR] } }, {}, next);
    assert.ok(captured instanceof AppError);
    assert.equal(captured.statusCode, 403);

    captured = null;
    authorize(ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR)(
      { user: { id: '1', roles: [ROLES.EXAM_COORDINATOR] } },
      {},
      next
    );
    assert.equal(captured, undefined);
  });

  it('enforces object-level self-or-role access', () => {
    let captured;
    const next = (err) => {
      captured = err;
    };
    const mw = authorizeSelfOrRoles('id', ROLES.ADMINISTRATOR);

    mw({ user: { id: 'u-1', roles: [ROLES.STUDENT] }, params: { id: 'u-1' } }, {}, next);
    assert.equal(captured, undefined);

    captured = null;
    mw({ user: { id: 'u-1', roles: [ROLES.STUDENT] }, params: { id: 'u-2' } }, {}, next);
    assert.equal(captured.statusCode, 403);

    captured = null;
    mw({ user: { id: 'a-1', roles: [ROLES.ADMINISTRATOR] }, params: { id: 'u-2' } }, {}, next);
    assert.equal(captured, undefined);
  });

  it('enforces requirePermission middleware', () => {
    let captured;
    const next = (err) => {
      captured = err;
    };

    requirePermission('users:create')(
      { user: { permissions: ['profile:read_own'] } },
      {},
      next
    );
    assert.equal(captured.statusCode, 403);

    captured = null;
    requirePermission('users:create', 'users:read')(
      { user: { permissions: ['users:create', 'users:read'] } },
      {},
      next
    );
    assert.equal(captured, undefined);
  });
});

describe('ExamGuard Validators', () => {
  it('validates emails, UUIDs, dates, and IPs', () => {
    assert.equal(isValidEmail('Student@ExamGuard.edu'), true);
    assert.equal(isValidEmail('invalid-email'), false);
    assert.equal(isValidUuid('550e8400-e29b-41d4-a716-446655440000'), true);
    assert.equal(isValidUuid('not-a-uuid'), false);
    assert.equal(isValidDateString('2026-09-01'), true);
    assert.equal(isValidDateString('2026-02-30'), false);
    assert.equal(sanitizeIpAddress('::ffff:127.0.0.1'), '127.0.0.1');
    assert.equal(sanitizeIpAddress('::1'), '::1');
    assert.equal(sanitizeIpAddress('not-an-ip'), null);
  });

  it('enforces password complexity and 72-byte bcrypt ceiling', () => {
    assert.equal(validatePasswordStrength('StrongPass!1').length, 0);
    assert.ok(validatePasswordStrength('short1!A').length === 0);
    assert.ok(validatePasswordStrength('weakpass').length > 0);
    assert.ok(validatePasswordStrength('A'.repeat(73) + 'a1!').length > 0);
  });

  it('blocks privilege escalation during self-registration', () => {
    const res = validateRegisterBody({
      email: 'attacker@example.com',
      password: 'Password!1',
      givenName: 'Bad',
      familyName: 'Actor',
      role: 'administrator',
    });
    assert.ok(res.errors.length > 0);
    assert.equal(res.errors[0].field, 'role');

    const res2 = validateRegisterBody({
      email: 'attacker2@example.com',
      password: 'Password!1',
      givenName: 'Bad',
      familyName: 'Actor',
      roles: ['student', 'moderator'],
    });
    assert.ok(res2.errors.length > 0);
    assert.equal(res2.errors[0].field, 'roles');

    const ok = validateRegisterBody({
      email: '  Alice@ExamGuard.edu ',
      password: 'Password!1',
      givenName: ' Alice ',
      familyName: ' Khan ',
    });
    assert.equal(ok.errors.length, 0);
    assert.equal(ok.value.email, 'alice@examguard.edu');
    assert.equal(ok.value.givenName, 'Alice');
    assert.equal(ok.value.familyName, 'Khan');
  });

  it('validates login, password change, profile update, create user, status, roles, and query', () => {
    assert.equal(
      validateLoginBody({ email: 'a@b.com', password: 'x' }).errors.length,
      0
    );
    assert.ok(validateChangePasswordBody({ currentPassword: 'Password!1', newPassword: 'Password!1' }).errors.length > 0);
    assert.ok(validateUpdateOwnProfileBody({ email: 'x@y.com' }).errors.length > 0);
    assert.equal(validateUpdateOwnProfileBody({ givenName: 'New' }).errors.length, 0);
    assert.ok(validateCreateUserBody({
      email: 't@examguard.edu',
      password: 'Password!1',
      givenName: 'T',
      familyName: 'U',
      roles: ['instructor'],
      studentProfile: {
        studentNumber: 'S-1',
        programId: '550e8400-e29b-41d4-a716-446655440000',
      },
    }).errors.length > 0);
    assert.equal(validateUpdateUserStatusBody({ accountStatus: 'locked' }).errors.length, 0);
    assert.ok(validateUpdateUserStatusBody({ accountStatus: 'banned' }).errors.length > 0);
    assert.equal(validateReplaceRolesBody({ roles: ['instructor', 'moderator', 'instructor'] }).value.roles.length, 2);
    const q = validateListUsersQuery({ page: '2', limit: '10', role: 'student', status: 'active', sortBy: 'email', sortOrder: 'asc' });
    assert.equal(q.errors.length, 0);
    assert.equal(q.value.page, 2);
    assert.equal(q.value.limit, 10);
  });

  it('merges sequential validateParams middleware calls without clobbering', () => {
    const req = {
      params: { id: '550e8400-e29b-41d4-a716-446655440000', roleKey: 'moderator' },
    };
    const errors = [];
    validateParams((p) => ({ errors: [], value: { id: p.id } }))(req, {}, (e) => { if (e) errors.push(e); });
    validateParams((p) => ({ errors: [], value: { roleKey: p.roleKey } }))(req, {}, (e) => { if (e) errors.push(e); });
    assert.equal(errors.length, 0);
    assert.deepEqual(req.validated.params, {
      id: '550e8400-e29b-41d4-a716-446655440000',
      roleKey: 'moderator',
    });
  });
});

describe('ExamGuard JWT Utilities', () => {
  before(() => {
    process.env.JWT_SECRET = 'unit-test-secret-only-not-for-production';
    process.env.JWT_EXPIRES_IN = '15m';
  });

  it('signs and verifies access tokens cleanly', () => {
    const issued = signAccessToken({
      id: '550e8400-e29b-41d4-a716-446655440000',
      email: 'alice@examguard.edu',
      roles: [ROLES.STUDENT],
    });
    assert.equal(issued.tokenType, 'Bearer');
    assert.ok(issued.accessToken.split('.').length === 3);
    assert.ok(issued.expiresAt);

    const payload = verifyAccessToken(issued.accessToken);
    assert.equal(payload.sub, '550e8400-e29b-41d4-a716-446655440000');
    assert.equal(payload.email, 'alice@examguard.edu');
    assert.deepEqual(payload.roles, [ROLES.STUDENT]);
    assert.equal(payload.typ, 'access');
  });

  it('rejects tampered tokens', () => {
    const issued = signAccessToken({
      id: '550e8400-e29b-41d4-a716-446655440000',
      email: 'alice@examguard.edu',
      roles: [ROLES.STUDENT],
    });
    const tampered = issued.accessToken.slice(0, -2) + 'xx';
    assert.throws(() => verifyAccessToken(tampered));
  });
});

describe('ExamGuard Error Handler', () => {
  it('maps AppError, PG unique violation, and JWT errors to safe JSON envelopes', () => {
    const res1 = makeMockRes();
    errorHandler(new AppError(403, 'Forbidden test', { code: 'FORBIDDEN' }), {}, res1, () => {});
    assert.equal(res1.statusCode, 403);
    assert.equal(res1.body.success, false);
    assert.equal(res1.body.code, 'FORBIDDEN');

    const res2 = makeMockRes();
    errorHandler({ code: '23505', constraint: 'users_email_lower_uq' }, {}, res2, () => {});
    assert.equal(res2.statusCode, 409);
    assert.equal(res2.body.success, false);

    const res3 = makeMockRes();
    errorHandler({ name: 'TokenExpiredError' }, {}, res3, () => {});
    assert.equal(res3.statusCode, 401);
    assert.equal(res3.body.code, 'TOKEN_EXPIRED');
  });
});
