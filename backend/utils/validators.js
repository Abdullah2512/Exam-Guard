const net = require('node:net');
const {
  ALL_ROLES,
  ACCOUNT_STATUSES,
  PAGINATION,
  USER_SORT_FIELDS,
  SECURITY,
  ROLES,
} = require('../config/constants');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const isNonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0;

const normalizeEmail = (email) => (typeof email === 'string' ? email.trim().toLowerCase() : '');

const isValidEmail = (email) => {
  if (typeof email !== 'string') return false;
  const normalized = normalizeEmail(email);
  return normalized.length >= 5 && normalized.length <= 254 && EMAIL_REGEX.test(normalized);
};

const isValidUuid = (value) => typeof value === 'string' && UUID_REGEX.test(value.trim());

const isValidDateString = (value) => {
  if (typeof value !== 'string' || !DATE_REGEX.test(value.trim())) return false;
  const [y, m, d] = value.trim().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

const validatePasswordStrength = (password, field = 'password') => {
  const errors = [];
  if (typeof password !== 'string' || password.length === 0) {
    errors.push({ field, message: `${field} is required` });
    return errors;
  }

  if (password.length < SECURITY.MIN_PASSWORD_LENGTH) {
    errors.push({
      field,
      message: `${field} must be at least ${SECURITY.MIN_PASSWORD_LENGTH} characters long`,
    });
  }

  if (Buffer.byteLength(password, 'utf8') > SECURITY.MAX_PASSWORD_BYTES) {
    errors.push({
      field,
      message: `${field} must not exceed ${SECURITY.MAX_PASSWORD_BYTES} bytes`,
    });
  }

  if (!/[a-z]/.test(password)) {
    errors.push({ field, message: `${field} must contain at least one lowercase letter` });
  }
  if (!/[A-Z]/.test(password)) {
    errors.push({ field, message: `${field} must contain at least one uppercase letter` });
  }
  if (!/[0-9]/.test(password)) {
    errors.push({ field, message: `${field} must contain at least one digit` });
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    errors.push({ field, message: `${field} must contain at least one special character` });
  }

  return errors;
};

const sanitizeIpAddress = (ip) => {
  if (typeof ip !== 'string' || ip.trim().length === 0) return null;
  const trimmed = ip.trim();
  const stripped = trimmed.startsWith('::ffff:') ? trimmed.slice(7) : trimmed;
  return net.isIP(stripped) ? stripped : null;
};

const validateName = (value, field, errors) => {
  if (!isNonEmptyString(value)) {
    errors.push({ field, message: `${field} is required` });
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length > 100) {
    errors.push({ field, message: `${field} must not exceed 100 characters` });
    return null;
  }
  return trimmed;
};

const validateRoleKey = (roleKey) => typeof roleKey === 'string' && ALL_ROLES.includes(roleKey.trim());

const validateRolesArray = (roles, field = 'roles', errors = []) => {
  if (!Array.isArray(roles) || roles.length === 0) {
    errors.push({ field, message: 'At least one valid role is required' });
    return [];
  }

  const normalized = [];
  const seen = new Set();

  for (const raw of roles) {
    if (typeof raw !== 'string') {
      errors.push({ field, message: 'Each role must be a string' });
      continue;
    }
    const key = raw.trim();
    if (!ALL_ROLES.includes(key)) {
      errors.push({
        field,
        message: `Invalid role "${key}". Allowed roles: ${ALL_ROLES.join(', ')}`,
      });
      continue;
    }
    if (!seen.has(key)) {
      seen.add(key);
      normalized.push(key);
    }
  }

  return normalized;
};

const validateStudentProfile = (profile, errors) => {
  if (profile === undefined) return undefined;
  if (profile === null) return null;
  if (typeof profile !== 'object' || Array.isArray(profile)) {
    errors.push({ field: 'studentProfile', message: 'studentProfile must be an object' });
    return undefined;
  }

  const studentNumber = isNonEmptyString(profile.studentNumber) ? profile.studentNumber.trim() : null;
  if (!studentNumber) {
    errors.push({ field: 'studentProfile.studentNumber', message: 'studentNumber is required' });
  } else if (studentNumber.length > 64) {
    errors.push({ field: 'studentProfile.studentNumber', message: 'studentNumber must not exceed 64 characters' });
  }

  const programId = typeof profile.programId === 'string' ? profile.programId.trim() : null;
  if (!programId || !isValidUuid(programId)) {
    errors.push({ field: 'studentProfile.programId', message: 'programId must be a valid UUID' });
  }

  let admittedOn = null;
  if (profile.admittedOn !== undefined && profile.admittedOn !== null && profile.admittedOn !== '') {
    if (!isValidDateString(profile.admittedOn)) {
      errors.push({
        field: 'studentProfile.admittedOn',
        message: 'admittedOn must be a valid date in YYYY-MM-DD format',
      });
    } else {
      admittedOn = profile.admittedOn.trim();
    }
  }

  return { studentNumber, programId, admittedOn };
};

const validateInstructorProfile = (profile, errors) => {
  if (profile === undefined) return undefined;
  if (profile === null) return null;
  if (typeof profile !== 'object' || Array.isArray(profile)) {
    errors.push({ field: 'instructorProfile', message: 'instructorProfile must be an object' });
    return undefined;
  }

  const employeeNumber = isNonEmptyString(profile.employeeNumber) ? profile.employeeNumber.trim() : null;
  if (!employeeNumber) {
    errors.push({ field: 'instructorProfile.employeeNumber', message: 'employeeNumber is required' });
  } else if (employeeNumber.length > 64) {
    errors.push({ field: 'instructorProfile.employeeNumber', message: 'employeeNumber must not exceed 64 characters' });
  }

  const departmentId = typeof profile.departmentId === 'string' ? profile.departmentId.trim() : null;
  if (!departmentId || !isValidUuid(departmentId)) {
    errors.push({ field: 'instructorProfile.departmentId', message: 'departmentId must be a valid UUID' });
  }

  return { employeeNumber, departmentId };
};

// Request validators returning { errors, value }
const validateRegisterBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }

  if (body.role !== undefined && body.role !== ROLES.STUDENT) {
    errors.push({
      field: 'role',
      message: 'Self-registration is restricted to the student role',
    });
  }

  if (body.roles !== undefined) {
    const requested = Array.isArray(body.roles) ? body.roles : [body.roles];
    const hasNonStudent = requested.some((r) => r !== ROLES.STUDENT);
    if (hasNonStudent) {
      errors.push({
        field: 'roles',
        message: 'Self-registration is restricted to the student role',
      });
    }
  }

  const email = normalizeEmail(body.email);
  if (!isValidEmail(email)) {
    errors.push({ field: 'email', message: 'A valid email address is required' });
  }

  errors.push(...validatePasswordStrength(body.password, 'password'));
  const givenName = validateName(body.givenName, 'givenName', errors);
  const familyName = validateName(body.familyName, 'familyName', errors);
  const studentProfile =
    body.studentProfile !== undefined ? validateStudentProfile(body.studentProfile, errors) : undefined;

  return {
    errors,
    value: {
      email,
      password: body.password,
      givenName,
      familyName,
      ...(studentProfile !== undefined ? { studentProfile } : {}),
    },
  };
};

const validateLoginBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }

  const email = normalizeEmail(body.email);
  if (!isValidEmail(email)) {
    errors.push({ field: 'email', message: 'A valid email address is required' });
  }

  if (typeof body.password !== 'string' || body.password.length === 0) {
    errors.push({ field: 'password', message: 'password is required' });
  }

  return {
    errors,
    value: {
      email,
      password: body.password,
    },
  };
};

const validateChangePasswordBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }

  if (typeof body.currentPassword !== 'string' || body.currentPassword.length === 0) {
    errors.push({ field: 'currentPassword', message: 'currentPassword is required' });
  }

  errors.push(...validatePasswordStrength(body.newPassword, 'newPassword'));

  if (
    typeof body.currentPassword === 'string' &&
    typeof body.newPassword === 'string' &&
    body.currentPassword === body.newPassword
  ) {
    errors.push({
      field: 'newPassword',
      message: 'newPassword must be different from currentPassword',
    });
  }

  return {
    errors,
    value: {
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
    },
  };
};

const validateUpdateOwnProfileBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }

  const forbiddenFields = ['email', 'roles', 'role', 'accountStatus', 'account_status', 'password', 'passwordHash', 'id'];
  for (const field of forbiddenFields) {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      errors.push({ field, message: `${field} cannot be updated via self-profile endpoint` });
    }
  }

  const value = {};
  if (Object.prototype.hasOwnProperty.call(body, 'givenName')) {
    value.givenName = validateName(body.givenName, 'givenName', errors);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'familyName')) {
    value.familyName = validateName(body.familyName, 'familyName', errors);
  }

  if (Object.keys(value).length === 0 && errors.length === 0) {
    errors.push({
      field: 'body',
      message: 'Provide at least one updatable field: givenName or familyName',
    });
  }

  return { errors, value };
};

const validateCreateUserBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }

  const email = normalizeEmail(body.email);
  if (!isValidEmail(email)) {
    errors.push({ field: 'email', message: 'A valid email address is required' });
  }

  errors.push(...validatePasswordStrength(body.password, 'password'));
  const givenName = validateName(body.givenName, 'givenName', errors);
  const familyName = validateName(body.familyName, 'familyName', errors);

  const roles = validateRolesArray(body.roles, 'roles', errors);

  let accountStatus = 'active';
  if (body.accountStatus !== undefined) {
    if (typeof body.accountStatus !== 'string' || !ACCOUNT_STATUSES.includes(body.accountStatus.trim())) {
      errors.push({
        field: 'accountStatus',
        message: `Invalid accountStatus. Allowed values: ${ACCOUNT_STATUSES.join(', ')}`,
      });
    } else {
      accountStatus = body.accountStatus.trim();
    }
  }

  const studentProfile = validateStudentProfile(body.studentProfile, errors);
  const instructorProfile = validateInstructorProfile(body.instructorProfile, errors);

  if (studentProfile && !roles.includes(ROLES.STUDENT)) {
    errors.push({
      field: 'studentProfile',
      message: 'studentProfile requires the student role to be assigned',
    });
  }

  if (instructorProfile && !roles.includes(ROLES.INSTRUCTOR)) {
    errors.push({
      field: 'instructorProfile',
      message: 'instructorProfile requires the instructor role to be assigned',
    });
  }

  return {
    errors,
    value: {
      email,
      password: body.password,
      givenName,
      familyName,
      roles,
      accountStatus,
      ...(studentProfile !== undefined ? { studentProfile } : {}),
      ...(instructorProfile !== undefined ? { instructorProfile } : {}),
    },
  };
};

const validateUpdateUserBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }

  const value = {};
  if (Object.prototype.hasOwnProperty.call(body, 'email')) {
    const email = normalizeEmail(body.email);
    if (!isValidEmail(email)) {
      errors.push({ field: 'email', message: 'A valid email address is required' });
    } else {
      value.email = email;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, 'givenName')) {
    value.givenName = validateName(body.givenName, 'givenName', errors);
  }

  if (Object.prototype.hasOwnProperty.call(body, 'familyName')) {
    value.familyName = validateName(body.familyName, 'familyName', errors);
  }

  if (Object.prototype.hasOwnProperty.call(body, 'studentProfile')) {
    value.studentProfile = validateStudentProfile(body.studentProfile, errors);
  }

  if (Object.prototype.hasOwnProperty.call(body, 'instructorProfile')) {
    value.instructorProfile = validateInstructorProfile(body.instructorProfile, errors);
  }

  if (Object.keys(value).length === 0 && errors.length === 0) {
    errors.push({
      field: 'body',
      message: 'Provide at least one updatable field: email, givenName, familyName, studentProfile, or instructorProfile',
    });
  }

  return { errors, value };
};

const validateUpdateUserStatusBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }

  const status = typeof body.accountStatus === 'string' ? body.accountStatus.trim() : '';
  if (!ACCOUNT_STATUSES.includes(status)) {
    errors.push({
      field: 'accountStatus',
      message: `Invalid accountStatus. Allowed values: ${ACCOUNT_STATUSES.join(', ')}`,
    });
  }

  const reason =
    body.reason === undefined || body.reason === null
      ? null
      : typeof body.reason === 'string'
        ? body.reason.trim().slice(0, 500)
        : null;

  return {
    errors,
    value: { accountStatus: status, reason },
  };
};

const validateReplaceRolesBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }

  const roles = validateRolesArray(body.roles, 'roles', errors);
  return { errors, value: { roles } };
};

const validateAssignRoleBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }

  const roleKey = typeof body.roleKey === 'string' ? body.roleKey.trim() : '';
  if (!validateRoleKey(roleKey)) {
    errors.push({
      field: 'roleKey',
      message: `Invalid roleKey. Allowed roles: ${ALL_ROLES.join(', ')}`,
    });
  }

  return { errors, value: { roleKey } };
};

const validateUserIdParam = (params) => {
  const errors = [];
  const id = params && typeof params.id === 'string' ? params.id.trim() : '';
  if (!isValidUuid(id)) {
    errors.push({ field: 'id', message: 'User id must be a valid UUID' });
  }
  return { errors, value: { id } };
};

const validateRoleKeyParam = (params) => {
  const errors = [];
  const roleKey = params && typeof params.roleKey === 'string' ? params.roleKey.trim() : '';
  if (!validateRoleKey(roleKey)) {
    errors.push({
      field: 'roleKey',
      message: `Invalid roleKey. Allowed roles: ${ALL_ROLES.join(', ')}`,
    });
  }
  return { errors, value: { roleKey } };
};

const validateListUsersQuery = (query) => {
  const errors = [];
  const raw = query || {};

  let page = PAGINATION.DEFAULT_PAGE;
  if (raw.page !== undefined && raw.page !== '') {
    const parsed = Number(raw.page);
    if (!Number.isInteger(parsed) || parsed < 1) {
      errors.push({ field: 'page', message: 'page must be a positive integer' });
    } else {
      page = parsed;
    }
  }

  let limit = PAGINATION.DEFAULT_LIMIT;
  if (raw.limit !== undefined && raw.limit !== '') {
    const parsed = Number(raw.limit);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > PAGINATION.MAX_LIMIT) {
      errors.push({
        field: 'limit',
        message: `limit must be an integer between 1 and ${PAGINATION.MAX_LIMIT}`,
      });
    } else {
      limit = parsed;
    }
  }

  let search = null;
  if (raw.search !== undefined && raw.search !== '') {
    if (typeof raw.search !== 'string') {
      errors.push({ field: 'search', message: 'search must be a string' });
    } else {
      const trimmed = raw.search.trim();
      if (trimmed.length > 100) {
        errors.push({ field: 'search', message: 'search must not exceed 100 characters' });
      } else if (trimmed.length > 0) {
        search = trimmed;
      }
    }
  }

  let role = null;
  if (raw.role !== undefined && raw.role !== '') {
    const roleVal = typeof raw.role === 'string' ? raw.role.trim() : '';
    if (!validateRoleKey(roleVal)) {
      errors.push({
        field: 'role',
        message: `Invalid role filter. Allowed roles: ${ALL_ROLES.join(', ')}`,
      });
    } else {
      role = roleVal;
    }
  }

  let status = null;
  if (raw.status !== undefined && raw.status !== '') {
    const statusVal = typeof raw.status === 'string' ? raw.status.trim() : '';
    if (!ACCOUNT_STATUSES.includes(statusVal)) {
      errors.push({
        field: 'status',
        message: `Invalid status filter. Allowed values: ${ACCOUNT_STATUSES.join(', ')}`,
      });
    } else {
      status = statusVal;
    }
  }

  let sortBy = 'createdAt';
  if (raw.sortBy !== undefined && raw.sortBy !== '') {
    const candidate = typeof raw.sortBy === 'string' ? raw.sortBy.trim() : '';
    if (!Object.prototype.hasOwnProperty.call(USER_SORT_FIELDS, candidate)) {
      errors.push({
        field: 'sortBy',
        message: `Invalid sortBy. Allowed values: ${Object.keys(USER_SORT_FIELDS).join(', ')}`,
      });
    } else {
      sortBy = candidate;
    }
  }

  let sortOrder = 'desc';
  if (raw.sortOrder !== undefined && raw.sortOrder !== '') {
    const candidate = typeof raw.sortOrder === 'string' ? raw.sortOrder.trim().toLowerCase() : '';
    if (candidate !== 'asc' && candidate !== 'desc') {
      errors.push({ field: 'sortOrder', message: 'sortOrder must be either "asc" or "desc"' });
    } else {
      sortOrder = candidate;
    }
  }

  return {
    errors,
    value: { page, limit, search, role, status, sortBy, sortOrder },
  };
};

module.exports = {
  normalizeEmail,
  isValidEmail,
  isValidUuid,
  isValidDateString,
  validatePasswordStrength,
  sanitizeIpAddress,
  validateRoleKey,
  validateRegisterBody,
  validateLoginBody,
  validateChangePasswordBody,
  validateUpdateOwnProfileBody,
  validateCreateUserBody,
  validateUpdateUserBody,
  validateUpdateUserStatusBody,
  validateReplaceRolesBody,
  validateAssignRoleBody,
  validateUserIdParam,
  validateRoleKeyParam,
  validateListUsersQuery,
};
