const { PAGINATION } = require('../config/constants');
const { isValidUuid } = require('./validators');

const ROOM_STATUSES = Object.freeze(['active', 'inactive']);
const SESSION_STATUSES = Object.freeze(['scheduled', 'in_progress', 'completed', 'cancelled']);
const INVIGILATOR_ASSIGNMENT_STATUSES = Object.freeze(['assigned', 'confirmed', 'completed', 'cancelled']);
const ATTENDANCE_STATUSES = Object.freeze(['present', 'absent', 'late', 'excused']);
const INCIDENT_CATEGORIES = Object.freeze([
  'attendance',
  'late_arrival',
  'unfair_means',
  'disruption',
  'other',
]);
const INCIDENT_STATUSES = Object.freeze(['open', 'under_review', 'resolved', 'dismissed']);

const validateText = (value, field, maxLen, errors, { required = true } = {}) => {
  if (value === undefined || value === null) {
    if (required) errors.push({ field, message: `${field} is required` });
    return null;
  }
  if (typeof value !== 'string') {
    errors.push({ field, message: `${field} must be a string` });
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    if (required) errors.push({ field, message: `${field} is required` });
    return null;
  }
  if (trimmed.length > maxLen) {
    errors.push({ field, message: `${field} must not exceed ${maxLen} characters` });
    return null;
  }
  return trimmed;
};

const parseUuid = (value, field, errors, { required = true } = {}) => {
  if (value === undefined || value === null || value === '') {
    if (required) errors.push({ field, message: `${field} is required` });
    return null;
  }
  if (!isValidUuid(value)) {
    errors.push({ field, message: `${field} must be a valid UUID` });
    return null;
  }
  return value.trim();
};

const parseEnum = (value, allowed, field, errors, { required = true } = {}) => {
  if (value === undefined || value === null || value === '') {
    if (required) errors.push({ field, message: `${field} is required` });
    return null;
  }
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!allowed.includes(trimmed)) {
    errors.push({ field, message: `Invalid ${field}. Allowed values: ${allowed.join(', ')}` });
    return null;
  }
  return trimmed;
};

const parsePositiveInt = (value, field, errors, { required = true, fallback = null, max = null } = {}) => {
  if (value === undefined || value === null || value === '') {
    if (required) errors.push({ field, message: `${field} is required` });
    return fallback;
  }
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1 || (max !== null && num > max)) {
    errors.push({
      field,
      message:
        max !== null
          ? `${field} must be an integer between 1 and ${max}`
          : `${field} must be a positive integer`,
    });
    return fallback;
  }
  return num;
};

const parseIsoTimestamp = (value, field, errors, { required = true } = {}) => {
  if (value === undefined || value === null || value === '') {
    if (required) errors.push({ field, message: `${field} is required` });
    return null;
  }
  if (typeof value !== 'string') {
    errors.push({ field, message: `${field} must be an ISO-8601 timestamp string` });
    return null;
  }
  const trimmed = value.trim();
  // Require timezone indicator (Z or ±HH:MM) to avoid ambiguous scheduling times
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$/.test(trimmed)) {
    errors.push({
      field,
      message: `${field} must be a valid ISO-8601 timestamp with timezone (e.g. 2026-12-20T09:00:00Z)`,
    });
    return null;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    errors.push({ field, message: `${field} is not a valid timestamp` });
    return null;
  }
  return parsed.toISOString();
};

const parsePagination = (raw, errors) => {
  const page = parsePositiveInt(raw.page, 'page', errors, {
    required: false,
    fallback: PAGINATION.DEFAULT_PAGE,
  });
  const limit = parsePositiveInt(raw.limit, 'limit', errors, {
    required: false,
    fallback: PAGINATION.DEFAULT_LIMIT,
    max: PAGINATION.MAX_LIMIT,
  });
  let search = null;
  if (raw.search !== undefined && raw.search !== '') {
    if (typeof raw.search !== 'string') {
      errors.push({ field: 'search', message: 'search must be a string' });
    } else if (raw.search.trim().length > 100) {
      errors.push({ field: 'search', message: 'search must not exceed 100 characters' });
    } else {
      search = raw.search.trim() || null;
    }
  }
  return { page, limit, search };
};

const validateUuidParam = (name) => (params) => {
  const errors = [];
  const val = parseUuid(params && params[name], name, errors);
  return { errors, value: { [name]: val } };
};

// ---------------- Rooms ----------------
const validateCreateRoomBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const roomCode = validateText(body.roomCode, 'roomCode', 32, errors);
  const building = validateText(body.building, 'building', 100, errors, { required: false });
  const name = validateText(body.name, 'name', 150, errors);
  const capacity = parsePositiveInt(body.capacity, 'capacity', errors, { max: 10000 });
  const status = parseEnum(body.status, ROOM_STATUSES, 'status', errors, { required: false }) || 'active';

  return {
    errors,
    value: {
      roomCode: roomCode ? roomCode.toUpperCase() : null,
      building,
      name,
      capacity,
      status,
    },
  };
};

const validateUpdateRoomBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const value = {};
  if (Object.prototype.hasOwnProperty.call(body, 'roomCode')) {
    const code = validateText(body.roomCode, 'roomCode', 32, errors);
    if (code) value.roomCode = code.toUpperCase();
  }
  if (Object.prototype.hasOwnProperty.call(body, 'building')) {
    value.building = validateText(body.building, 'building', 100, errors, { required: false });
  }
  if (Object.prototype.hasOwnProperty.call(body, 'name')) {
    value.name = validateText(body.name, 'name', 150, errors);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'capacity')) {
    value.capacity = parsePositiveInt(body.capacity, 'capacity', errors, { max: 10000 });
  }
  if (Object.prototype.hasOwnProperty.call(body, 'status')) {
    value.status = parseEnum(body.status, ROOM_STATUSES, 'status', errors);
  }
  if (Object.keys(value).length === 0 && errors.length === 0) {
    errors.push({ field: 'body', message: 'Provide at least one updatable field' });
  }
  return { errors, value };
};

const validateListRoomsQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit, search } = parsePagination(raw, errors);
  const status = parseEnum(raw.status, ROOM_STATUSES, 'status', errors, { required: false });
  const building = validateText(raw.building, 'building', 100, errors, { required: false });
  return { errors, value: { page, limit, search, status, building } };
};

// ---------------- Seats ----------------
const validateSeatObject = (seat, prefix, errors) => {
  if (!seat || typeof seat !== 'object' || Array.isArray(seat)) {
    errors.push({ field: prefix, message: 'Seat must be an object' });
    return null;
  }
  const seatCode = validateText(seat.seatCode, `${prefix}.seatCode`, 32, errors);
  const rowLabel = validateText(seat.rowLabel, `${prefix}.rowLabel`, 16, errors, { required: false });
  const seatNumber = parsePositiveInt(seat.seatNumber, `${prefix}.seatNumber`, errors, {
    required: false,
    fallback: null,
  });
  return {
    seatCode: seatCode ? seatCode.toUpperCase() : null,
    rowLabel: rowLabel ? rowLabel.toUpperCase() : null,
    seatNumber,
  };
};

const validateCreateSeatBody = (body) => {
  const errors = [];
  const seat = validateSeatObject(body, 'body', errors);
  return { errors, value: seat };
};

const validateBulkCreateSeatsBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  if (!Array.isArray(body.seats) || body.seats.length === 0) {
    errors.push({ field: 'seats', message: 'seats must be a non-empty array' });
    return { errors };
  }
  if (body.seats.length > 500) {
    errors.push({ field: 'seats', message: 'A maximum of 500 seats can be created in one request' });
    return { errors };
  }
  const seats = body.seats.map((s, i) => validateSeatObject(s, `seats[${i}]`, errors)).filter(Boolean);
  return { errors, value: { seats } };
};

const validateUpdateSeatBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const value = {};
  if (Object.prototype.hasOwnProperty.call(body, 'seatCode')) {
    const code = validateText(body.seatCode, 'seatCode', 32, errors);
    if (code) value.seatCode = code.toUpperCase();
  }
  if (Object.prototype.hasOwnProperty.call(body, 'rowLabel')) {
    const row = validateText(body.rowLabel, 'rowLabel', 16, errors, { required: false });
    value.rowLabel = row ? row.toUpperCase() : null;
  }
  if (Object.prototype.hasOwnProperty.call(body, 'seatNumber')) {
    value.seatNumber = parsePositiveInt(body.seatNumber, 'seatNumber', errors, {
      required: false,
      fallback: null,
    });
  }
  if (Object.keys(value).length === 0 && errors.length === 0) {
    errors.push({ field: 'body', message: 'Provide seatCode, rowLabel, or seatNumber to update' });
  }
  return { errors, value };
};

// ---------------- Exam Sessions ----------------
const validateCreateSessionBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const courseOfferingId = parseUuid(body.courseOfferingId, 'courseOfferingId', errors);
  const paperVersionId = parseUuid(body.paperVersionId, 'paperVersionId', errors);
  const title = validateText(body.title, 'title', 200, errors);
  const startsAt = parseIsoTimestamp(body.startsAt, 'startsAt', errors);
  const endsAt = parseIsoTimestamp(body.endsAt, 'endsAt', errors);
  const reason = validateText(body.reason, 'reason', 500, errors, { required: false });

  if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) {
    errors.push({ field: 'endsAt', message: 'endsAt must be after startsAt' });
  }

  return { errors, value: { courseOfferingId, paperVersionId, title, startsAt, endsAt, reason } };
};

const validateUpdateSessionBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const value = {};
  if (Object.prototype.hasOwnProperty.call(body, 'title')) {
    value.title = validateText(body.title, 'title', 200, errors);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'paperVersionId')) {
    value.paperVersionId = parseUuid(body.paperVersionId, 'paperVersionId', errors);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'startsAt')) {
    value.startsAt = parseIsoTimestamp(body.startsAt, 'startsAt', errors);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'endsAt')) {
    value.endsAt = parseIsoTimestamp(body.endsAt, 'endsAt', errors);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'status')) {
    value.status = parseEnum(body.status, SESSION_STATUSES, 'status', errors);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'reason')) {
    value.reason = validateText(body.reason, 'reason', 500, errors, { required: false });
  }

  if (value.startsAt && value.endsAt && new Date(value.endsAt) <= new Date(value.startsAt)) {
    errors.push({ field: 'endsAt', message: 'endsAt must be after startsAt' });
  }

  const updateKeys = Object.keys(value).filter((k) => k !== 'reason');
  if (updateKeys.length === 0 && errors.length === 0) {
    errors.push({
      field: 'body',
      message: 'Provide at least one updatable field: title, paperVersionId, startsAt, endsAt, or status',
    });
  }
  return { errors, value };
};

const validateListSessionsQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit, search } = parsePagination(raw, errors);
  const courseOfferingId = parseUuid(raw.courseOfferingId, 'courseOfferingId', errors, { required: false });
  const courseId = parseUuid(raw.courseId, 'courseId', errors, { required: false });
  const academicTermId = parseUuid(raw.academicTermId, 'academicTermId', errors, { required: false });
  const status = parseEnum(raw.status, SESSION_STATUSES, 'status', errors, { required: false });
  const from = parseIsoTimestamp(raw.from, 'from', errors, { required: false });
  const to = parseIsoTimestamp(raw.to, 'to', errors, { required: false });
  return { errors, value: { page, limit, search, courseOfferingId, courseId, academicTermId, status, from, to } };
};

// ---------------- Session Rooms ----------------
const validateAssignSessionRoomBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const roomId = parseUuid(body.roomId, 'roomId', errors);
  const reason = validateText(body.reason, 'reason', 500, errors, { required: false });
  return { errors, value: { roomId, reason } };
};

// ---------------- Seat Allocations ----------------
const validateCreateSeatAllocationBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const enrollmentId = parseUuid(body.enrollmentId, 'enrollmentId', errors);
  const roomId = parseUuid(body.roomId, 'roomId', errors);
  const seatId = parseUuid(body.seatId, 'seatId', errors);
  return { errors, value: { enrollmentId, roomId, seatId } };
};

const validateBulkSeatAllocationsBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  if (!Array.isArray(body.allocations) || body.allocations.length === 0) {
    errors.push({ field: 'allocations', message: 'allocations must be a non-empty array' });
    return { errors };
  }
  if (body.allocations.length > 500) {
    errors.push({ field: 'allocations', message: 'Maximum 500 allocations per bulk request' });
    return { errors };
  }
  const allocations = body.allocations
    .map((item, i) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        errors.push({ field: `allocations[${i}]`, message: 'Allocation must be an object' });
        return null;
      }
      return {
        enrollmentId: parseUuid(item.enrollmentId, `allocations[${i}].enrollmentId`, errors),
        roomId: parseUuid(item.roomId, `allocations[${i}].roomId`, errors),
        seatId: parseUuid(item.seatId, `allocations[${i}].seatId`, errors),
      };
    })
    .filter(Boolean);
  return { errors, value: { allocations } };
};

const validateUpdateSeatAllocationBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const roomId = parseUuid(body.roomId, 'roomId', errors);
  const seatId = parseUuid(body.seatId, 'seatId', errors);
  return { errors, value: { roomId, seatId } };
};

const validateListSeatAllocationsQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const roomId = parseUuid(raw.roomId, 'roomId', errors, { required: false });
  return { errors, value: { roomId } };
};

// ---------------- Invigilator Assignments ----------------
const validateCreateInvigilatorAssignmentBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const roomId = parseUuid(body.roomId, 'roomId', errors);
  const invigilatorUserId = parseUuid(body.invigilatorUserId, 'invigilatorUserId', errors);
  const assignmentStatus =
    parseEnum(body.assignmentStatus, INVIGILATOR_ASSIGNMENT_STATUSES, 'assignmentStatus', errors, {
      required: false,
    }) || 'assigned';
  return { errors, value: { roomId, invigilatorUserId, assignmentStatus } };
};

const validateUpdateInvigilatorAssignmentBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const assignmentStatus = parseEnum(body.assignmentStatus, INVIGILATOR_ASSIGNMENT_STATUSES, 'assignmentStatus', errors);
  return { errors, value: { assignmentStatus } };
};

const validateListInvigilatorsQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit } = parsePagination(raw, errors);
  const search = validateText(raw.search, 'search', 100, errors, { required: false });
  return { errors, value: { page, limit, search } };
};

const validateListMyAssignmentsQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit } = parsePagination(raw, errors);
  const assignmentStatus = parseEnum(raw.status, INVIGILATOR_ASSIGNMENT_STATUSES, 'status', errors, {
    required: false,
  });
  return { errors, value: { page, limit, assignmentStatus } };
};

// ---------------- Attendance ----------------
const validateUpsertAttendanceBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const enrollmentId = parseUuid(body.enrollmentId, 'enrollmentId', errors);
  const attendanceStatus = parseEnum(body.attendanceStatus, ATTENDANCE_STATUSES, 'attendanceStatus', errors);
  const notes = validateText(body.notes, 'notes', 1000, errors, { required: false });
  return { errors, value: { enrollmentId, attendanceStatus, notes } };
};

const validateBulkAttendanceBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  if (!Array.isArray(body.records) || body.records.length === 0) {
    errors.push({ field: 'records', message: 'records must be a non-empty array' });
    return { errors };
  }
  if (body.records.length > 500) {
    errors.push({ field: 'records', message: 'Maximum 500 attendance records per bulk request' });
    return { errors };
  }
  const records = body.records
    .map((item, i) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        errors.push({ field: `records[${i}]`, message: 'Attendance record must be an object' });
        return null;
      }
      return {
        enrollmentId: parseUuid(item.enrollmentId, `records[${i}].enrollmentId`, errors),
        attendanceStatus: parseEnum(item.attendanceStatus, ATTENDANCE_STATUSES, `records[${i}].attendanceStatus`, errors),
        notes: validateText(item.notes, `records[${i}].notes`, 1000, errors, { required: false }),
      };
    })
    .filter(Boolean);
  return { errors, value: { records } };
};

const validateListAttendanceQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit } = parsePagination(raw, errors);
  const status = parseEnum(raw.status, ATTENDANCE_STATUSES, 'status', errors, { required: false });
  return { errors, value: { page, limit, status } };
};

// ---------------- Incidents ----------------
const validateCreateIncidentBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const examSessionId = parseUuid(body.examSessionId, 'examSessionId', errors);
  const enrollmentId = parseUuid(body.enrollmentId, 'enrollmentId', errors, { required: false });
  const roomId = parseUuid(body.roomId, 'roomId', errors, { required: false });
  const category = parseEnum(body.category, INCIDENT_CATEGORIES, 'category', errors);
  const description = validateText(body.description, 'description', 2000, errors);
  return { errors, value: { examSessionId, enrollmentId, roomId, category, description } };
};

const validateUpdateIncidentBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const status = parseEnum(body.status, INCIDENT_STATUSES, 'status', errors);
  const resolutionNotes = validateText(body.resolutionNotes, 'resolutionNotes', 2000, errors, {
    required: status === 'resolved' || status === 'dismissed',
  });
  return { errors, value: { status, resolutionNotes } };
};

const validateListIncidentsQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit } = parsePagination(raw, errors);
  const examSessionId = parseUuid(raw.examSessionId, 'examSessionId', errors, { required: false });
  const roomId = parseUuid(raw.roomId, 'roomId', errors, { required: false });
  const category = parseEnum(raw.category, INCIDENT_CATEGORIES, 'category', errors, { required: false });
  const status = parseEnum(raw.status, INCIDENT_STATUSES, 'status', errors, { required: false });
  return { errors, value: { page, limit, examSessionId, roomId, category, status } };
};

module.exports = {
  ROOM_STATUSES,
  SESSION_STATUSES,
  INVIGILATOR_ASSIGNMENT_STATUSES,
  ATTENDANCE_STATUSES,
  INCIDENT_CATEGORIES,
  INCIDENT_STATUSES,
  validateUuidParam,
  validateCreateRoomBody,
  validateUpdateRoomBody,
  validateListRoomsQuery,
  validateCreateSeatBody,
  validateBulkCreateSeatsBody,
  validateUpdateSeatBody,
  validateCreateSessionBody,
  validateUpdateSessionBody,
  validateListSessionsQuery,
  validateAssignSessionRoomBody,
  validateCreateSeatAllocationBody,
  validateBulkSeatAllocationsBody,
  validateUpdateSeatAllocationBody,
  validateListSeatAllocationsQuery,
  validateCreateInvigilatorAssignmentBody,
  validateUpdateInvigilatorAssignmentBody,
  validateListInvigilatorsQuery,
  validateListMyAssignmentsQuery,
  validateUpsertAttendanceBody,
  validateBulkAttendanceBody,
  validateListAttendanceQuery,
  validateCreateIncidentBody,
  validateUpdateIncidentBody,
  validateListIncidentsQuery,
};
