const express = require('express');
const qbController = require('../controllers/questionBankController');
const authenticate = require('../middleware/authenticate');
const { authorize } = require('../middleware/authorize');
const { validateBody, validateParams, validateQuery } = require('../middleware/validate');
const { noStore } = require('../middleware/securityHeaders');
const { ROLES } = require('../config/constants');
const {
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
} = require('../utils/questionBankValidators');

const QB_READERS = [ROLES.ADMINISTRATOR, ROLES.INSTRUCTOR, ROLES.MODERATOR];
const QB_CATALOG_READERS = [ROLES.ADMINISTRATOR, ROLES.INSTRUCTOR, ROLES.MODERATOR, ROLES.EXAM_COORDINATOR];
const AUTHORS = [ROLES.ADMINISTRATOR, ROLES.INSTRUCTOR];
const MODERATORS = [ROLES.ADMINISTRATOR, ROLES.MODERATOR];
const PAPER_READERS = [ROLES.ADMINISTRATOR, ROLES.INSTRUCTOR, ROLES.MODERATOR, ROLES.EXAM_COORDINATOR];
const RELEASERS = [ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR];

const idParam = validateParams(validateUuidParam('id'));
const versionIdParam = validateParams(validateUuidParam('versionId'));
const optionIdParam = validateParams(validateUuidParam('optionId'));
const topicIdParam = validateParams(validateUuidParam('topicId'));
const outcomeIdParam = validateParams(validateUuidParam('outcomeId'));
const paperQuestionIdParam = validateParams(validateUuidParam('paperQuestionId'));

// ===========================================================================
// Question Bank Router (/api/v1/question-bank)
// ===========================================================================
const questionBankRouter = express.Router();
questionBankRouter.use(authenticate, noStore);

// Topics
questionBankRouter.get('/topics', authorize(...QB_CATALOG_READERS), validateQuery(validateListCourseScopedQuery), qbController.listTopics);
questionBankRouter.post('/topics', authorize(...AUTHORS), validateBody(validateCreateTopicBody), qbController.createTopic);
questionBankRouter.get('/topics/:id', authorize(...QB_CATALOG_READERS), idParam, qbController.getTopicById);
questionBankRouter.patch('/topics/:id', authorize(...AUTHORS), idParam, validateBody(validateUpdateTopicBody), qbController.updateTopic);
questionBankRouter.delete('/topics/:id', authorize(...AUTHORS), idParam, qbController.deleteTopic);

// Course Learning Outcomes
questionBankRouter.get('/outcomes', authorize(...QB_CATALOG_READERS), validateQuery(validateListCourseScopedQuery), qbController.listOutcomes);
questionBankRouter.post('/outcomes', authorize(...AUTHORS), validateBody(validateCreateOutcomeBody), qbController.createOutcome);
questionBankRouter.get('/outcomes/:id', authorize(...QB_CATALOG_READERS), idParam, qbController.getOutcomeById);
questionBankRouter.patch('/outcomes/:id', authorize(...AUTHORS), idParam, validateBody(validateUpdateOutcomeBody), qbController.updateOutcome);
questionBankRouter.delete('/outcomes/:id', authorize(...AUTHORS), idParam, qbController.deleteOutcome);

// Question versions (literal prefix must precede /questions/:id)
questionBankRouter.get('/questions/versions/:versionId', authorize(...QB_READERS), versionIdParam, qbController.getQuestionVersionById);
questionBankRouter.get('/questions/versions/:versionId/similar', authorize(...QB_READERS), versionIdParam, qbController.listSimilarQuestions);
questionBankRouter.patch('/questions/versions/:versionId', authorize(...AUTHORS), versionIdParam, validateBody(validateUpdateQuestionVersionBody), qbController.updateQuestionVersion);
questionBankRouter.patch('/questions/versions/:versionId/status', authorize(...QB_READERS), versionIdParam, validateBody(validateQuestionVersionStatusBody), qbController.updateQuestionVersionStatus);
questionBankRouter.delete('/questions/versions/:versionId', authorize(...AUTHORS), versionIdParam, qbController.deleteQuestionVersion);

// Options
questionBankRouter.post('/questions/versions/:versionId/options', authorize(...AUTHORS), versionIdParam, validateBody(validateCreateOptionBody), qbController.addQuestionOption);
questionBankRouter.patch('/questions/versions/:versionId/options/:optionId', authorize(...AUTHORS), versionIdParam, optionIdParam, validateBody(validateUpdateOptionBody), qbController.updateQuestionOption);
questionBankRouter.delete('/questions/versions/:versionId/options/:optionId', authorize(...AUTHORS), versionIdParam, optionIdParam, qbController.deleteQuestionOption);

// Topic & Outcome mappings
questionBankRouter.post('/questions/versions/:versionId/topics', authorize(...AUTHORS), versionIdParam, validateBody(validateTopicMappingBody), qbController.addTopicMapping);
questionBankRouter.delete('/questions/versions/:versionId/topics/:topicId', authorize(...AUTHORS), versionIdParam, topicIdParam, qbController.removeTopicMapping);
questionBankRouter.post('/questions/versions/:versionId/outcomes', authorize(...AUTHORS), versionIdParam, validateBody(validateOutcomeMappingBody), qbController.addOutcomeMapping);
questionBankRouter.delete('/questions/versions/:versionId/outcomes/:outcomeId', authorize(...AUTHORS), versionIdParam, outcomeIdParam, qbController.removeOutcomeMapping);

// Questions
questionBankRouter.get('/questions', authorize(...QB_READERS), validateQuery(validateListQuestionsQuery), qbController.listQuestions);
questionBankRouter.post('/questions', authorize(...AUTHORS), validateBody(validateCreateQuestionBody), qbController.createQuestion);
questionBankRouter.get('/questions/:id', authorize(...QB_READERS), idParam, qbController.getQuestionById);
questionBankRouter.patch('/questions/:id', authorize(...AUTHORS), idParam, validateBody(validateUpdateQuestionBody), qbController.updateQuestion);
questionBankRouter.get('/questions/:id/usage', authorize(...QB_READERS), idParam, qbController.listQuestionUsage);
questionBankRouter.get('/questions/:id/versions', authorize(...QB_READERS), idParam, qbController.listQuestionVersions);
questionBankRouter.post('/questions/:id/versions', authorize(...AUTHORS), idParam, validateBody(validateCreateQuestionVersionBody), qbController.createQuestionVersion);

// ===========================================================================
// Paper Router (/api/v1/papers)
// ===========================================================================
const paperRouter = express.Router();
paperRouter.use(authenticate, noStore);

// Paper versions (literal prefix must precede /:id)
paperRouter.get('/versions/:versionId', authorize(...PAPER_READERS), versionIdParam, qbController.getPaperVersionById);
paperRouter.delete('/versions/:versionId', authorize(...AUTHORS), versionIdParam, qbController.deletePaperVersion);

paperRouter.get('/versions/:versionId/print', authorize(...PAPER_READERS), versionIdParam, qbController.getPrintablePaper);

// Paper questions
paperRouter.post('/versions/:versionId/random-questions', authorize(...AUTHORS), versionIdParam, validateBody(validateRandomQuestionsBody), qbController.addRandomQuestions);
paperRouter.get('/versions/:versionId/questions', authorize(...PAPER_READERS), versionIdParam, qbController.listPaperQuestions);
paperRouter.post('/versions/:versionId/questions', authorize(...AUTHORS), versionIdParam, validateBody(validateAddPaperQuestionBody), qbController.addPaperQuestion);
paperRouter.patch('/versions/:versionId/questions/:paperQuestionId', authorize(...AUTHORS), versionIdParam, paperQuestionIdParam, validateBody(validateUpdatePaperQuestionBody), qbController.updatePaperQuestion);
paperRouter.delete('/versions/:versionId/questions/:paperQuestionId', authorize(...AUTHORS), versionIdParam, paperQuestionIdParam, qbController.removePaperQuestion);

// Workflow & moderation
paperRouter.post('/versions/:versionId/submit', authorize(...AUTHORS), versionIdParam, validateBody(validatePaperStatusReasonBody), qbController.submitPaperVersion);
paperRouter.post('/versions/:versionId/start-moderation', authorize(...MODERATORS), versionIdParam, validateBody(validatePaperStatusReasonBody), qbController.startPaperModeration);
paperRouter.post('/versions/:versionId/reviews', authorize(...MODERATORS), versionIdParam, validateBody(validateModerationReviewBody), qbController.submitModerationReview);
paperRouter.get('/versions/:versionId/reviews', authorize(...PAPER_READERS), versionIdParam, qbController.listModerationReviews);
paperRouter.get('/versions/:versionId/history', authorize(...PAPER_READERS), versionIdParam, qbController.listPaperStatusHistory);
paperRouter.post('/versions/:versionId/release', authorize(...RELEASERS), versionIdParam, validateBody(validatePaperStatusReasonBody), qbController.releasePaperVersion);

// Papers
paperRouter.get('/', authorize(...PAPER_READERS), validateQuery(validateListPapersQuery), qbController.listPapers);
paperRouter.post('/', authorize(...AUTHORS), validateBody(validateCreatePaperBody), qbController.createPaper);
paperRouter.get('/:id', authorize(...PAPER_READERS), idParam, qbController.getPaperById);
paperRouter.patch('/:id', authorize(...AUTHORS), idParam, validateBody(validateUpdatePaperBody), qbController.updatePaper);
paperRouter.post('/:id/versions', authorize(...AUTHORS), idParam, qbController.createPaperVersion);

module.exports = {
  questionBankRouter,
  paperRouter,
};
