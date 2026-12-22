const { PAGINATION } = require('../config/constants');
const { isValidUuid } = require('./validators');

const NOTIFICATION_TYPES = Object.freeze([
  'exam_schedule',
  'room_change',
  'seating',
  'assignment',
  'moderation',
  'result_publication',
  'rechecking',
]);

const REPORT_FORMATS = Object.freeze(['json', 'csv']);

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

const parseIsoTimestamp = (value, field, errors, { required = false } = {}) => {
  if (value === undefined || value === null || value === '') {
    if (required) errors.push({ field, message: `${field} is required` });
    return null;
  }
  if (typeof value !== 'string') {
    errors.push({ field, message: `${field} must be an ISO-8601 timestamp string` });
    return null;
  }
  const trimmed = value.trim();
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
  let page = PAGINATION.DEFAULT_PAGE;
  if (raw.page !== undefined && raw.page !== '') {
    const p = Number(raw.page);
    if (!Number.isInteger(p) || p < 1) {
      errors.push({ field: 'page', message: 'page must be a positive integer' });
    } else {
      page = p;
    }
  }
  let limit = PAGINATION.DEFAULT_LIMIT;
  if (raw.limit !== undefined && raw.limit !== '') {
    const l = Number(raw.limit);
    if (!Number.isInteger(l) || l < 1 || l > PAGINATION.MAX_LIMIT) {
      errors.push({ field: 'limit', message: `limit must be an integer between 1 and ${PAGINATION.MAX_LIMIT}` });
    } else {
      limit = l;
    }
  }
  return { page, limit };
};

const parseBooleanFilter = (rawVal, field, errors) => {
  if (rawVal === undefined || rawVal === '') return null;
  if (rawVal === true || rawVal === 'true') return true;
  if (rawVal === false || rawVal === 'false') return false;
  errors.push({ field, message: `${field} must be "true" or "false"` });
  return null;
};

const validateUuidParam = (name) => (params) => {
  const errors = [];
  const val = parseUuid(params && params[name], name, errors);
  return { errors, value: { [name]: val } };
};

// ---------------- Notifications ----------------
const validateListNotificationsQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit } = parsePagination(raw, errors);
  const notificationType = parseEnum(raw.type, NOTIFICATION_TYPES, 'type', errors, { required: false });
  const unreadOnly = parseBooleanFilter(raw.unreadOnly, 'unreadOnly', errors);
  return { errors, value: { page, limit, notificationType, unreadOnly } };
};

const validateCreateNotificationBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const recipientUserId = parseUuid(body.recipientUserId, 'recipientUserId', errors);
  const notificationType = parseEnum(body.notificationType, NOTIFICATION_TYPES, 'notificationType', errors);
  const title = validateText(body.title, 'title', 200, errors);
  const message = validateText(body.message, 'message', 2000, errors);
  const referenceType = validateText(body.referenceType, 'referenceType', 64, errors, { required: false });
  const referenceId = parseUuid(body.referenceId, 'referenceId', errors, { required: false });
  const deduplicationKey = validateText(body.deduplicationKey, 'deduplicationKey', 200, errors, {
    required: false,
  });

  if ((referenceType && !referenceId) || (!referenceType && referenceId)) {
    errors.push({
      field: 'reference',
      message: 'referenceType and referenceId must either both be provided or both be omitted',
    });
  }

  return {
    errors,
    value: {
      recipientUserId,
      notificationType,
      title,
      message,
      referenceType,
      referenceId,
      deduplicationKey,
    },
  };
};

const validateBulkNotificationBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  if (!Array.isArray(body.recipientUserIds) || body.recipientUserIds.length === 0) {
    errors.push({ field: 'recipientUserIds', message: 'recipientUserIds must be a non-empty array of UUIDs' });
    return { errors };
  }
  if (body.recipientUserIds.length > 500) {
    errors.push({ field: 'recipientUserIds', message: 'Maximum 500 recipients per bulk notification' });
    return { errors };
  }
  const recipientUserIds = [
    ...new Set(
      body.recipientUserIds
        .map((id, i) => parseUuid(id, `recipientUserIds[${i}]`, errors))
        .filter(Boolean)
    ),
  ];
  const notificationType = parseEnum(body.notificationType, NOTIFICATION_TYPES, 'notificationType', errors);
  const title = validateText(body.title, 'title', 200, errors);
  const message = validateText(body.message, 'message', 2000, errors);
  const referenceType = validateText(body.referenceType, 'referenceType', 64, errors, { required: false });
  const referenceId = parseUuid(body.referenceId, 'referenceId', errors, { required: false });
  const deduplicationKey = validateText(body.deduplicationKey, 'deduplicationKey', 200, errors, {
    required: false,
  });

  if ((referenceType && !referenceId) || (!referenceType && referenceId)) {
    errors.push({
      field: 'reference',
      message: 'referenceType and referenceId must either both be provided or both be omitted',
    });
  }

  return {
    errors,
    value: {
      recipientUserIds,
      notificationType,
      title,
      message,
      referenceType,
      referenceId,
      deduplicationKey,
    },
  };
};

// ---------------- Audit Logs ----------------
const validateListAuditLogsQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit } = parsePagination(raw, errors);
  const actorUserId = parseUuid(raw.actorUserId, 'actorUserId', errors, { required: false });
  const action = validateText(raw.action, 'action', 100, errors, { required: false });
  const entityType = validateText(raw.entityType, 'entityType', 64, errors, { required: false });
  const entityId = parseUuid(raw.entityId, 'entityId', errors, { required: false });
  const from = parseIsoTimestamp(raw.from, 'from', errors);
  const to = parseIsoTimestamp(raw.to, 'to', errors);

  if (from && to && new Date(to) < new Date(from)) {
    errors.push({ field: 'to', message: 'to must be on or after from' });
  }

  return { errors, value: { page, limit, actorUserId, action, entityType, entityId, from, to } };
};

// ---------------- Reports ----------------
const validateExamScheduleReportQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const academicTermId = parseUuid(raw.academicTermId, 'academicTermId', errors, { required: false });
  const examSessionId = parseUuid(raw.examSessionId, 'examSessionId', errors, { required: false });
  const from = parseIsoTimestamp(raw.from, 'from', errors);
  const to = parseIsoTimestamp(raw.to, 'to', errors);
  const format = parseEnum(raw.format, REPORT_FORMATS, 'format', errors, { required: false }) || 'json';
  return { errors, value: { academicTermId, examSessionId, from, to, format } };
};

const validateAwardListReportQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const examSessionId = parseUuid(raw.examSessionId, 'examSessionId', errors, { required: true });
  const format = parseEnum(raw.format, REPORT_FORMATS, 'format', errors, { required: false }) || 'json';
  return { errors, value: { examSessionId, format } };
};

const validateModerationIncidentReportQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const examSessionId = parseUuid(raw.examSessionId, 'examSessionId', errors, { required: false });
  const from = parseIsoTimestamp(raw.from, 'from', errors);
  const to = parseIsoTimestamp(raw.to, 'to', errors);
  const format = parseEnum(raw.format, REPORT_FORMATS, 'format', errors, { required: false }) || 'json';
  return { errors, value: { examSessionId, from, to, format } };
};

const validateInvigilatorDutyReportQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const academicTermId = parseUuid(raw.academicTermId, 'academicTermId', errors, { required: false });
  const examSessionId = parseUuid(raw.examSessionId, 'examSessionId', errors, { required: false });
  const format = parseEnum(raw.format, REPORT_FORMATS, 'format', errors, { required: false }) || 'json';
  return { errors, value: { academicTermId, examSessionId, format } };
};

module.exports = {
  NOTIFICATION_TYPES,
  REPORT_FORMATS,
  validateUuidParam,
  validateListNotificationsQuery,
  validateCreateNotificationBody,
  validateBulkNotificationBody,
  validateListAuditLogsQuery,
  validateExamScheduleReportQuery,
  validateAwardListReportQuery,
  validateModerationIncidentReportQuery,
  validateInvigilatorDutyReportQuery,
};
