const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const AppError = require('../utils/AppError');
const { signAccessToken } = require('../utils/jwt');
const {
  ROLES,
  SECURITY,
  DEFAULT_ACCOUNT_STATUS,
  getPermissionsForRoles,
} = require('../config/constants');
const userModel = require('../models/userModel');
const roleModel = require('../models/roleModel');
const auditLogModel = require('../models/auditLogModel');

const getBcryptRounds = () => {
  const configured = Number.parseInt(process.env.BCRYPT_ROUNDS, 10);
  if (Number.isInteger(configured) && configured >= SECURITY.MIN_BCRYPT_ROUNDS && configured <= 15) {
    return configured;
  }
  return SECURITY.DEFAULT_BCRYPT_ROUNDS;
};

// Precomputed valid bcrypt hash used to reduce email-enumeration timing differences on login.
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('ExamGuard!DummyCompareValue1', 10);

const getDefaultRegistrationStatus = () => {
  const configured = process.env.DEFAULT_REGISTRATION_STATUS;
  if (configured === 'pending' || configured === 'active') {
    return configured;
  }
  return DEFAULT_ACCOUNT_STATUS;
};

const attachPermissions = (user) => ({
  ...user,
  permissions: getPermissionsForRoles(user.roles),
});

const register = async ({ email, password, givenName, familyName, studentProfile }, context = {}) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const exists = await userModel.existsByEmail(email, null, client);
    if (exists) {
      throw new AppError(409, 'An account with this email address already exists', {
        code: 'EMAIL_EXISTS',
      });
    }

    const studentRole = await roleModel.findRoleByKey(ROLES.STUDENT, client);
    if (!studentRole) {
      throw new AppError(500, 'System role configuration is incomplete', {
        code: 'ROLE_CONFIG_MISSING',
      });
    }

    const passwordHash = await bcrypt.hash(password, getBcryptRounds());
    const accountStatus = getDefaultRegistrationStatus();

    const userId = await userModel.createUser(
      {
        email,
        passwordHash,
        givenName,
        familyName,
        accountStatus,
      },
      client
    );

    await userModel.assignRoles(userId, [studentRole.id], userId, client);

    if (studentProfile) {
      await userModel.upsertStudentProfile(userId, studentProfile, client);
    }

    await auditLogModel.createAuditLog(
      {
        actorUserId: userId,
        action: 'auth.register',
        entityType: 'user',
        entityId: userId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {
          role: ROLES.STUDENT,
          accountStatus,
        },
      },
      client
    );

    const user = await userModel.findUserById(userId, client);
    await client.query('COMMIT');

    const userWithPermissions = attachPermissions(user);
    const token = accountStatus === 'active' ? signAccessToken(userWithPermissions) : null;

    return {
      user: userWithPermissions,
      ...(token ? { token } : {}),
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const login = async ({ email, password }, context = {}) => {
  const authUser = await userModel.findUserForAuthByEmail(email);

  if (!authUser) {
    await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
    throw new AppError(401, 'Invalid email or password', { code: 'INVALID_CREDENTIALS' });
  }

  const passwordValid = await bcrypt.compare(password, authUser.passwordHash);
  if (!passwordValid) {
    await auditLogModel.createAuditLog({
      actorUserId: authUser.id,
      action: 'auth.login_failed',
      entityType: 'user',
      entityId: authUser.id,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata: { reason: 'invalid_password' },
    });
    throw new AppError(401, 'Invalid email or password', { code: 'INVALID_CREDENTIALS' });
  }

  if (authUser.accountStatus === 'locked') {
    throw new AppError(403, 'Account is locked. Please contact an administrator', {
      code: 'ACCOUNT_LOCKED',
    });
  }

  if (authUser.accountStatus === 'inactive') {
    throw new AppError(403, 'Account is inactive. Please contact an administrator', {
      code: 'ACCOUNT_INACTIVE',
    });
  }

  if (authUser.accountStatus !== 'active') {
    throw new AppError(403, 'Account is pending activation. Please contact an administrator', {
      code: 'ACCOUNT_NOT_ACTIVE',
    });
  }

  const client = await pool.connect();
  let user;
  try {
    await client.query('BEGIN');
    await userModel.updateLastLoginAt(authUser.id, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId: authUser.id,
        action: 'auth.login',
        entityType: 'user',
        entityId: authUser.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { roles: authUser.roles },
      },
      client
    );
    user = await userModel.findUserById(authUser.id, client);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  const userWithPermissions = attachPermissions(user);
  const token = signAccessToken(userWithPermissions);

  return {
    user: userWithPermissions,
    token,
  };
};

const logout = async (actorUserId, context = {}) => {
  await auditLogModel.createAuditLog({
    actorUserId,
    action: 'auth.logout',
    entityType: 'user',
    entityId: actorUserId,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    metadata: {},
  });

  return { loggedOut: true };
};

const getCurrentUser = async (userId) => {
  const user = await userModel.findUserById(userId);
  if (!user) {
    throw new AppError(404, 'User not found', { code: 'USER_NOT_FOUND' });
  }
  return attachPermissions(user);
};

const changePassword = async (userId, { currentPassword, newPassword }, context = {}) => {
  const record = await userModel.findPasswordHashById(userId);
  if (!record) {
    throw new AppError(404, 'User not found', { code: 'USER_NOT_FOUND' });
  }

  const matches = await bcrypt.compare(currentPassword, record.password_hash);
  if (!matches) {
    throw new AppError(401, 'Current password is incorrect', {
      code: 'INVALID_CURRENT_PASSWORD',
    });
  }

  const newHash = await bcrypt.hash(newPassword, getBcryptRounds());
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await userModel.updateUserFields(userId, { passwordHash: newHash }, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId: userId,
        action: 'auth.password_changed',
        entityType: 'user',
        entityId: userId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {},
      },
      client
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  return { passwordChanged: true };
};

module.exports = {
  register,
  login,
  logout,
  getCurrentUser,
  changePassword,
};
