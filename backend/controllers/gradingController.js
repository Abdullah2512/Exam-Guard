const gradingService = require('../services/gradingService');
const { sendSuccess } = require('../utils/response');

const ctx = (req) => ({
  ipAddress: req.ip || null,
  userAgent: req.get('user-agent') || null,
});

const getGradingPolicy = (req, res) =>
  sendSuccess(res, 200, 'Grading policy retrieved successfully', gradingService.getGradingPolicy());

// Marks
const listSessionMarks = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Marks retrieved successfully', await gradingService.listSessionMarks(req.user, req.validated.params.sessionId, req.validated.query));
  } catch (err) { return next(err); }
};
const enterMark = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Mark saved successfully', await gradingService.enterMark(req.user, req.validated.params.sessionId, req.validated.body, ctx(req)));
  } catch (err) { return next(err); }
};
const bulkEnterMarks = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Marks saved successfully', await gradingService.bulkEnterMarks(req.user, req.validated.params.sessionId, req.validated.body.marks, ctx(req)));
  } catch (err) { return next(err); }
};
const getMarkHistory = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Mark history retrieved successfully', await gradingService.getMarkHistory(req.user, req.validated.params.markId));
  } catch (err) { return next(err); }
};

// Results
const calculateSessionResults = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Results calculated successfully', await gradingService.calculateSessionResults(req.user, req.validated.params.sessionId, req.validated.body, ctx(req)));
  } catch (err) { return next(err); }
};
const listResults = async (req, res, next) => {
  try {
    const { items, meta } = await gradingService.listResults(req.user, req.validated.query);
    return sendSuccess(res, 200, 'Results retrieved successfully', items, meta);
  } catch (err) { return next(err); }
};
const listMyPublishedResults = async (req, res, next) => {
  try {
    const { items, meta } = await gradingService.listMyPublishedResults(req.user, req.validated.query);
    return sendSuccess(res, 200, 'Published results retrieved successfully', items, meta);
  } catch (err) { return next(err); }
};
const getResultById = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Result retrieved successfully', await gradingService.getResultById(req.user, req.validated.params.id));
  } catch (err) { return next(err); }
};
const submitResult = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Result submitted for moderation', await gradingService.submitResult(req.user, req.validated.params.id, req.validated.body.reason, ctx(req)));
  } catch (err) { return next(err); }
};
const startResultModeration = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Result moderation started', await gradingService.startResultModeration(req.user, req.validated.params.id, req.validated.body.reason, ctx(req)));
  } catch (err) { return next(err); }
};
const submitResultModeration = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Result moderation review recorded successfully', await gradingService.submitResultModeration(req.user, req.validated.params.id, req.validated.body, ctx(req)));
  } catch (err) { return next(err); }
};
const publishResult = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Result published successfully', await gradingService.publishResult(req.user, req.validated.params.id, req.validated.body.reason, ctx(req)));
  } catch (err) { return next(err); }
};
const publishSessionResults = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Session results published successfully', await gradingService.publishSessionResults(req.user, req.validated.params.sessionId, req.validated.body.reason, ctx(req)));
  } catch (err) { return next(err); }
};
const listResultModerations = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Result moderation records retrieved successfully', await gradingService.listResultModerations(req.user, req.validated.params.id));
  } catch (err) { return next(err); }
};
const listResultStatusHistory = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Result status history retrieved successfully', await gradingService.listResultStatusHistory(req.user, req.validated.params.id));
  } catch (err) { return next(err); }
};
const getSessionStatistics = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Session statistics retrieved successfully', await gradingService.getSessionStatistics(req.user, req.validated.params.sessionId));
  } catch (err) { return next(err); }
};

// Grace Marks
const listGraceRequests = async (req, res, next) => {
  try {
    const { items, meta } = await gradingService.listGraceRequests(req.user, req.validated.query);
    return sendSuccess(res, 200, 'Grace mark requests retrieved successfully', items, meta);
  } catch (err) { return next(err); }
};
const getGraceRequestById = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Grace mark request retrieved successfully', await gradingService.getGraceRequestById(req.user, req.validated.params.id));
  } catch (err) { return next(err); }
};
const createGraceRequest = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Grace mark request submitted successfully', await gradingService.createGraceRequest(req.user, req.validated.body, ctx(req)));
  } catch (err) { return next(err); }
};
const startGraceReview = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Grace mark review started', await gradingService.startGraceReview(req.user, req.validated.params.id, req.validated.body.reason, ctx(req)));
  } catch (err) { return next(err); }
};
const decideGraceRequest = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Grace mark decision recorded successfully', await gradingService.decideGraceRequest(req.user, req.validated.params.id, req.validated.body, ctx(req)));
  } catch (err) { return next(err); }
};
const applyGraceRequest = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Grace marks applied successfully', await gradingService.applyGraceRequest(req.user, req.validated.params.id, req.validated.body.reason, ctx(req)));
  } catch (err) { return next(err); }
};
const withdrawGraceRequest = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Grace mark request withdrawn', await gradingService.withdrawGraceRequest(req.user, req.validated.params.id, req.validated.body.reason));
  } catch (err) { return next(err); }
};
const listGraceHistory = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Grace mark status history retrieved successfully', await gradingService.listGraceHistory(req.user, req.validated.params.id));
  } catch (err) { return next(err); }
};

// Rechecking / Re-evaluation
const listRecheckingRequests = async (req, res, next) => {
  try {
    const { items, meta } = await gradingService.listRecheckingRequests(req.user, req.validated.query);
    return sendSuccess(res, 200, 'Rechecking requests retrieved successfully', items, meta);
  } catch (err) { return next(err); }
};
const getRecheckingRequestById = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Rechecking request retrieved successfully', await gradingService.getRecheckingRequestById(req.user, req.validated.params.id));
  } catch (err) { return next(err); }
};
const createRecheckingRequest = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Rechecking request submitted successfully', await gradingService.createRecheckingRequest(req.user, req.validated.body, ctx(req)));
  } catch (err) { return next(err); }
};
const startRecheckingReview = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Rechecking review started', await gradingService.startRecheckingReview(req.user, req.validated.params.id, req.validated.body.reason));
  } catch (err) { return next(err); }
};
const decideRecheckingRequest = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Rechecking decision recorded successfully', await gradingService.decideRecheckingRequest(req.user, req.validated.params.id, req.validated.body, ctx(req)));
  } catch (err) { return next(err); }
};
const completeRecheckingRequest = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Rechecking and re-evaluation completed successfully', await gradingService.completeRecheckingRequest(req.user, req.validated.params.id, req.validated.body, ctx(req)));
  } catch (err) { return next(err); }
};
const withdrawRecheckingRequest = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Rechecking request withdrawn', await gradingService.withdrawRecheckingRequest(req.user, req.validated.params.id, req.validated.body.reason));
  } catch (err) { return next(err); }
};
const listRecheckingHistory = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Rechecking status history retrieved successfully', await gradingService.listRecheckingHistory(req.user, req.validated.params.id));
  } catch (err) { return next(err); }
};

module.exports = {
  getGradingPolicy,
  listSessionMarks,
  enterMark,
  bulkEnterMarks,
  getMarkHistory,
  calculateSessionResults,
  listResults,
  listMyPublishedResults,
  getResultById,
  submitResult,
  startResultModeration,
  submitResultModeration,
  publishResult,
  publishSessionResults,
  listResultModerations,
  listResultStatusHistory,
  getSessionStatistics,
  listGraceRequests,
  getGraceRequestById,
  createGraceRequest,
  startGraceReview,
  decideGraceRequest,
  applyGraceRequest,
  withdrawGraceRequest,
  listGraceHistory,
  listRecheckingRequests,
  getRecheckingRequestById,
  createRecheckingRequest,
  startRecheckingReview,
  decideRecheckingRequest,
  completeRecheckingRequest,
  withdrawRecheckingRequest,
  listRecheckingHistory,
};
