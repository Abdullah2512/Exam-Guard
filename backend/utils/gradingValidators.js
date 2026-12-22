const { PAGINATION } = require('../config/constants');
const { isValidUuid } = require('./validators');

const RESULT_STATUSES = Object.freeze([
  'draft',
  'submitted',
  'under_moderation',
  'revision_required',
  'approved',
  'published',
]);
const RESULT_MODERATION_DECISIONS = Object.freeze(['approved', 'revision_required', 'rejected']);
const RESULT_ADJUSTMENT_TYPES = Object.freeze(['none', 'correction']);
const GRACE_MARK_STATUSES = Object.freeze([
  'requested',
  'under_review',
  'approved',
  'rejected',
  'withdrawn',
  'applied',
]);
const RECHECKING_STATUSES = Object.freeze([
  'requested',
  'under_review',
  'approved',
  'rejected',
  'completed',
  'withdrawn',
]);

// Default institutional percentage grading policy (rounded to 2 decimal places)
const GRADING_POLICY = Object.freeze({
  name: 'ExamGuard Standard Percentage Scale',
  passThresholdPercent: 50,
  boundaries: Object.freeze([
    Object.freeze({ minPercent: 90, grade: 'A+', gpaPoints: 4.0 }),
    Object.freeze({ minPercent: 85, grade: 'A', gpaPoints: 4.0 }),
    Object.freeze({ minPercent: 80, grade: 'A-', gpaPoints: 3.7 }),
    Object.freeze({ minPercent: 75, grade: 'B+', gpaPoints: 3.3 }),
    Object.freeze({ minPercent: 70, grade: 'B', gpaPoints: 3.0 }),
    Object.freeze({ minPercent: 65, grade: 'B-', gpaPoints: 2.7 }),
    Object.freeze({ minPercent: 60, grade: 'C+', gpaPoints: 2.3 }),
    Object.freeze({ minPercent: 55, grade: 'C', gpaPoints: 2.0 }),
    Object.freeze({ minPercent: 50, grade: 'D', gpaPoints: 1.0 }),
    Object.freeze({ minPercent: 0, grade: 'F', gpaPoints: 0.0 }),
  ]),
});

const round2 = (num) => Math.round((Number(num) + Number.EPSILON) * 100) / 100;

const calculateGrade = (totalMarks, paperMaxMarks) => {
  const total = Number(totalMarks);
  const max = Number(paperMaxMarks);
  if (!Number.isFinite(total) || !Number.isFinite(max) || max <= 0) {
    return { percentage: 0, grade: 'F', passed: false };
  }
  const percentage = round2((total / max) * 100);
  const match =
    GRADING_POLICY.boundaries.find((b) => percentage >= b.minPercent) ||
    GRADING_POLICY.boundaries[GRADING_POLICY.boundaries.length - 1];
  return {
    percentage,
    grade: match.grade,
    passed: percentage >= GRADING_POLICY.passThresholdPercent,
  };
};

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

const parseMarks = (value, field, errors, { min = 0, allowZero = true, allowNegative = false } = {}) => {
  const num = Number(value);
  if (value === undefined || value === null || value === '' || !Number.isFinite(num)) {
    errors.push({ field, message: `${field} must be a valid number` });
    return null;
  }
  if (!allowNegative && (allowZero ? num < min : num <= min)) {
    errors.push({
      field,
      message: allowZero ? `${field} must be at least ${min}` : `${field} must be greater than ${min}`,
    });
    return null;
  }
  if (Math.abs(num) > 999999.99) {
    errors.push({ field, message: `${field} magnitude must not exceed 999999.99` });
    return null;
  }
  if (Math.round(num * 100) !== num * 100) {
    errors.push({ field, message: `${field} may have at most 2 decimal places` });
    return null;
  }
  return num;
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

const validateUuidParam = (name) => (params) => {
  const errors = [];
  const val = parseUuid(params && params[name], name, errors);
  return { errors, value: { [name]: val } };
};

// ---------------- Question Marks ----------------
const validateUpsertMarkBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const enrollmentId = parseUuid(body.enrollmentId, 'enrollmentId', errors);
  const paperQuestionId = parseUuid(body.paperQuestionId, 'paperQuestionId', errors);
  const marksAwarded = parseMarks(body.marksAwarded, 'marksAwarded', errors, { min: 0, allowZero: true });
  const reason = validateText(body.reason, 'reason', 500, errors, { required: false });
  return { errors, value: { enrollmentId, paperQuestionId, marksAwarded, reason } };
};

const validateBulkMarksBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  if (!Array.isArray(body.marks) || body.marks.length === 0) {
    errors.push({ field: 'marks', message: 'marks must be a non-empty array' });
    return { errors };
  }
  if (body.marks.length > 500) {
    errors.push({ field: 'marks', message: 'Maximum 500 mark entries per bulk request' });
    return { errors };
  }
  const reason = validateText(body.reason, 'reason', 500, errors, { required: false });
  const marks = body.marks
    .map((item, i) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        errors.push({ field: `marks[${i}]`, message: 'Mark entry must be an object' });
        return null;
      }
      return {
        enrollmentId: parseUuid(item.enrollmentId, `marks[${i}].enrollmentId`, errors),
        paperQuestionId: parseUuid(item.paperQuestionId, `marks[${i}].paperQuestionId`, errors),
        marksAwarded: parseMarks(item.marksAwarded, `marks[${i}].marksAwarded`, errors, {
          min: 0,
          allowZero: true,
        }),
        reason: validateText(item.reason, `marks[${i}].reason`, 500, errors, { required: false }) || reason,
      };
    })
    .filter(Boolean);
  return { errors, value: { marks } };
};

const validateListMarksQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const enrollmentId = parseUuid(raw.enrollmentId, 'enrollmentId', errors, { required: false });
  const paperQuestionId = parseUuid(raw.paperQuestionId, 'paperQuestionId', errors, { required: false });
  return { errors, value: { enrollmentId, paperQuestionId } };
};

// ---------------- Results ----------------
const validateListResultsQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit } = parsePagination(raw, errors);
  const examSessionId = parseUuid(raw.examSessionId, 'examSessionId', errors, { required: false });
  const courseOfferingId = parseUuid(raw.courseOfferingId, 'courseOfferingId', errors, { required: false });
  const studentUserId = parseUuid(raw.studentUserId, 'studentUserId', errors, { required: false });
  const status = parseEnum(raw.status, RESULT_STATUSES, 'status', errors, { required: false });
  return { errors, value: { page, limit, examSessionId, courseOfferingId, studentUserId, status } };
};

const validateCalculateResultsBody = (body) => {
  const errors = [];
  if (body !== undefined && body !== null && (typeof body !== 'object' || Array.isArray(body))) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const enrollmentId = body
    ? parseUuid(body.enrollmentId, 'enrollmentId', errors, { required: false })
    : null;
  const reason = body ? validateText(body.reason, 'reason', 500, errors, { required: false }) : null;
  return { errors, value: { enrollmentId, reason } };
};

const validateOptionalReasonBody = (body) => {
  const errors = [];
  if (body !== undefined && body !== null && (typeof body !== 'object' || Array.isArray(body))) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const reason = body ? validateText(body.reason, 'reason', 500, errors, { required: false }) : null;
  return { errors, value: { reason } };
};

const validateResultModerationBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const decision = parseEnum(body.decision, RESULT_MODERATION_DECISIONS, 'decision', errors);
  const adjustmentType =
    parseEnum(body.adjustmentType, RESULT_ADJUSTMENT_TYPES, 'adjustmentType', errors, {
      required: false,
    }) || 'none';
  let marksAdjustment = 0;
  if (adjustmentType === 'correction') {
    if (decision !== 'approved') {
      errors.push({
        field: 'adjustmentType',
        message: 'Correction adjustments are only allowed when decision is approved',
      });
    }
    const parsed = parseMarks(body.marksAdjustment, 'marksAdjustment', errors, {
      allowNegative: true,
    });
    if (parsed === 0) {
      errors.push({
        field: 'marksAdjustment',
        message: 'marksAdjustment must be non-zero when adjustmentType is correction',
      });
    }
    marksAdjustment = parsed === null ? 0 : parsed;
  } else if (body.marksAdjustment !== undefined && Number(body.marksAdjustment) !== 0) {
    errors.push({
      field: 'marksAdjustment',
      message: 'marksAdjustment must be 0 when adjustmentType is none',
    });
  }

  const comments = validateText(body.comments, 'comments', 2000, errors, {
    required: decision !== 'approved' || adjustmentType === 'correction',
  });
  return { errors, value: { decision, adjustmentType, marksAdjustment, comments } };
};

// ---------------- Grace Marks ----------------
const validateCreateGraceRequestBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const resultId = parseUuid(body.resultId, 'resultId', errors);
  const requestedAdjustment = parseMarks(body.requestedAdjustment, 'requestedAdjustment', errors, {
    min: 0,
    allowZero: false,
  });
  const reason = validateText(body.reason, 'reason', 1000, errors);
  return { errors, value: { resultId, requestedAdjustment, reason } };
};

const validateListGraceRequestsQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit } = parsePagination(raw, errors);
  const resultId = parseUuid(raw.resultId, 'resultId', errors, { required: false });
  const status = parseEnum(raw.status, GRACE_MARK_STATUSES, 'status', errors, { required: false });
  return { errors, value: { page, limit, resultId, status } };
};

const validateGraceDecisionBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const decision = parseEnum(body.decision, ['approved', 'rejected'], 'decision', errors);
  const resolution = validateText(body.resolution, 'resolution', 1000, errors, {
    required: decision === 'rejected',
  });
  return { errors, value: { decision, resolution } };
};

// ---------------- Rechecking / Re-evaluation ----------------
const validateCreateRecheckingBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const resultId = parseUuid(body.resultId, 'resultId', errors);
  const reason = validateText(body.reason, 'reason', 1000, errors);
  return { errors, value: { resultId, reason } };
};

const validateListRecheckingQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit } = parsePagination(raw, errors);
  const resultId = parseUuid(raw.resultId, 'resultId', errors, { required: false });
  const status = parseEnum(raw.status, RECHECKING_STATUSES, 'status', errors, { required: false });
  return { errors, value: { page, limit, resultId, status } };
};

const validateRecheckingDecisionBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const decision = parseEnum(body.decision, ['approved', 'rejected'], 'decision', errors);
  const resolution = validateText(body.resolution, 'resolution', 1000, errors, {
    required: decision === 'rejected',
  });
  return { errors, value: { decision, resolution } };
};

const validateCompleteRecheckingBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const resolution = validateText(body.resolution, 'resolution', 1000, errors);
  let markUpdates = [];
  if (body.markUpdates !== undefined) {
    if (!Array.isArray(body.markUpdates)) {
      errors.push({ field: 'markUpdates', message: 'markUpdates must be an array' });
    } else if (body.markUpdates.length > 200) {
      errors.push({ field: 'markUpdates', message: 'Maximum 200 mark updates per re-evaluation' });
    } else {
      markUpdates = body.markUpdates
        .map((item, i) => {
          if (!item || typeof item !== 'object' || Array.isArray(item)) {
            errors.push({ field: `markUpdates[${i}]`, message: 'Mark update must be an object' });
            return null;
          }
          return {
            paperQuestionId: parseUuid(item.paperQuestionId, `markUpdates[${i}].paperQuestionId`, errors),
            marksAwarded: parseMarks(item.marksAwarded, `markUpdates[${i}].marksAwarded`, errors, {
              min: 0,
              allowZero: true,
            }),
            reason: validateText(item.reason, `markUpdates[${i}].reason`, 500, errors),
          };
        })
        .filter(Boolean);
    }
  }
  return { errors, value: { resolution, markUpdates } };
};

module.exports = {
  RESULT_STATUSES,
  RESULT_MODERATION_DECISIONS,
  GRACE_MARK_STATUSES,
  RECHECKING_STATUSES,
  GRADING_POLICY,
  round2,
  calculateGrade,
  validateUuidParam,
  validateUpsertMarkBody,
  validateBulkMarksBody,
  validateListMarksQuery,
  validateListResultsQuery,
  validateCalculateResultsBody,
  validateOptionalReasonBody,
  validateResultModerationBody,
  validateCreateGraceRequestBody,
  validateListGraceRequestsQuery,
  validateGraceDecisionBody,
  validateCreateRecheckingBody,
  validateListRecheckingQuery,
  validateRecheckingDecisionBody,
  validateCompleteRecheckingBody,
};
