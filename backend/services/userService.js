const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const AppError = require('../utils/AppError');
const { ROLES, SECURITY, ROLE_PERMISSIONS, getPermissionsForRoles } = require('../config/constants');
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

const enrichUser = (user) => ({
  ...user,
  permissions: getPermissionsForRoles(user.roles),
});

const listRoles = async () => {
  const roles = await roleModel.findAllRoles();
  return roles.map((role) => ({
    ...role,
    permissions: ROLE_PERMISSIONS[role.roleKey] || [],
  }));
};

const getRoleByKey = async (roleKey) => {
  const role = await roleModel.findRoleByKey(roleKey);
  if (!role) {
    throw new AppError(404, 'Role not found', { code: 'ROLE_NOT_FOUND' });
  }
  return {
    ...role,
    permissions: ROLE_PERMISSIONS[role.roleKey] || [],
  };
};

const listUsers = async (query) => {
  const result = await userModel.listUsers(query);
  return {
    items: result.items,
    meta: result.meta,
  };
};

const getUserById = async (userId) => {
  const user = await userModel.findUserById(userId);
  if (!user) {
    throw new AppError(404, 'User not found', { code: 'USER_NOT_FOUND' });
  }
  return enrichUser(user);
};

const updateOwnProfile = async (actorUserId, updates, context = {}) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const updatedId = await userModel.updateUserFields(
      actorUserId,
      {
        ...(updates.givenName !== undefined ? { givenName: updates.givenName } : {}),
        ...(updates.familyName !== undefined ? { familyName: updates.familyName } : {}),
      },
      client
    );

    if (!updatedId) {
      throw new AppError(404, 'User not found', { code: 'USER_NOT_FOUND' });
    }

    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'user.profile_updated',
        entityType: 'user',
        entityId: actorUserId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {
          updatedFields: Object.keys(updates),
        },
      },
      client
    );

    const user = await userModel.findUserById(actorUserId, client);
    await client.query('COMMIT');
    return enrichUser(user);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const createUser = async (actorUserId, payload, context = {}) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const exists = await userModel.existsByEmail(payload.email, null, client);
    if (exists) {
      throw new AppError(409, 'An account with this email address already exists', {
        code: 'EMAIL_EXISTS',
      });
    }

    const dbRoles = await roleModel.findRolesByKeys(payload.roles, client);
    if (dbRoles.length !== payload.roles.length) {
      const foundKeys = new Set(dbRoles.map((r) => r.roleKey));
      const missing = payload.roles.filter((k) => !foundKeys.has(k));
      throw new AppError(400, `Unknown role(s): ${missing.join(', ')}`, {
        code: 'INVALID_ROLE',
      });
    }

    const passwordHash = await bcrypt.hash(payload.password, getBcryptRounds());

    const userId = await userModel.createUser(
      {
        email: payload.email,
        passwordHash,
        givenName: payload.givenName,
        familyName: payload.familyName,
        accountStatus: payload.accountStatus || 'active',
      },
      client
    );

    await userModel.assignRoles(
      userId,
      dbRoles.map((r) => r.id),
      actorUserId,
      client
    );

    if (payload.studentProfile) {
      await userModel.upsertStudentProfile(userId, payload.studentProfile, client);
    }

    if (payload.instructorProfile) {
      await userModel.upsertInstructorProfile(userId, payload.instructorProfile, client);
    }

    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'user.created',
        entityType: 'user',
        entityId: userId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {
          roles: payload.roles,
          accountStatus: payload.accountStatus || 'active',
          hasStudentProfile: Boolean(payload.studentProfile),
          hasInstructorProfile: Boolean(payload.instructorProfile),
        },
      },
      client
    );

    const user = await userModel.findUserById(userId, client);
    await client.query('COMMIT');
    return enrichUser(user);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const updateUser = async (actorUserId, targetUserId, updates, context = {}) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existing = await userModel.findUserById(targetUserId, client);
    if (!existing) {
      throw new AppError(404, 'User not found', { code: 'USER_NOT_FOUND' });
    }

    if (updates.email !== undefined) {
      const emailTaken = await userModel.existsByEmail(updates.email, targetUserId, client);
      if (emailTaken) {
        throw new AppError(409, 'An account with this email address already exists', {
          code: 'EMAIL_EXISTS',
        });
      }
    }

    if (updates.studentProfile && !existing.roles.includes(ROLES.STUDENT)) {
      throw new AppError(400, 'studentProfile requires the user to hold the student role', {
        code: 'ROLE_REQUIRED_FOR_PROFILE',
      });
    }

    if (updates.instructorProfile && !existing.roles.includes(ROLES.INSTRUCTOR)) {
      throw new AppError(400, 'instructorProfile requires the user to hold the instructor role', {
        code: 'ROLE_REQUIRED_FOR_PROFILE',
      });
    }

    const basicUpdates = {};
    if (updates.email !== undefined) basicUpdates.email = updates.email;
    if (updates.givenName !== undefined) basicUpdates.givenName = updates.givenName;
    if (updates.familyName !== undefined) basicUpdates.familyName = updates.familyName;

    if (Object.keys(basicUpdates).length > 0) {
      await userModel.updateUserFields(targetUserId, basicUpdates, client);
    }

    if (updates.studentProfile) {
      await userModel.upsertStudentProfile(targetUserId, updates.studentProfile, client);
    }

    if (updates.instructorProfile) {
      await userModel.upsertInstructorProfile(targetUserId, updates.instructorProfile, client);
    }

    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'user.updated',
        entityType: 'user',
        entityId: targetUserId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {
          updatedFields: Object.keys(updates),
        },
      },
      client
    );

    const updated = await userModel.findUserById(targetUserId, client);
    await client.query('COMMIT');
    return enrichUser(updated);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const updateUserStatus = async (actorUserId, targetUserId, { accountStatus, reason = null }, context = {}) => {
  if (actorUserId === targetUserId && accountStatus !== 'active') {
    throw new AppError(400, 'Administrators cannot deactivate, lock, or suspend their own account', {
      code: 'SELF_STATUS_CHANGE_DENIED',
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existing = await userModel.findUserById(targetUserId, client);
    if (!existing) {
      throw new AppError(404, 'User not found', { code: 'USER_NOT_FOUND' });
    }

    if (
      existing.roles.includes(ROLES.ADMINISTRATOR) &&
      existing.accountStatus === 'active' &&
      accountStatus !== 'active'
    ) {
      const activeAdminIds = await userModel.lockActiveAdministratorIds(client);
      if (activeAdminIds.length <= 1 && activeAdminIds.includes(targetUserId)) {
        throw new AppError(409, 'Cannot deactivate or lock the last active administrator', {
          code: 'LAST_ADMIN_GUARD',
        });
      }
    }

    await userModel.updateUserFields(targetUserId, { accountStatus }, client);

    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: accountStatus === 'inactive' ? 'user.deactivated' : 'user.status_updated',
        entityType: 'user',
        entityId: targetUserId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {
          previousStatus: existing.accountStatus,
          newStatus: accountStatus,
          ...(reason ? { reason } : {}),
        },
      },
      client
    );

    const updated = await userModel.findUserById(targetUserId, client);
    await client.query('COMMIT');
    return enrichUser(updated);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const replaceUserRoles = async (actorUserId, targetUserId, roleKeys, context = {}) => {
  if (actorUserId === targetUserId && !roleKeys.includes(ROLES.ADMINISTRATOR)) {
    throw new AppError(400, 'Administrators cannot remove the administrator role from themselves', {
      code: 'SELF_ROLE_REMOVAL_DENIED',
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existing = await userModel.findUserById(targetUserId, client);
    if (!existing) {
      throw new AppError(404, 'User not found', { code: 'USER_NOT_FOUND' });
    }

    const dbRoles = await roleModel.findRolesByKeys(roleKeys, client);
    if (dbRoles.length !== roleKeys.length) {
      throw new AppError(400, 'One or more specified roles do not exist', {
        code: 'INVALID_ROLE',
      });
    }

    const removingAdmin =
      existing.roles.includes(ROLES.ADMINISTRATOR) && !roleKeys.includes(ROLES.ADMINISTRATOR);
    if (removingAdmin && existing.accountStatus === 'active') {
      const activeAdminIds = await userModel.lockActiveAdministratorIds(client);
      if (activeAdminIds.length <= 1 && activeAdminIds.includes(targetUserId)) {
        throw new AppError(409, 'Cannot remove the administrator role from the last active administrator', {
          code: 'LAST_ADMIN_GUARD',
        });
      }
    }

    await userModel.replaceUserRoles(
      targetUserId,
      dbRoles.map((r) => r.id),
      actorUserId,
      client
    );

    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'user.roles_replaced',
        entityType: 'user',
        entityId: targetUserId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {
          previousRoles: existing.roles,
          newRoles: roleKeys,
        },
      },
      client
    );

    const updated = await userModel.findUserById(targetUserId, client);
    await client.query('COMMIT');
    return enrichUser(updated);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const assignUserRole = async (actorUserId, targetUserId, roleKey, context = {}) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existing = await userModel.findUserById(targetUserId, client);
    if (!existing) {
      throw new AppError(404, 'User not found', { code: 'USER_NOT_FOUND' });
    }

    const role = await roleModel.findRoleByKey(roleKey, client);
    if (!role) {
      throw new AppError(400, `Role "${roleKey}" does not exist`, { code: 'INVALID_ROLE' });
    }

    if (existing.roles.includes(roleKey)) {
      throw new AppError(409, `User already has the "${roleKey}" role`, {
        code: 'ROLE_ALREADY_ASSIGNED',
      });
    }

    await userModel.assignSingleRole(targetUserId, role.id, actorUserId, client);

    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'user.role_assigned',
        entityType: 'user',
        entityId: targetUserId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { roleKey },
      },
      client
    );

    const updated = await userModel.findUserById(targetUserId, client);
    await client.query('COMMIT');
    return enrichUser(updated);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const revokeUserRole = async (actorUserId, targetUserId, roleKey, context = {}) => {
  if (actorUserId === targetUserId && roleKey === ROLES.ADMINISTRATOR) {
    throw new AppError(400, 'Administrators cannot remove the administrator role from themselves', {
      code: 'SELF_ROLE_REMOVAL_DENIED',
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existing = await userModel.findUserById(targetUserId, client);
    if (!existing) {
      throw new AppError(404, 'User not found', { code: 'USER_NOT_FOUND' });
    }

    const role = await roleModel.findRoleByKey(roleKey, client);
    if (!role) {
      throw new AppError(404, `Role "${roleKey}" does not exist`, { code: 'ROLE_NOT_FOUND' });
    }

    if (!existing.roles.includes(roleKey)) {
      throw new AppError(404, `User does not have the "${roleKey}" role`, {
        code: 'ROLE_NOT_ASSIGNED',
      });
    }

    if (existing.roles.length <= 1) {
      throw new AppError(
        400,
        'Cannot remove a user’s only assigned role. Replace roles instead.',
        { code: 'MINIMUM_ROLE_REQUIRED' }
      );
    }

    if (roleKey === ROLES.ADMINISTRATOR && existing.accountStatus === 'active') {
      const activeAdminIds = await userModel.lockActiveAdministratorIds(client);
      if (activeAdminIds.length <= 1 && activeAdminIds.includes(targetUserId)) {
        throw new AppError(409, 'Cannot remove the administrator role from the last active administrator', {
          code: 'LAST_ADMIN_GUARD',
        });
      }
    }

    await userModel.removeUserRole(targetUserId, role.id, client);

    await auditLogModel.createAuditLog(
      {
        actorUserId,
        action: 'user.role_revoked',
        entityType: 'user',
        entityId: targetUserId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { roleKey },
      },
      client
    );

    const updated = await userModel.findUserById(targetUserId, client);
    await client.query('COMMIT');
    return enrichUser(updated);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

const deactivateUser = async (actorUserId, targetUserId, context = {}) => {
  return updateUserStatus(
    actorUserId,
    targetUserId,
    { accountStatus: 'inactive', reason: 'Deactivated by administrator' },
    context
  );
};

module.exports = {
  listRoles,
  getRoleByKey,
  listUsers,
  getUserById,
  updateOwnProfile,
  createUser,
  updateUser,
  updateUserStatus,
  replaceUserRoles,
  assignUserRole,
  revokeUserRole,
  deactivateUser,
};
