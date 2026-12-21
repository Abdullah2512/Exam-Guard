const { PAGINATION } = require('../config/constants');
const { isValidUuid, isValidDateString } = require('./validators');

const ACTIVE_INACTIVE_STATUSES = Object.freeze(['active', 'inactive']);
const TERM_STATUSES = Object.freeze(['planned', 'active', 'completed', 'cancelled']);
const OFFERING_STATUSES = Object.freeze(['planned', 'open', 'completed', 'cancelled']);
const ENROLLMENT_STATUSES = Object.freeze(['enrolled', 'withdrawn', 'completed']);

const isNonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0;

const parsePositiveInt = (raw, field, fallback, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}, errors) => {
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    errors.push({
      field,
      message: `${field} must be an integer between ${min} and ${max}`,
    });
    return fallback;
  }
  return parsed;
};

const parsePagination = (raw, errors) => {
  const page = parsePositiveInt(raw.page, 'page', PAGINATION.DEFAULT_PAGE, { min: 1 }, errors);
  const limit = parsePositiveInt(
    raw.limit,
    'limit',
    PAGINATION.DEFAULT_LIMIT,
    { min: 1, max: PAGINATION.MAX_LIMIT },
    errors
  );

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

  let sortOrder = 'asc';
  if (raw.sortOrder !== undefined && raw.sortOrder !== '') {
    const candidate = typeof raw.sortOrder === 'string' ? raw.sortOrder.trim().toLowerCase() : '';
    if (candidate !== 'asc' && candidate !== 'desc') {
      errors.push({ field: 'sortOrder', message: 'sortOrder must be either "asc" or "desc"' });
    } else {
      sortOrder = candidate;
    }
  }

  return { page, limit, search, sortOrder };
};

const parseOptionalStatus = (rawStatus, allowed, field, errors) => {
  if (rawStatus === undefined || rawStatus === '') return null;
  const value = typeof rawStatus === 'string' ? rawStatus.trim() : '';
  if (!allowed.includes(value)) {
    errors.push({
      field,
      message: `Invalid ${field}. Allowed values: ${allowed.join(', ')}`,
    });
    return null;
  }
  return value;
};

const parseOptionalUuid = (rawValue, field, errors) => {
  if (rawValue === undefined || rawValue === '') return null;
  if (!isValidUuid(rawValue)) {
    errors.push({ field, message: `${field} must be a valid UUID` });
    return null;
  }
  return rawValue.trim();
};

const validateRequiredText = (value, field, maxLen, errors) => {
  if (!isNonEmptyString(value)) {
    errors.push({ field, message: `${field} is required` });
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLen) {
    errors.push({ field, message: `${field} must not exceed ${maxLen} characters` });
    return null;
  }
  return trimmed;
};

const validateUuidParam = (paramName) => (params) => {
  const errors = [];
  const raw = params && typeof params[paramName] === 'string' ? params[paramName].trim() : '';
  if (!isValidUuid(raw)) {
    errors.push({ field: paramName, message: `${paramName} must be a valid UUID` });
  }
  return { errors, value: { [paramName]: raw } };
};

const validateCredits = (rawCredits, errors) => {
  const num = Number(rawCredits);
  if (rawCredits === undefined || rawCredits === null || rawCredits === '' || !Number.isFinite(num)) {
    errors.push({ field: 'credits', message: 'credits must be a positive number' });
    return null;
  }
  if (num <= 0 || num > 999.9) {
    errors.push({ field: 'credits', message: 'credits must be greater than 0 and at most 999.9' });
    return null;
  }
  // Matches numeric(4, 1)
  if (Math.round(num * 10) !== num * 10) {
    errors.push({ field: 'credits', message: 'credits may have at most 1 decimal place' });
    return null;
  }
  return num;
};

// ---------------- Departments ----------------
const validateCreateDepartmentBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const departmentCode = validateRequiredText(body.departmentCode, 'departmentCode', 32, errors);
  const name = validateRequiredText(body.name, 'name', 150, errors);
  const status = parseOptionalStatus(body.status, ACTIVE_INACTIVE_STATUSES, 'status', errors) || 'active';

  return {
    errors,
    value: {
      departmentCode: departmentCode ? departmentCode.toUpperCase() : null,
      name,
      status,
    },
  };
};

const validateUpdateDepartmentBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const value = {};
  if (Object.prototype.hasOwnProperty.call(body, 'departmentCode')) {
    const code = validateRequiredText(body.departmentCode, 'departmentCode', 32, errors);
    if (code) value.departmentCode = code.toUpperCase();
  }
  if (Object.prototype.hasOwnProperty.call(body, 'name')) {
    value.name = validateRequiredText(body.name, 'name', 150, errors);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'status')) {
    value.status = parseOptionalStatus(body.status, ACTIVE_INACTIVE_STATUSES, 'status', errors);
    if (!value.status && errors.length === 0) {
      errors.push({ field: 'status', message: 'status cannot be empty' });
    }
  }
  if (Object.keys(value).length === 0 && errors.length === 0) {
    errors.push({ field: 'body', message: 'Provide at least one updatable field: departmentCode, name, or status' });
  }
  return { errors, value };
};

const validateListDepartmentsQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit, search, sortOrder } = parsePagination(raw, errors);
  const status = parseOptionalStatus(raw.status, ACTIVE_INACTIVE_STATUSES, 'status', errors);
  return { errors, value: { page, limit, search, status, sortOrder } };
};

// ---------------- Programs ----------------
const validateCreateProgramBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const departmentId = parseOptionalUuid(body.departmentId, 'departmentId', errors);
  if (!departmentId && !errors.some((e) => e.field === 'departmentId')) {
    errors.push({ field: 'departmentId', message: 'departmentId is required' });
  }
  const programCode = validateRequiredText(body.programCode, 'programCode', 32, errors);
  const name = validateRequiredText(body.name, 'name', 150, errors);
  const status = parseOptionalStatus(body.status, ACTIVE_INACTIVE_STATUSES, 'status', errors) || 'active';

  return {
    errors,
    value: {
      departmentId,
      programCode: programCode ? programCode.toUpperCase() : null,
      name,
      status,
    },
  };
};

const validateUpdateProgramBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const value = {};
  if (Object.prototype.hasOwnProperty.call(body, 'departmentId')) {
    const depId = parseOptionalUuid(body.departmentId, 'departmentId', errors);
    if (!depId && !errors.some((e) => e.field === 'departmentId')) {
      errors.push({ field: 'departmentId', message: 'departmentId cannot be empty' });
    } else if (depId) {
      value.departmentId = depId;
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'programCode')) {
    const code = validateRequiredText(body.programCode, 'programCode', 32, errors);
    if (code) value.programCode = code.toUpperCase();
  }
  if (Object.prototype.hasOwnProperty.call(body, 'name')) {
    value.name = validateRequiredText(body.name, 'name', 150, errors);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'status')) {
    value.status = parseOptionalStatus(body.status, ACTIVE_INACTIVE_STATUSES, 'status', errors);
    if (!value.status && errors.length === 0) {
      errors.push({ field: 'status', message: 'status cannot be empty' });
    }
  }
  if (Object.keys(value).length === 0 && errors.length === 0) {
    errors.push({ field: 'body', message: 'Provide at least one updatable field: departmentId, programCode, name, or status' });
  }
  return { errors, value };
};

const validateListProgramsQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit, search, sortOrder } = parsePagination(raw, errors);
  const status = parseOptionalStatus(raw.status, ACTIVE_INACTIVE_STATUSES, 'status', errors);
  const departmentId = parseOptionalUuid(raw.departmentId, 'departmentId', errors);
  return { errors, value: { page, limit, search, status, departmentId, sortOrder } };
};

// ---------------- Academic Terms ----------------
const validateCreateTermBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const termCode = validateRequiredText(body.termCode, 'termCode', 32, errors);
  const name = validateRequiredText(body.name, 'name', 150, errors);
  const startsOn = typeof body.startsOn === 'string' ? body.startsOn.trim() : '';
  const endsOn = typeof body.endsOn === 'string' ? body.endsOn.trim() : '';

  if (!isValidDateString(startsOn)) {
    errors.push({ field: 'startsOn', message: 'startsOn must be a valid date in YYYY-MM-DD format' });
  }
  if (!isValidDateString(endsOn)) {
    errors.push({ field: 'endsOn', message: 'endsOn must be a valid date in YYYY-MM-DD format' });
  }
  if (isValidDateString(startsOn) && isValidDateString(endsOn) && endsOn < startsOn) {
    errors.push({ field: 'endsOn', message: 'endsOn must be on or after startsOn' });
  }
  const status = parseOptionalStatus(body.status, TERM_STATUSES, 'status', errors) || 'planned';

  return {
    errors,
    value: {
      termCode: termCode ? termCode.toUpperCase() : null,
      name,
      startsOn,
      endsOn,
      status,
    },
  };
};

const validateUpdateTermBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const value = {};
  if (Object.prototype.hasOwnProperty.call(body, 'termCode')) {
    const code = validateRequiredText(body.termCode, 'termCode', 32, errors);
    if (code) value.termCode = code.toUpperCase();
  }
  if (Object.prototype.hasOwnProperty.call(body, 'name')) {
    value.name = validateRequiredText(body.name, 'name', 150, errors);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'startsOn')) {
    const startsOn = typeof body.startsOn === 'string' ? body.startsOn.trim() : '';
    if (!isValidDateString(startsOn)) {
      errors.push({ field: 'startsOn', message: 'startsOn must be a valid date in YYYY-MM-DD format' });
    } else {
      value.startsOn = startsOn;
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'endsOn')) {
    const endsOn = typeof body.endsOn === 'string' ? body.endsOn.trim() : '';
    if (!isValidDateString(endsOn)) {
      errors.push({ field: 'endsOn', message: 'endsOn must be a valid date in YYYY-MM-DD format' });
    } else {
      value.endsOn = endsOn;
    }
  }
  if (value.startsOn && value.endsOn && value.endsOn < value.startsOn) {
    errors.push({ field: 'endsOn', message: 'endsOn must be on or after startsOn' });
  }
  if (Object.prototype.hasOwnProperty.call(body, 'status')) {
    value.status = parseOptionalStatus(body.status, TERM_STATUSES, 'status', errors);
    if (!value.status && errors.length === 0) {
      errors.push({ field: 'status', message: 'status cannot be empty' });
    }
  }
  if (Object.keys(value).length === 0 && errors.length === 0) {
    errors.push({
      field: 'body',
      message: 'Provide at least one updatable field: termCode, name, startsOn, endsOn, or status',
    });
  }
  return { errors, value };
};

const validateListTermsQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit, search, sortOrder } = parsePagination(raw, errors);
  const status = parseOptionalStatus(raw.status, TERM_STATUSES, 'status', errors);
  return { errors, value: { page, limit, search, status, sortOrder } };
};

// ---------------- Courses ----------------
const validateCreateCourseBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const departmentId = parseOptionalUuid(body.departmentId, 'departmentId', errors);
  if (!departmentId && !errors.some((e) => e.field === 'departmentId')) {
    errors.push({ field: 'departmentId', message: 'departmentId is required' });
  }
  const courseCode = validateRequiredText(body.courseCode, 'courseCode', 32, errors);
  const title = validateRequiredText(body.title, 'title', 200, errors);
  const credits = validateCredits(body.credits, errors);
  let description = null;
  if (body.description !== undefined && body.description !== null) {
    if (typeof body.description !== 'string') {
      errors.push({ field: 'description', message: 'description must be a string' });
    } else if (body.description.trim().length > 2000) {
      errors.push({ field: 'description', message: 'description must not exceed 2000 characters' });
    } else {
      description = body.description.trim() || null;
    }
  }
  const status = parseOptionalStatus(body.status, ACTIVE_INACTIVE_STATUSES, 'status', errors) || 'active';

  return {
    errors,
    value: {
      departmentId,
      courseCode: courseCode ? courseCode.toUpperCase() : null,
      title,
      credits,
      description,
      status,
    },
  };
};

const validateUpdateCourseBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const value = {};
  if (Object.prototype.hasOwnProperty.call(body, 'departmentId')) {
    const depId = parseOptionalUuid(body.departmentId, 'departmentId', errors);
    if (!depId && !errors.some((e) => e.field === 'departmentId')) {
      errors.push({ field: 'departmentId', message: 'departmentId cannot be empty' });
    } else if (depId) {
      value.departmentId = depId;
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'courseCode')) {
    const code = validateRequiredText(body.courseCode, 'courseCode', 32, errors);
    if (code) value.courseCode = code.toUpperCase();
  }
  if (Object.prototype.hasOwnProperty.call(body, 'title')) {
    value.title = validateRequiredText(body.title, 'title', 200, errors);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'credits')) {
    value.credits = validateCredits(body.credits, errors);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'description')) {
    if (body.description === null) {
      value.description = null;
    } else if (typeof body.description !== 'string') {
      errors.push({ field: 'description', message: 'description must be a string or null' });
    } else if (body.description.trim().length > 2000) {
      errors.push({ field: 'description', message: 'description must not exceed 2000 characters' });
    } else {
      value.description = body.description.trim() || null;
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'status')) {
    value.status = parseOptionalStatus(body.status, ACTIVE_INACTIVE_STATUSES, 'status', errors);
    if (!value.status && errors.length === 0) {
      errors.push({ field: 'status', message: 'status cannot be empty' });
    }
  }
  if (Object.keys(value).length === 0 && errors.length === 0) {
    errors.push({
      field: 'body',
      message: 'Provide at least one updatable field: departmentId, courseCode, title, credits, description, or status',
    });
  }
  return { errors, value };
};

const validateListCoursesQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit, search, sortOrder } = parsePagination(raw, errors);
  const status = parseOptionalStatus(raw.status, ACTIVE_INACTIVE_STATUSES, 'status', errors);
  const departmentId = parseOptionalUuid(raw.departmentId, 'departmentId', errors);
  const programId = parseOptionalUuid(raw.programId, 'programId', errors);
  return { errors, value: { page, limit, search, status, departmentId, programId, sortOrder } };
};

// ---------------- Program Courses ----------------
const validateLinkProgramCourseBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const courseId = parseOptionalUuid(body.courseId, 'courseId', errors);
  if (!courseId && !errors.some((e) => e.field === 'courseId')) {
    errors.push({ field: 'courseId', message: 'courseId is required' });
  }
  return { errors, value: { courseId } };
};

// ---------------- Sections ----------------
const validateCreateSectionBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const programId = parseOptionalUuid(body.programId, 'programId', errors);
  if (!programId && !errors.some((e) => e.field === 'programId')) {
    errors.push({ field: 'programId', message: 'programId is required' });
  }
  const academicTermId = parseOptionalUuid(body.academicTermId, 'academicTermId', errors);
  if (!academicTermId && !errors.some((e) => e.field === 'academicTermId')) {
    errors.push({ field: 'academicTermId', message: 'academicTermId is required' });
  }
  const sectionCode = validateRequiredText(body.sectionCode, 'sectionCode', 32, errors);
  const name = validateRequiredText(body.name, 'name', 150, errors);

  return {
    errors,
    value: {
      programId,
      academicTermId,
      sectionCode: sectionCode ? sectionCode.toUpperCase() : null,
      name,
    },
  };
};

const validateUpdateSectionBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const value = {};
  if (Object.prototype.hasOwnProperty.call(body, 'programId')) {
    const programId = parseOptionalUuid(body.programId, 'programId', errors);
    if (!programId && !errors.some((e) => e.field === 'programId')) {
      errors.push({ field: 'programId', message: 'programId cannot be empty' });
    } else if (programId) {
      value.programId = programId;
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'academicTermId')) {
    const academicTermId = parseOptionalUuid(body.academicTermId, 'academicTermId', errors);
    if (!academicTermId && !errors.some((e) => e.field === 'academicTermId')) {
      errors.push({ field: 'academicTermId', message: 'academicTermId cannot be empty' });
    } else if (academicTermId) {
      value.academicTermId = academicTermId;
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'sectionCode')) {
    const code = validateRequiredText(body.sectionCode, 'sectionCode', 32, errors);
    if (code) value.sectionCode = code.toUpperCase();
  }
  if (Object.prototype.hasOwnProperty.call(body, 'name')) {
    value.name = validateRequiredText(body.name, 'name', 150, errors);
  }
  if (Object.keys(value).length === 0 && errors.length === 0) {
    errors.push({
      field: 'body',
      message: 'Provide at least one updatable field: programId, academicTermId, sectionCode, or name',
    });
  }
  return { errors, value };
};

const validateListSectionsQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit, search, sortOrder } = parsePagination(raw, errors);
  const programId = parseOptionalUuid(raw.programId, 'programId', errors);
  const academicTermId = parseOptionalUuid(raw.academicTermId, 'academicTermId', errors);
  return { errors, value: { page, limit, search, programId, academicTermId, sortOrder } };
};

// ---------------- Student Profiles ----------------
const validateCreateStudentProfileBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const userId = parseOptionalUuid(body.userId, 'userId', errors);
  if (!userId && !errors.some((e) => e.field === 'userId')) {
    errors.push({ field: 'userId', message: 'userId is required' });
  }
  const studentNumber = validateRequiredText(body.studentNumber, 'studentNumber', 64, errors);
  const programId = parseOptionalUuid(body.programId, 'programId', errors);
  if (!programId && !errors.some((e) => e.field === 'programId')) {
    errors.push({ field: 'programId', message: 'programId is required' });
  }
  let admittedOn = null;
  if (body.admittedOn !== undefined && body.admittedOn !== null && body.admittedOn !== '') {
    if (!isValidDateString(body.admittedOn)) {
      errors.push({ field: 'admittedOn', message: 'admittedOn must be a valid date in YYYY-MM-DD format' });
    } else {
      admittedOn = body.admittedOn.trim();
    }
  }
  return { errors, value: { userId, studentNumber, programId, admittedOn } };
};

const validateUpdateStudentProfileBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const value = {};
  if (Object.prototype.hasOwnProperty.call(body, 'studentNumber')) {
    value.studentNumber = validateRequiredText(body.studentNumber, 'studentNumber', 64, errors);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'programId')) {
    const programId = parseOptionalUuid(body.programId, 'programId', errors);
    if (!programId && !errors.some((e) => e.field === 'programId')) {
      errors.push({ field: 'programId', message: 'programId cannot be empty' });
    } else if (programId) {
      value.programId = programId;
    }
  }
  if (Object.prototype.hasOwnProperty.call(body, 'admittedOn')) {
    if (body.admittedOn === null || body.admittedOn === '') {
      value.admittedOn = null;
    } else if (!isValidDateString(body.admittedOn)) {
      errors.push({ field: 'admittedOn', message: 'admittedOn must be a valid date in YYYY-MM-DD format' });
    } else {
      value.admittedOn = body.admittedOn.trim();
    }
  }
  if (Object.keys(value).length === 0 && errors.length === 0) {
    errors.push({
      field: 'body',
      message: 'Provide at least one updatable field: studentNumber, programId, or admittedOn',
    });
  }
  return { errors, value };
};

const validateListStudentProfilesQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit, search, sortOrder } = parsePagination(raw, errors);
  const programId = parseOptionalUuid(raw.programId, 'programId', errors);
  return { errors, value: { page, limit, search, programId, sortOrder } };
};

// ---------------- Instructor Profiles ----------------
const validateCreateInstructorProfileBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const userId = parseOptionalUuid(body.userId, 'userId', errors);
  if (!userId && !errors.some((e) => e.field === 'userId')) {
    errors.push({ field: 'userId', message: 'userId is required' });
  }
  const employeeNumber = validateRequiredText(body.employeeNumber, 'employeeNumber', 64, errors);
  const departmentId = parseOptionalUuid(body.departmentId, 'departmentId', errors);
  if (!departmentId && !errors.some((e) => e.field === 'departmentId')) {
    errors.push({ field: 'departmentId', message: 'departmentId is required' });
  }
  return { errors, value: { userId, employeeNumber, departmentId } };
};

const validateUpdateInstructorProfileBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const value = {};
  if (Object.prototype.hasOwnProperty.call(body, 'employeeNumber')) {
    value.employeeNumber = validateRequiredText(body.employeeNumber, 'employeeNumber', 64, errors);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'departmentId')) {
    const departmentId = parseOptionalUuid(body.departmentId, 'departmentId', errors);
    if (!departmentId && !errors.some((e) => e.field === 'departmentId')) {
      errors.push({ field: 'departmentId', message: 'departmentId cannot be empty' });
    } else if (departmentId) {
      value.departmentId = departmentId;
    }
  }
  if (Object.keys(value).length === 0 && errors.length === 0) {
    errors.push({
      field: 'body',
      message: 'Provide at least one updatable field: employeeNumber or departmentId',
    });
  }
  return { errors, value };
};

const validateListInstructorProfilesQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit, search, sortOrder } = parsePagination(raw, errors);
  const departmentId = parseOptionalUuid(raw.departmentId, 'departmentId', errors);
  return { errors, value: { page, limit, search, departmentId, sortOrder } };
};

// ---------------- Course Offerings & Instructors ----------------
const validateCreateCourseOfferingBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const courseId = parseOptionalUuid(body.courseId, 'courseId', errors);
  if (!courseId && !errors.some((e) => e.field === 'courseId')) {
    errors.push({ field: 'courseId', message: 'courseId is required' });
  }
  const programId = parseOptionalUuid(body.programId, 'programId', errors);
  if (!programId && !errors.some((e) => e.field === 'programId')) {
    errors.push({ field: 'programId', message: 'programId is required' });
  }
  const academicTermId = parseOptionalUuid(body.academicTermId, 'academicTermId', errors);
  if (!academicTermId && !errors.some((e) => e.field === 'academicTermId')) {
    errors.push({ field: 'academicTermId', message: 'academicTermId is required' });
  }
  const sectionId = parseOptionalUuid(body.sectionId, 'sectionId', errors);
  if (!sectionId && !errors.some((e) => e.field === 'sectionId')) {
    errors.push({ field: 'sectionId', message: 'sectionId is required' });
  }
  const status = parseOptionalStatus(body.status, OFFERING_STATUSES, 'status', errors) || 'planned';

  return { errors, value: { courseId, programId, academicTermId, sectionId, status } };
};

const validateUpdateCourseOfferingBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const value = {};
  if (Object.prototype.hasOwnProperty.call(body, 'status')) {
    value.status = parseOptionalStatus(body.status, OFFERING_STATUSES, 'status', errors);
    if (!value.status && errors.length === 0) {
      errors.push({ field: 'status', message: 'status cannot be empty' });
    }
  }
  if (Object.keys(value).length === 0 && errors.length === 0) {
    errors.push({ field: 'body', message: 'Provide status to update' });
  }
  return { errors, value };
};

const validateListCourseOfferingsQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit, search, sortOrder } = parsePagination(raw, errors);
  const courseId = parseOptionalUuid(raw.courseId, 'courseId', errors);
  const programId = parseOptionalUuid(raw.programId, 'programId', errors);
  const academicTermId = parseOptionalUuid(raw.academicTermId, 'academicTermId', errors);
  const sectionId = parseOptionalUuid(raw.sectionId, 'sectionId', errors);
  const status = parseOptionalStatus(raw.status, OFFERING_STATUSES, 'status', errors);
  return {
    errors,
    value: { page, limit, search, courseId, programId, academicTermId, sectionId, status, sortOrder },
  };
};

const validateAssignOfferingInstructorBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const instructorUserId = parseOptionalUuid(body.instructorUserId, 'instructorUserId', errors);
  if (!instructorUserId && !errors.some((e) => e.field === 'instructorUserId')) {
    errors.push({ field: 'instructorUserId', message: 'instructorUserId is required' });
  }
  return { errors, value: { instructorUserId } };
};

// ---------------- Enrollments ----------------
const validateCreateEnrollmentBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const courseOfferingId = parseOptionalUuid(body.courseOfferingId, 'courseOfferingId', errors);
  if (!courseOfferingId && !errors.some((e) => e.field === 'courseOfferingId')) {
    errors.push({ field: 'courseOfferingId', message: 'courseOfferingId is required' });
  }
  const studentUserId = parseOptionalUuid(body.studentUserId, 'studentUserId', errors);
  if (!studentUserId && !errors.some((e) => e.field === 'studentUserId')) {
    errors.push({ field: 'studentUserId', message: 'studentUserId is required' });
  }
  const status = parseOptionalStatus(body.status, ENROLLMENT_STATUSES, 'status', errors) || 'enrolled';
  return { errors, value: { courseOfferingId, studentUserId, status } };
};

const validateUpdateEnrollmentBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const status = parseOptionalStatus(body.status, ENROLLMENT_STATUSES, 'status', errors);
  if (!status && !errors.some((e) => e.field === 'status')) {
    errors.push({ field: 'status', message: 'status is required' });
  }
  return { errors, value: { status } };
};

const validateListEnrollmentsQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit, search, sortOrder } = parsePagination(raw, errors);
  const courseOfferingId = parseOptionalUuid(raw.courseOfferingId, 'courseOfferingId', errors);
  const studentUserId = parseOptionalUuid(raw.studentUserId, 'studentUserId', errors);
  const academicTermId = parseOptionalUuid(raw.academicTermId, 'academicTermId', errors);
  const status = parseOptionalStatus(raw.status, ENROLLMENT_STATUSES, 'status', errors);
  return {
    errors,
    value: { page, limit, search, courseOfferingId, studentUserId, academicTermId, status, sortOrder },
  };
};

module.exports = {
  ACTIVE_INACTIVE_STATUSES,
  TERM_STATUSES,
  OFFERING_STATUSES,
  ENROLLMENT_STATUSES,
  validateUuidParam,
  validateCreateDepartmentBody,
  validateUpdateDepartmentBody,
  validateListDepartmentsQuery,
  validateCreateProgramBody,
  validateUpdateProgramBody,
  validateListProgramsQuery,
  validateCreateTermBody,
  validateUpdateTermBody,
  validateListTermsQuery,
  validateCreateCourseBody,
  validateUpdateCourseBody,
  validateListCoursesQuery,
  validateLinkProgramCourseBody,
  validateCreateSectionBody,
  validateUpdateSectionBody,
  validateListSectionsQuery,
  validateCreateStudentProfileBody,
  validateUpdateStudentProfileBody,
  validateListStudentProfilesQuery,
  validateCreateInstructorProfileBody,
  validateUpdateInstructorProfileBody,
  validateListInstructorProfilesQuery,
  validateCreateCourseOfferingBody,
  validateUpdateCourseOfferingBody,
  validateListCourseOfferingsQuery,
  validateAssignOfferingInstructorBody,
  validateCreateEnrollmentBody,
  validateUpdateEnrollmentBody,
  validateListEnrollmentsQuery,
};
