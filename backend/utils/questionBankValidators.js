const { PAGINATION } = require('../config/constants');
const { isValidUuid } = require('./validators');

const QUESTION_TYPES = Object.freeze(['mcq', 'short_answer', 'descriptive', 'numerical', 'case_based']);
const DIFFICULTIES = Object.freeze(['easy', 'medium', 'hard']);
const QUESTION_STATUSES = Object.freeze(['active', 'archived']);
const QUESTION_VERSION_STATUSES = Object.freeze([
  'draft',
  'submitted',
  'revision_required',
  'approved',
  'rejected',
  'archived',
]);
const PAPER_VERSION_STATUSES = Object.freeze([
  'draft',
  'submitted',
  'under_moderation',
  'revision_required',
  'approved',
  'rejected',
  'released',
]);
const MODERATION_DECISIONS = Object.freeze(['approved', 'revision_required', 'rejected']);

const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;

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

const parsePositiveMarks = (value, field, errors) => {
  const num = Number(value);
  if (value === undefined || value === null || value === '' || !Number.isFinite(num)) {
    errors.push({ field, message: `${field} must be a positive number` });
    return null;
  }
  if (num <= 0 || num > 999999.99) {
    errors.push({ field, message: `${field} must be greater than 0 and at most 999999.99` });
    return null;
  }
  if (Number(num.toFixed(2)) !== num) {
    errors.push({ field, message: `${field} may have at most 2 decimal places` });
    return null;
  }
  return num;
};

const parsePositiveInt = (value, field, errors, fallback = null) => {
  if (value === undefined || value === '') return fallback;
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1) {
    errors.push({ field, message: `${field} must be a positive integer` });
    return fallback;
  }
  return num;
};

const parsePagination = (raw, errors) => {
  const page = parsePositiveInt(raw.page, 'page', errors, PAGINATION.DEFAULT_PAGE);
  let limit = parsePositiveInt(raw.limit, 'limit', errors, PAGINATION.DEFAULT_LIMIT);
  if (limit > PAGINATION.MAX_LIMIT) {
    errors.push({ field: 'limit', message: `limit must not exceed ${PAGINATION.MAX_LIMIT}` });
    limit = PAGINATION.MAX_LIMIT;
  }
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

// ---------------- Topics ----------------
const validateCreateTopicBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const courseId = parseUuid(body.courseId, 'courseId', errors);
  const name = validateText(body.name, 'name', 150, errors);
  return { errors, value: { courseId, name } };
};

const validateUpdateTopicBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const name = validateText(body.name, 'name', 150, errors);
  return { errors, value: { name } };
};

const validateListCourseScopedQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit, search } = parsePagination(raw, errors);
  const courseId = parseUuid(raw.courseId, 'courseId', errors, { required: false });
  return { errors, value: { page, limit, search, courseId } };
};

// ---------------- Course Learning Outcomes ----------------
const validateCreateOutcomeBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const courseId = parseUuid(body.courseId, 'courseId', errors);
  const outcomeCode = validateText(body.outcomeCode, 'outcomeCode', 32, errors);
  const description = validateText(body.description, 'description', 1000, errors);
  return {
    errors,
    value: {
      courseId,
      outcomeCode: outcomeCode ? outcomeCode.toUpperCase() : null,
      description,
    },
  };
};

const validateUpdateOutcomeBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const value = {};
  if (Object.prototype.hasOwnProperty.call(body, 'outcomeCode')) {
    const code = validateText(body.outcomeCode, 'outcomeCode', 32, errors);
    if (code) value.outcomeCode = code.toUpperCase();
  }
  if (Object.prototype.hasOwnProperty.call(body, 'description')) {
    value.description = validateText(body.description, 'description', 1000, errors);
  }
  if (Object.keys(value).length === 0 && errors.length === 0) {
    errors.push({ field: 'body', message: 'Provide outcomeCode or description to update' });
  }
  return { errors, value };
};

// ---------------- Options helper ----------------
const validateOptionItem = (opt, idx, errors) => {
  if (!opt || typeof opt !== 'object' || Array.isArray(opt)) {
    errors.push({ field: `options[${idx}]`, message: 'Option must be an object' });
    return null;
  }
  const optionLabel = validateText(opt.optionLabel, `options[${idx}].optionLabel`, 16, errors);
  const optionText = validateText(opt.optionText, `options[${idx}].optionText`, 1000, errors);
  if (opt.isCorrect !== undefined && typeof opt.isCorrect !== 'boolean') {
    errors.push({ field: `options[${idx}].isCorrect`, message: 'isCorrect must be a boolean' });
  }
  return { optionLabel, optionText, isCorrect: Boolean(opt.isCorrect) };
};

// ---------------- Questions & Versions ----------------
const validateCreateQuestionBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const courseId = parseUuid(body.courseId, 'courseId', errors);
  const questionType = parseEnum(body.questionType, QUESTION_TYPES, 'questionType', errors);
  const difficulty = parseEnum(body.difficulty, DIFFICULTIES, 'difficulty', errors);
  const prompt = validateText(body.prompt, 'prompt', 5000, errors);
  const answerKey = validateText(body.answerKey, 'answerKey', 5000, errors, { required: false });
  const markingGuidance = validateText(body.markingGuidance, 'markingGuidance', 5000, errors, {
    required: false,
  });
  const defaultMarks = parsePositiveMarks(body.defaultMarks, 'defaultMarks', errors);

  let options = [];
  if (body.options !== undefined) {
    if (!Array.isArray(body.options)) {
      errors.push({ field: 'options', message: 'options must be an array' });
    } else {
      options = body.options.map((o, i) => validateOptionItem(o, i, errors)).filter(Boolean);
    }
  }

  let topicIds = [];
  if (body.topicIds !== undefined) {
    if (!Array.isArray(body.topicIds)) {
      errors.push({ field: 'topicIds', message: 'topicIds must be an array of UUIDs' });
    } else {
      topicIds = [...new Set(body.topicIds.map((t, i) => parseUuid(t, `topicIds[${i}]`, errors)).filter(Boolean))];
    }
  }

  let outcomeIds = [];
  if (body.outcomeIds !== undefined) {
    if (!Array.isArray(body.outcomeIds)) {
      errors.push({ field: 'outcomeIds', message: 'outcomeIds must be an array of UUIDs' });
    } else {
      outcomeIds = [
        ...new Set(body.outcomeIds.map((o, i) => parseUuid(o, `outcomeIds[${i}]`, errors)).filter(Boolean)),
      ];
    }
  }

  return {
    errors,
    value: {
      courseId,
      questionType,
      difficulty,
      prompt,
      answerKey,
      markingGuidance,
      defaultMarks,
      options,
      topicIds,
      outcomeIds,
    },
  };
};

const validateUpdateQuestionBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const status = parseEnum(body.status, QUESTION_STATUSES, 'status', errors);
  return { errors, value: { status } };
};

const validateListQuestionsQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit, search } = parsePagination(raw, errors);
  const courseId = parseUuid(raw.courseId, 'courseId', errors, { required: false });
  const status = parseEnum(raw.status, QUESTION_STATUSES, 'status', errors, { required: false });
  const questionType = parseEnum(raw.questionType, QUESTION_TYPES, 'questionType', errors, {
    required: false,
  });
  const difficulty = parseEnum(raw.difficulty, DIFFICULTIES, 'difficulty', errors, {
    required: false,
  });
  const versionStatus = parseEnum(raw.versionStatus, QUESTION_VERSION_STATUSES, 'versionStatus', errors, {
    required: false,
  });
  const topicId = parseUuid(raw.topicId, 'topicId', errors, { required: false });
  const outcomeId = parseUuid(raw.outcomeId, 'outcomeId', errors, { required: false });
  return {
    errors,
    value: { page, limit, search, courseId, status, questionType, difficulty, versionStatus, topicId, outcomeId },
  };
};

const validateCreateQuestionVersionBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const questionType = parseEnum(body.questionType, QUESTION_TYPES, 'questionType', errors);
  const difficulty = parseEnum(body.difficulty, DIFFICULTIES, 'difficulty', errors);
  const prompt = validateText(body.prompt, 'prompt', 5000, errors);
  const answerKey = validateText(body.answerKey, 'answerKey', 5000, errors, { required: false });
  const markingGuidance = validateText(body.markingGuidance, 'markingGuidance', 5000, errors, {
    required: false,
  });
  const defaultMarks = parsePositiveMarks(body.defaultMarks, 'defaultMarks', errors);

  let options = [];
  if (body.options !== undefined) {
    if (!Array.isArray(body.options)) {
      errors.push({ field: 'options', message: 'options must be an array' });
    } else {
      options = body.options.map((o, i) => validateOptionItem(o, i, errors)).filter(Boolean);
    }
  }

  let topicIds = [];
  if (body.topicIds !== undefined) {
    if (!Array.isArray(body.topicIds)) {
      errors.push({ field: 'topicIds', message: 'topicIds must be an array of UUIDs' });
    } else {
      topicIds = [...new Set(body.topicIds.map((t, i) => parseUuid(t, `topicIds[${i}]`, errors)).filter(Boolean))];
    }
  }

  let outcomeIds = [];
  if (body.outcomeIds !== undefined) {
    if (!Array.isArray(body.outcomeIds)) {
      errors.push({ field: 'outcomeIds', message: 'outcomeIds must be an array of UUIDs' });
    } else {
      outcomeIds = [
        ...new Set(body.outcomeIds.map((o, i) => parseUuid(o, `outcomeIds[${i}]`, errors)).filter(Boolean)),
      ];
    }
  }

  return {
    errors,
    value: { questionType, difficulty, prompt, answerKey, markingGuidance, defaultMarks, options, topicIds, outcomeIds },
  };
};

const validateUpdateQuestionVersionBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const value = {};
  if (Object.prototype.hasOwnProperty.call(body, 'questionType')) {
    value.questionType = parseEnum(body.questionType, QUESTION_TYPES, 'questionType', errors);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'difficulty')) {
    value.difficulty = parseEnum(body.difficulty, DIFFICULTIES, 'difficulty', errors);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'prompt')) {
    value.prompt = validateText(body.prompt, 'prompt', 5000, errors);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'answerKey')) {
    value.answerKey = validateText(body.answerKey, 'answerKey', 5000, errors, { required: false });
  }
  if (Object.prototype.hasOwnProperty.call(body, 'markingGuidance')) {
    value.markingGuidance = validateText(body.markingGuidance, 'markingGuidance', 5000, errors, {
      required: false,
    });
  }
  if (Object.prototype.hasOwnProperty.call(body, 'defaultMarks')) {
    value.defaultMarks = parsePositiveMarks(body.defaultMarks, 'defaultMarks', errors);
  }
  if (Object.keys(value).length === 0 && errors.length === 0) {
    errors.push({ field: 'body', message: 'Provide at least one updatable field' });
  }
  return { errors, value };
};

const validateQuestionVersionStatusBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const status = parseEnum(body.status, QUESTION_VERSION_STATUSES, 'status', errors);
  return { errors, value: { status } };
};

const validateCreateOptionBody = (body) => {
  const errors = [];
  const item = validateOptionItem(body, 0, errors);
  return { errors, value: item };
};

const validateUpdateOptionBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const value = {};
  if (Object.prototype.hasOwnProperty.call(body, 'optionLabel')) {
    value.optionLabel = validateText(body.optionLabel, 'optionLabel', 16, errors);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'optionText')) {
    value.optionText = validateText(body.optionText, 'optionText', 1000, errors);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'isCorrect')) {
    if (typeof body.isCorrect !== 'boolean') {
      errors.push({ field: 'isCorrect', message: 'isCorrect must be a boolean' });
    } else {
      value.isCorrect = body.isCorrect;
    }
  }
  if (Object.keys(value).length === 0 && errors.length === 0) {
    errors.push({ field: 'body', message: 'Provide optionLabel, optionText, or isCorrect to update' });
  }
  return { errors, value };
};

const validateTopicMappingBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const topicId = parseUuid(body.topicId, 'topicId', errors);
  return { errors, value: { topicId } };
};

const validateOutcomeMappingBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const outcomeId = parseUuid(body.outcomeId, 'outcomeId', errors);
  return { errors, value: { outcomeId } };
};

// ---------------- Papers & Paper Versions ----------------
const validateCreatePaperBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const courseId = parseUuid(body.courseId, 'courseId', errors);
  const title = validateText(body.title, 'title', 200, errors);
  const createInitialVersion = body.createInitialVersion !== false;
  return { errors, value: { courseId, title, createInitialVersion } };
};

const validateUpdatePaperBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const title = validateText(body.title, 'title', 200, errors);
  return { errors, value: { title } };
};

const validateListPapersQuery = (query) => {
  const errors = [];
  const raw = query || {};
  const { page, limit, search } = parsePagination(raw, errors);
  const courseId = parseUuid(raw.courseId, 'courseId', errors, { required: false });
  const status = parseEnum(raw.status, PAPER_VERSION_STATUSES, 'status', errors, { required: false });
  return { errors, value: { page, limit, search, courseId, status } };
};

const validateAddPaperQuestionBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const questionVersionId = parseUuid(body.questionVersionId, 'questionVersionId', errors);
  const displayOrder = parsePositiveInt(body.displayOrder, 'displayOrder', errors);
  if (!displayOrder && !errors.some((e) => e.field === 'displayOrder')) {
    errors.push({ field: 'displayOrder', message: 'displayOrder is required' });
  }
  const maxMarks = parsePositiveMarks(body.maxMarks, 'maxMarks', errors);
  return { errors, value: { questionVersionId, displayOrder, maxMarks } };
};

const MAX_RULES = 20;
const MAX_QUESTIONS_PER_RULE = 50;

const validateRandomQuestionsBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || !Array.isArray(body.rules) || body.rules.length === 0) {
    return { errors: [{ field: 'rules', message: 'rules must be a non-empty array' }] };
  }
  if (body.rules.length > MAX_RULES) {
    return { errors: [{ field: 'rules', message: `Use at most ${MAX_RULES} rules` }] };
  }
  const oneOf = (value, allowed, field) => {
    if (value === undefined || value === null || value === '') return null;
    if (!allowed.includes(value)) {
      errors.push({ field, message: `Invalid ${field}. Allowed values: ${allowed.join(', ')}` });
      return null;
    }
    return value;
  };
  const isGiven = (value) => value !== undefined && value !== null && value !== '';
  const rules = body.rules.map((raw, index) => {
    const rule = raw && typeof raw === 'object' ? raw : {};
    const field = `rules[${index}]`;
    const count = Number(rule.count);
    if (!Number.isInteger(count) || count < 1 || count > MAX_QUESTIONS_PER_RULE) {
      errors.push({
        field: `${field}.count`,
        message: `count must be a whole number from 1 to ${MAX_QUESTIONS_PER_RULE}`,
      });
    }
    return {
      count,
      topicId: isGiven(rule.topicId) ? parseUuid(rule.topicId, `${field}.topicId`, errors) : null,
      difficulty: oneOf(rule.difficulty, DIFFICULTIES, `${field}.difficulty`),
      questionType: oneOf(rule.questionType, QUESTION_TYPES, `${field}.questionType`),
      maxMarks: isGiven(rule.maxMarks)
        ? parsePositiveMarks(rule.maxMarks, `${field}.maxMarks`, errors)
        : null,
    };
  });
  return { errors, value: { rules } };
};

const validateUpdatePaperQuestionBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const value = {};
  if (Object.prototype.hasOwnProperty.call(body, 'displayOrder')) {
    value.displayOrder = parsePositiveInt(body.displayOrder, 'displayOrder', errors);
  }
  if (Object.prototype.hasOwnProperty.call(body, 'maxMarks')) {
    value.maxMarks = parsePositiveMarks(body.maxMarks, 'maxMarks', errors);
  }
  if (Object.keys(value).length === 0 && errors.length === 0) {
    errors.push({ field: 'body', message: 'Provide displayOrder or maxMarks to update' });
  }
  return { errors, value };
};

const validatePaperStatusReasonBody = (body) => {
  const errors = [];
  if (body !== undefined && body !== null && (typeof body !== 'object' || Array.isArray(body))) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const reason = body ? validateText(body.reason, 'reason', 1000, errors, { required: false }) : null;
  return { errors, value: { reason } };
};

const validateModerationReviewBody = (body) => {
  const errors = [];
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Request body must be a JSON object' }] };
  }
  const decision = parseEnum(body.decision, MODERATION_DECISIONS, 'decision', errors);
  const comments = validateText(body.comments, 'comments', 2000, errors, {
    required: decision === 'revision_required' || decision === 'rejected',
  });
  return { errors, value: { decision, comments } };
};

module.exports = {
  QUESTION_TYPES,
  DIFFICULTIES,
  QUESTION_STATUSES,
  QUESTION_VERSION_STATUSES,
  PAPER_VERSION_STATUSES,
  MODERATION_DECISIONS,
  validateUuidParam,
  validateCreateTopicBody,
  validateUpdateTopicBody,
  validateListCourseScopedQuery,
  validateCreateOutcomeBody,
  validateUpdateOutcomeBody,
  validateCreateQuestionBody,
  validateUpdateQuestionBody,
  validateListQuestionsQuery,
  validateCreateQuestionVersionBody,
  validateUpdateQuestionVersionBody,
  validateQuestionVersionStatusBody,
  validateCreateOptionBody,
  validateUpdateOptionBody,
  validateTopicMappingBody,
  validateOutcomeMappingBody,
  validateCreatePaperBody,
  validateUpdatePaperBody,
  validateListPapersQuery,
  validateAddPaperQuestionBody,
  validateRandomQuestionsBody,
  validateUpdatePaperQuestionBody,
  validatePaperStatusReasonBody,
  validateModerationReviewBody,
};
