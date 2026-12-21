const pool = require('../config/db');

const mapRoleRow = (row) => ({
  id: row.id,
  roleKey: row.role_key,
  roleName: row.role_name,
  description: row.description,
  createdAt: row.created_at,
});

const findAllRoles = async (client = pool) => {
  const result = await client.query(
    `SELECT id, role_key, role_name, description, created_at
       FROM roles
      ORDER BY role_name ASC`
  );
  return result.rows.map(mapRoleRow);
};

const findRoleByKey = async (roleKey, client = pool) => {
  const result = await client.query(
    `SELECT id, role_key, role_name, description, created_at
       FROM roles
      WHERE role_key = $1`,
    [roleKey]
  );
  return result.rows[0] ? mapRoleRow(result.rows[0]) : null;
};

const findRolesByKeys = async (roleKeys, client = pool) => {
  if (!Array.isArray(roleKeys) || roleKeys.length === 0) {
    return [];
  }
  const result = await client.query(
    `SELECT id, role_key, role_name, description, created_at
       FROM roles
      WHERE role_key = ANY($1::text[])
      ORDER BY role_name ASC`,
    [roleKeys]
  );
  return result.rows.map(mapRoleRow);
};

module.exports = {
  findAllRoles,
  findRoleByKey,
  findRolesByKeys,
};
