const express = require('express');
const gc = require('../controllers/gradingController');
const authenticate = require('../middleware/authenticate');
const { authorize } = require('../middleware/authorize');
const { validateBody, validateParams, validateQuery } = require('../middleware/validate');
const { noStore } = require('../middleware/securityHeaders');
const { ROLES } = require('../config/constants');
const {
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
} = require('../utils/gradingValidators');

const GRADERS = [ROLES.ADMINISTRATOR, ROLES.INSTRUCTOR];
const MODERATORS = [ROLES.ADMINISTRATOR, ROLES.MODERATOR];
const PUBLISHERS = [ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR];
const MARKS_READERS = [ROLES.ADMINISTRATOR, ROLES.INSTRUCTOR, ROLES.MODERATOR, ROLES.EXAM_COORDINATOR];
const RESULT_READERS = [
  ROLES.ADMINISTRATOR,
  ROLES.INSTRUCTOR,
  ROLES.MODERATOR,
  ROLES.EXAM_COORDINATOR,
  ROLES.STUDENT,
];
const GRACE_READERS = [ROLES.ADMINISTRATOR, ROLES.INSTRUCTOR, ROLES.MODERATOR];

const idParam = validateParams(validateUuidParam('id'));
const sessionIdParam = validateParams(validateUuidParam('sessionId'));
const markIdParam = validateParams(validateUuidParam('markId'));

// ===========================================================================
// Marks & Grading Router (/api/v1/grading)
// ===========================================================================
const gradingRouter = express.Router();
gradingRouter.use(authenticate, noStore);

gradingRouter.get('/policy', gc.getGradingPolicy);
gradingRouter.get('/marks/:markId/history', authorize(...MARKS_READERS), markIdParam, gc.getMarkHistory);
gradingRouter.get('/sessions/:sessionId/marks', authorize(...MARKS_READERS), sessionIdParam, validateQuery(validateListMarksQuery), gc.listSessionMarks);
gradingRouter.put('/sessions/:sessionId/marks', authorize(...GRADERS), sessionIdParam, validateBody(validateUpsertMarkBody), gc.enterMark);
gradingRouter.post('/sessions/:sessionId/marks/bulk', authorize(...GRADERS), sessionIdParam, validateBody(validateBulkMarksBody), gc.bulkEnterMarks);
gradingRouter.post('/sessions/:sessionId/calculate', authorize(...GRADERS), sessionIdParam, validateBody(validateCalculateResultsBody), gc.calculateSessionResults);

// ===========================================================================
// Results, Grace Marks & Rechecking Router (/api/v1/results)
// ===========================================================================
const resultRouter = express.Router();
resultRouter.use(authenticate, noStore);

// Literal prefixes BEFORE /:id
resultRouter.get('/me', authorize(ROLES.STUDENT), validateQuery(validateListResultsQuery), gc.listMyPublishedResults);
resultRouter.get('/sessions/:sessionId/statistics', authorize(...MARKS_READERS), sessionIdParam, gc.getSessionStatistics);
resultRouter.post('/sessions/:sessionId/publish', authorize(...PUBLISHERS), sessionIdParam, validateBody(validateOptionalReasonBody), gc.publishSessionResults);

// Grace mark requests
resultRouter.get('/grace-mark-requests', authorize(...GRACE_READERS), validateQuery(validateListGraceRequestsQuery), gc.listGraceRequests);
resultRouter.post('/grace-mark-requests', authorize(...GRADERS), validateBody(validateCreateGraceRequestBody), gc.createGraceRequest);
resultRouter.get('/grace-mark-requests/:id', authorize(...GRACE_READERS), idParam, gc.getGraceRequestById);
resultRouter.post('/grace-mark-requests/:id/start-review', authorize(...MODERATORS), idParam, validateBody(validateOptionalReasonBody), gc.startGraceReview);
resultRouter.post('/grace-mark-requests/:id/decision', authorize(...MODERATORS), idParam, validateBody(validateGraceDecisionBody), gc.decideGraceRequest);
resultRouter.post('/grace-mark-requests/:id/apply', authorize(...MODERATORS), idParam, validateBody(validateOptionalReasonBody), gc.applyGraceRequest);
resultRouter.post('/grace-mark-requests/:id/withdraw', authorize(...GRADERS), idParam, validateBody(validateOptionalReasonBody), gc.withdrawGraceRequest);
resultRouter.get('/grace-mark-requests/:id/history', authorize(...GRACE_READERS), idParam, gc.listGraceHistory);

// Rechecking / re-evaluation requests
resultRouter.get('/rechecking-requests', authorize(...RESULT_READERS), validateQuery(validateListRecheckingQuery), gc.listRecheckingRequests);
resultRouter.post('/rechecking-requests', authorize(ROLES.STUDENT), validateBody(validateCreateRecheckingBody), gc.createRecheckingRequest);
resultRouter.get('/rechecking-requests/:id', authorize(...RESULT_READERS), idParam, gc.getRecheckingRequestById);
resultRouter.post('/rechecking-requests/:id/start-review', authorize(...MODERATORS), idParam, validateBody(validateOptionalReasonBody), gc.startRecheckingReview);
resultRouter.post('/rechecking-requests/:id/decision', authorize(...MODERATORS), idParam, validateBody(validateRecheckingDecisionBody), gc.decideRecheckingRequest);
resultRouter.post('/rechecking-requests/:id/complete', authorize(...MODERATORS), idParam, validateBody(validateCompleteRecheckingBody), gc.completeRecheckingRequest);
resultRouter.post('/rechecking-requests/:id/withdraw', authorize(ROLES.STUDENT, ROLES.ADMINISTRATOR), idParam, validateBody(validateOptionalReasonBody), gc.withdrawRecheckingRequest);
resultRouter.get('/rechecking-requests/:id/history', authorize(...RESULT_READERS), idParam, gc.listRecheckingHistory);

// Results CRUD & moderation workflow
resultRouter.get('/', authorize(...RESULT_READERS), validateQuery(validateListResultsQuery), gc.listResults);
resultRouter.get('/:id', authorize(...RESULT_READERS), idParam, gc.getResultById);
resultRouter.post('/:id/submit', authorize(...GRADERS), idParam, validateBody(validateOptionalReasonBody), gc.submitResult);
resultRouter.post('/:id/start-moderation', authorize(...MODERATORS), idParam, validateBody(validateOptionalReasonBody), gc.startResultModeration);
resultRouter.post('/:id/moderations', authorize(...MODERATORS), idParam, validateBody(validateResultModerationBody), gc.submitResultModeration);
resultRouter.get('/:id/moderations', authorize(...MARKS_READERS), idParam, gc.listResultModerations);
resultRouter.get('/:id/history', authorize(...MARKS_READERS), idParam, gc.listResultStatusHistory);
resultRouter.post('/:id/publish', authorize(...PUBLISHERS), idParam, validateBody(validateOptionalReasonBody), gc.publishResult);

module.exports = {
  gradingRouter,
  resultRouter,
};
