const ROLES = Object.freeze({
  STUDENT: 'student',
  INSTRUCTOR: 'instructor',
  EXAM_COORDINATOR: 'exam_coordinator',
  INVIGILATOR: 'invigilator',
  MODERATOR: 'moderator',
  ADMINISTRATOR: 'administrator',
});

const ALL_ROLES = Object.freeze(Object.values(ROLES));

const ACCOUNT_STATUSES = Object.freeze([
  'pending',
  'active',
  'inactive',
  'locked',
]);

const DEFAULT_ACCOUNT_STATUS = 'active';

const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.ADMINISTRATOR]: Object.freeze([
    'profile:read_own',
    'profile:update_own',
    'users:read',
    'users:create',
    'users:update',
    'users:manage_status',
    'users:manage_roles',
    'roles:read',
    'academics:manage',
    'settings:manage',
    'audit:read',
    'reports:read',
  ]),
  [ROLES.EXAM_COORDINATOR]: Object.freeze([
    'profile:read_own',
    'profile:update_own',
    'roles:read',
    'exams:manage',
    'rooms:manage',
    'seating:manage',
    'invigilators:assign',
    'reports:read',
  ]),
  [ROLES.INSTRUCTOR]: Object.freeze([
    'profile:read_own',
    'profile:update_own',
    'courses:read_assigned',
    'questions:manage_own',
    'papers:draft',
    'marks:enter_assigned',
  ]),
  [ROLES.MODERATOR]: Object.freeze([
    'profile:read_own',
    'profile:update_own',
    'questions:moderate',
    'papers:moderate',
    'results:moderate',
  ]),
  [ROLES.INVIGILATOR]: Object.freeze([
    'profile:read_own',
    'profile:update_own',
    'sessions:read_assigned',
    'seating:read_assigned',
    'attendance:mark_assigned',
    'incidents:report_assigned',
  ]),
  [ROLES.STUDENT]: Object.freeze([
    'profile:read_own',
    'profile:update_own',
    'courses:read_own',
    'exams:read_own',
    'seating:read_own',
    'results:read_own',
    'rechecking:request_own',
  ]),
});

const PAGINATION = Object.freeze({
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
});

const USER_SORT_FIELDS = Object.freeze({
  createdAt: 'u.created_at',
  updatedAt: 'u.updated_at',
  email: 'lower(btrim(u.email))',
  givenName: 'lower(btrim(u.given_name))',
  familyName: 'lower(btrim(u.family_name))',
  accountStatus: 'u.account_status',
  lastLoginAt: 'u.last_login_at',
});

const SECURITY = Object.freeze({
  MIN_PASSWORD_LENGTH: 8,
  MAX_PASSWORD_BYTES: 72, // bcrypt silently truncates input beyond 72 bytes
  DEFAULT_BCRYPT_ROUNDS: 12,
  MIN_BCRYPT_ROUNDS: 10,
  DEFAULT_JWT_EXPIRES_IN: '1h',
  JWT_ALGORITHM: 'HS256',
});

const getPermissionsForRoles = (roles = []) => {
  const permissionSet = new Set();
  for (const roleKey of roles) {
    const perms = ROLE_PERMISSIONS[roleKey];
    if (perms) {
      for (const perm of perms) {
        permissionSet.add(perm);
      }
    }
  }
  return Array.from(permissionSet);
};

module.exports = {
  ROLES,
  ALL_ROLES,
  ACCOUNT_STATUSES,
  DEFAULT_ACCOUNT_STATUS,
  ROLE_PERMISSIONS,
  PAGINATION,
  USER_SORT_FIELDS,
  SECURITY,
  getPermissionsForRoles,
};
