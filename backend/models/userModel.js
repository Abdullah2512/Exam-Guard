const pool = require('../config/db');
const { USER_SORT_FIELDS } = require('../config/constants');

const USER_DETAIL_SELECT = `
  SELECT
    u.id,
    u.email,
    u.given_name,
    u.family_name,
    u.account_status,
    u.last_login_at,
    u.created_at,
    u.updated_at,
    COALESCE(
      (
        SELECT ARRAY_AGG(r.role_key ORDER BY r.role_key)
          FROM user_roles ur
          JOIN roles r ON r.id = ur.role_id
         WHERE ur.user_id = u.id
      ),
      ARRAY[]::text[]
    ) AS roles,
    sp.student_number,
    sp.program_id,
    sp.admitted_on,
    p.program_code,
    p.name AS program_name,
    ip.employee_number,
    ip.department_id,
    d.department_code,
    d.name AS department_name
  FROM users u
  LEFT JOIN student_profiles sp ON sp.user_id = u.id
  LEFT JOIN programs p ON p.id = sp.program_id
  LEFT JOIN instructor_profiles ip ON ip.user_id = u.id
  LEFT JOIN departments d ON d.id = ip.department_id
`;

const mapUserRow = (row) => ({
  id: row.id,
  email: row.email,
  givenName: row.given_name,
  familyName: row.family_name,
  accountStatus: row.account_status,
  roles: Array.isArray(row.roles) ? row.roles : [],
  lastLoginAt: row.last_login_at,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  studentProfile: row.student_number
    ? {
        studentNumber: row.student_number,
        programId: row.program_id,
        programCode: row.program_code,
        programName: row.program_name,
        admittedOn: row.admitted_on,
      }
    : null,
  instructorProfile: row.employee_number
    ? {
        employeeNumber: row.employee_number,
        departmentId: row.department_id,
        departmentCode: row.department_code,
        departmentName: row.department_name,
      }
    : null,
});

const findUserById = async (userId, client = pool) => {
  const result = await client.query(`${USER_DETAIL_SELECT} WHERE u.id = $1`, [userId]);
  return result.rows[0] ? mapUserRow(result.rows[0]) : null;
};

const findUserAuthContextById = async (userId, client = pool) => {
  const result = await client.query(
    `SELECT
        u.id,
        u.email,
        u.given_name,
        u.family_name,
        u.account_status,
        COALESCE(
          (
            SELECT ARRAY_AGG(r.role_key ORDER BY r.role_key)
              FROM user_roles ur
              JOIN roles r ON r.id = ur.role_id
             WHERE ur.user_id = u.id
          ),
          ARRAY[]::text[]
        ) AS roles
       FROM users u
      WHERE u.id = $1`,
    [userId]
  );

  if (!result.rows[0]) return null;
  const row = result.rows[0];
  return {
    id: row.id,
    email: row.email,
    givenName: row.given_name,
    familyName: row.family_name,
    accountStatus: row.account_status,
    roles: Array.isArray(row.roles) ? row.roles : [],
  };
};

// Dedicated auth-only lookup that includes password_hash.
// Must never be returned directly in API responses.
const findUserForAuthByEmail = async (email, client = pool) => {
  const result = await client.query(
    `SELECT
        u.id,
        u.email,
        u.password_hash,
        u.given_name,
        u.family_name,
        u.account_status,
        u.last_login_at,
        COALESCE(
          (
            SELECT ARRAY_AGG(r.role_key ORDER BY r.role_key)
              FROM user_roles ur
              JOIN roles r ON r.id = ur.role_id
             WHERE ur.user_id = u.id
          ),
          ARRAY[]::text[]
        ) AS roles
       FROM users u
      WHERE lower(btrim(u.email)) = lower(btrim($1))`,
    [email]
  );

  if (!result.rows[0]) return null;
  const row = result.rows[0];
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    givenName: row.given_name,
    familyName: row.family_name,
    accountStatus: row.account_status,
    lastLoginAt: row.last_login_at,
    roles: Array.isArray(row.roles) ? row.roles : [],
  };
};

const findPasswordHashById = async (userId, client = pool) => {
  const result = await client.query(
    `SELECT id, password_hash FROM users WHERE id = $1`,
    [userId]
  );
  return result.rows[0] || null;
};

const existsByEmail = async (email, excludeUserId = null, client = pool) => {
  const params = [email];
  let sql = `SELECT 1 FROM users WHERE lower(btrim(email)) = lower(btrim($1))`;
  if (excludeUserId) {
    params.push(excludeUserId);
    sql += ` AND id <> $2`;
  }
  const result = await client.query(sql, params);
  return result.rowCount > 0;
};

const createUser = async (
  { email, passwordHash, givenName, familyName, accountStatus = 'active' },
  client = pool
) => {
  const result = await client.query(
    `INSERT INTO users (email, password_hash, given_name, family_name, account_status)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [email, passwordHash, givenName, familyName, accountStatus]
  );
  return result.rows[0].id;
};

const updateUserFields = async (userId, fields, client = pool) => {
  const setClauses = [];
  const params = [];
  let idx = 1;

  if (fields.email !== undefined) {
    setClauses.push(`email = $${idx++}`);
    params.push(fields.email);
  }
  if (fields.givenName !== undefined) {
    setClauses.push(`given_name = $${idx++}`);
    params.push(fields.givenName);
  }
  if (fields.familyName !== undefined) {
    setClauses.push(`family_name = $${idx++}`);
    params.push(fields.familyName);
  }
  if (fields.accountStatus !== undefined) {
    setClauses.push(`account_status = $${idx++}`);
    params.push(fields.accountStatus);
  }
  if (fields.passwordHash !== undefined) {
    setClauses.push(`password_hash = $${idx++}`);
    params.push(fields.passwordHash);
  }

  if (setClauses.length === 0) {
    return null;
  }

  params.push(userId);
  const result = await client.query(
    `UPDATE users
        SET ${setClauses.join(', ')}
      WHERE id = $${idx}
      RETURNING id`,
    params
  );

  return result.rows[0] ? result.rows[0].id : null;
};

const updateLastLoginAt = async (userId, client = pool) => {
  await client.query(`UPDATE users SET last_login_at = now() WHERE id = $1`, [userId]);
};

const assignRoles = async (userId, roleIds, assignedBy = null, client = pool) => {
  if (!Array.isArray(roleIds) || roleIds.length === 0) return;

  for (const roleId of roleIds) {
    await client.query(
      `INSERT INTO user_roles (user_id, role_id, assigned_by)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, role_id) DO NOTHING`,
      [userId, roleId, assignedBy]
    );
  }
};

const assignSingleRole = async (userId, roleId, assignedBy = null, client = pool) => {
  const result = await client.query(
    `INSERT INTO user_roles (user_id, role_id, assigned_by)
     VALUES ($1, $2, $3)
     RETURNING user_id, role_id, assigned_at`,
    [userId, roleId, assignedBy]
  );
  return result.rows[0];
};

const replaceUserRoles = async (userId, roleIds, assignedBy = null, client = pool) => {
  await client.query(`DELETE FROM user_roles WHERE user_id = $1`, [userId]);
  await assignRoles(userId, roleIds, assignedBy, client);
};

const removeUserRole = async (userId, roleId, client = pool) => {
  const result = await client.query(
    `DELETE FROM user_roles WHERE user_id = $1 AND role_id = $2 RETURNING user_id`,
    [userId, roleId]
  );
  return result.rowCount > 0;
};

const upsertStudentProfile = async (
  userId,
  { studentNumber, programId, admittedOn = null },
  client = pool
) => {
  await client.query(
    `INSERT INTO student_profiles (user_id, student_number, program_id, admitted_on)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id) DO UPDATE
       SET student_number = EXCLUDED.student_number,
           program_id = EXCLUDED.program_id,
           admitted_on = EXCLUDED.admitted_on`,
    [userId, studentNumber, programId, admittedOn]
  );
};

const upsertInstructorProfile = async (
  userId,
  { employeeNumber, departmentId },
  client = pool
) => {
  await client.query(
    `INSERT INTO instructor_profiles (user_id, employee_number, department_id)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id) DO UPDATE
       SET employee_number = EXCLUDED.employee_number,
           department_id = EXCLUDED.department_id`,
    [userId, employeeNumber, departmentId]
  );
};

// Locks and returns IDs of currently active administrators inside a transaction.
const lockActiveAdministratorIds = async (client) => {
  const result = await client.query(
    `SELECT u.id
       FROM users u
       JOIN user_roles ur ON ur.user_id = u.id
       JOIN roles r ON r.id = ur.role_id
      WHERE r.role_key = 'administrator'
        AND u.account_status = 'active'
      FOR UPDATE OF u`
  );
  return result.rows.map((row) => row.id);
};

const listUsers = async (
  { page, limit, search, role, status, sortBy = 'createdAt', sortOrder = 'desc' },
  client = pool
) => {
  const whereClauses = [];
  const params = [];
  let idx = 1;

  if (search) {
    params.push(`%${search}%`);
    whereClauses.push(
      `(u.email ILIKE $${idx} OR u.given_name ILIKE $${idx} OR u.family_name ILIKE $${idx} OR (u.given_name || ' ' || u.family_name) ILIKE $${idx})`
    );
    idx += 1;
  }

  if (status) {
    params.push(status);
    whereClauses.push(`u.account_status = $${idx}`);
    idx += 1;
  }

  if (role) {
    params.push(role);
    whereClauses.push(
      `EXISTS (
         SELECT 1
           FROM user_roles ur_f
           JOIN roles r_f ON r_f.id = ur_f.role_id
          WHERE ur_f.user_id = u.id
            AND r_f.role_key = $${idx}
       )`
    );
    idx += 1;
  }

  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
  const sortExpr = USER_SORT_FIELDS[sortBy] || USER_SORT_FIELDS.createdAt;
  const orderDir = sortOrder === 'asc' ? 'ASC' : 'DESC';

  const countResult = await client.query(
    `SELECT COUNT(*)::int AS total FROM users u ${whereSql}`,
    params
  );
  const total = countResult.rows[0].total;

  const offset = (page - 1) * limit;
  const listParams = [...params, limit, offset];

  const rowsResult = await client.query(
    `${USER_DETAIL_SELECT}
     ${whereSql}
     ORDER BY ${sortExpr} ${orderDir} NULLS LAST, u.id ASC
     LIMIT $${idx} OFFSET $${idx + 1}`,
    listParams
  );

  return {
    items: rowsResult.rows.map(mapUserRow),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
};

module.exports = {
  findUserById,
  findUserAuthContextById,
  findUserForAuthByEmail,
  findPasswordHashById,
  existsByEmail,
  createUser,
  updateUserFields,
  updateLastLoginAt,
  assignRoles,
  assignSingleRole,
  replaceUserRoles,
  removeUserRole,
  upsertStudentProfile,
  upsertInstructorProfile,
  lockActiveAdministratorIds,
  listUsers,
};
