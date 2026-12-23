const qbService = require('../services/questionBankService');
const { sendSuccess } = require('../utils/response');

const ctx = (req) => ({
  ipAddress: req.ip || null,
  userAgent: req.get('user-agent') || null,
});

// Topics
const listTopics = async (req, res, next) => {
  try {
    const { items, meta } = await qbService.listTopics(req.user, req.validated.query);
    return sendSuccess(res, 200, 'Topics retrieved successfully', items, meta);
  } catch (err) {
    return next(err);
  }
};
const getTopicById = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Topic retrieved successfully', await qbService.getTopicById(req.user, req.validated.params.id));
  } catch (err) {
    return next(err);
  }
};
const createTopic = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Topic created successfully', await qbService.createTopic(req.user, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const updateTopic = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Topic updated successfully', await qbService.updateTopic(req.user, req.validated.params.id, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const deleteTopic = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Topic deleted successfully', await qbService.deleteTopic(req.user, req.validated.params.id, ctx(req)));
  } catch (err) {
    return next(err);
  }
};

// Course Learning Outcomes
const listOutcomes = async (req, res, next) => {
  try {
    const { items, meta } = await qbService.listOutcomes(req.user, req.validated.query);
    return sendSuccess(res, 200, 'Course learning outcomes retrieved successfully', items, meta);
  } catch (err) {
    return next(err);
  }
};
const getOutcomeById = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Course learning outcome retrieved successfully', await qbService.getOutcomeById(req.user, req.validated.params.id));
  } catch (err) {
    return next(err);
  }
};
const createOutcome = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Course learning outcome created successfully', await qbService.createOutcome(req.user, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const updateOutcome = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Course learning outcome updated successfully', await qbService.updateOutcome(req.user, req.validated.params.id, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const deleteOutcome = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Course learning outcome deleted successfully', await qbService.deleteOutcome(req.user, req.validated.params.id, ctx(req)));
  } catch (err) {
    return next(err);
  }
};

// Questions & Versions
const listQuestions = async (req, res, next) => {
  try {
    const { items, meta } = await qbService.listQuestions(req.user, req.validated.query);
    return sendSuccess(res, 200, 'Questions retrieved successfully', items, meta);
  } catch (err) {
    return next(err);
  }
};
const getQuestionById = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Question retrieved successfully', await qbService.getQuestionById(req.user, req.validated.params.id));
  } catch (err) {
    return next(err);
  }
};
const createQuestion = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Question created successfully', await qbService.createQuestion(req.user, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const updateQuestion = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Question updated successfully', await qbService.updateQuestion(req.user, req.validated.params.id, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const listQuestionVersions = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Question versions retrieved successfully', await qbService.listQuestionVersions(req.user, req.validated.params.id));
  } catch (err) {
    return next(err);
  }
};
const createQuestionVersion = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Question version created successfully', await qbService.createQuestionVersion(req.user, req.validated.params.id, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const getQuestionVersionById = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Question version retrieved successfully', await qbService.getQuestionVersionById(req.user, req.validated.params.versionId));
  } catch (err) {
    return next(err);
  }
};
const updateQuestionVersion = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Question version updated successfully', await qbService.updateQuestionVersion(req.user, req.validated.params.versionId, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const updateQuestionVersionStatus = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Question version status updated successfully', await qbService.transitionQuestionVersionStatus(req.user, req.validated.params.versionId, req.validated.body.status, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const deleteQuestionVersion = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Question version deleted successfully', await qbService.deleteQuestionVersion(req.user, req.validated.params.versionId, ctx(req)));
  } catch (err) {
    return next(err);
  }
};

// Options & Mappings
const addQuestionOption = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Question option added successfully', await qbService.addQuestionOption(req.user, req.validated.params.versionId, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const updateQuestionOption = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Question option updated successfully', await qbService.updateQuestionOption(req.user, req.validated.params.versionId, req.validated.params.optionId, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const deleteQuestionOption = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Question option deleted successfully', await qbService.deleteQuestionOption(req.user, req.validated.params.versionId, req.validated.params.optionId));
  } catch (err) {
    return next(err);
  }
};
const addTopicMapping = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Topic mapped to question version successfully', await qbService.addTopicMapping(req.user, req.validated.params.versionId, req.validated.body.topicId, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const removeTopicMapping = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Topic mapping removed successfully', await qbService.removeTopicMapping(req.user, req.validated.params.versionId, req.validated.params.topicId));
  } catch (err) {
    return next(err);
  }
};
const addOutcomeMapping = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Outcome mapped to question version successfully', await qbService.addOutcomeMapping(req.user, req.validated.params.versionId, req.validated.body.outcomeId, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const removeOutcomeMapping = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Outcome mapping removed successfully', await qbService.removeOutcomeMapping(req.user, req.validated.params.versionId, req.validated.params.outcomeId));
  } catch (err) {
    return next(err);
  }
};

// Papers & Moderation
const listPapers = async (req, res, next) => {
  try {
    const { items, meta } = await qbService.listPapers(req.user, req.validated.query);
    return sendSuccess(res, 200, 'Papers retrieved successfully', items, meta);
  } catch (err) {
    return next(err);
  }
};
const getPaperById = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Paper retrieved successfully', await qbService.getPaperById(req.user, req.validated.params.id));
  } catch (err) {
    return next(err);
  }
};
const createPaper = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Paper created successfully', await qbService.createPaper(req.user, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const updatePaper = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Paper updated successfully', await qbService.updatePaper(req.user, req.validated.params.id, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const createPaperVersion = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Paper version created successfully', await qbService.createPaperVersion(req.user, req.validated.params.id, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const getPaperVersionById = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Paper version retrieved successfully', await qbService.getPaperVersionById(req.user, req.validated.params.versionId));
  } catch (err) {
    return next(err);
  }
};
const deletePaperVersion = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Paper version deleted successfully', await qbService.deletePaperVersion(req.user, req.validated.params.versionId, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const listPaperQuestions = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Paper questions retrieved successfully', await qbService.listPaperQuestions(req.user, req.validated.params.versionId));
  } catch (err) {
    return next(err);
  }
};
const listQuestionUsage = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Question usage retrieved successfully', await qbService.listQuestionUsage(req.user, req.validated.params.id));
  } catch (err) {
    return next(err);
  }
};
const listSimilarQuestions = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Similar questions retrieved successfully', await qbService.listSimilarQuestions(req.user, req.validated.params.versionId));
  } catch (err) {
    return next(err);
  }
};
const getPrintablePaper = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Printable paper retrieved successfully', await qbService.getPrintablePaper(req.user, req.validated.params.versionId, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const addRandomQuestions = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Random questions added successfully', await qbService.addRandomQuestions(req.user, req.validated.params.versionId, req.validated.body.rules, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const addPaperQuestion = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Question added to paper version successfully', await qbService.addPaperQuestion(req.user, req.validated.params.versionId, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const updatePaperQuestion = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Paper question updated successfully', await qbService.updatePaperQuestion(req.user, req.validated.params.versionId, req.validated.params.paperQuestionId, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const removePaperQuestion = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Paper question removed successfully', await qbService.removePaperQuestion(req.user, req.validated.params.versionId, req.validated.params.paperQuestionId, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const submitPaperVersion = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Paper version submitted for moderation', await qbService.submitPaperVersion(req.user, req.validated.params.versionId, req.validated.body.reason, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const startPaperModeration = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Paper moderation started', await qbService.startPaperModeration(req.user, req.validated.params.versionId, req.validated.body.reason, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const submitModerationReview = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Moderation review recorded successfully', await qbService.submitModerationReview(req.user, req.validated.params.versionId, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const releasePaperVersion = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Paper version released successfully', await qbService.releasePaperVersion(req.user, req.validated.params.versionId, req.validated.body.reason, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const listModerationReviews = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Moderation reviews retrieved successfully', await qbService.listModerationReviews(req.user, req.validated.params.versionId));
  } catch (err) {
    return next(err);
  }
};
const listPaperStatusHistory = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Paper status history retrieved successfully', await qbService.listPaperStatusHistory(req.user, req.validated.params.versionId));
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  listTopics,
  getTopicById,
  createTopic,
  updateTopic,
  deleteTopic,
  listOutcomes,
  getOutcomeById,
  createOutcome,
  updateOutcome,
  deleteOutcome,
  listQuestions,
  getQuestionById,
  createQuestion,
  updateQuestion,
  listQuestionVersions,
  createQuestionVersion,
  getQuestionVersionById,
  updateQuestionVersion,
  updateQuestionVersionStatus,
  deleteQuestionVersion,
  addQuestionOption,
  updateQuestionOption,
  deleteQuestionOption,
  addTopicMapping,
  removeTopicMapping,
  addOutcomeMapping,
  removeOutcomeMapping,
  listPapers,
  getPaperById,
  createPaper,
  updatePaper,
  createPaperVersion,
  getPaperVersionById,
  deletePaperVersion,
  listPaperQuestions,
  listQuestionUsage,
  listSimilarQuestions,
  getPrintablePaper,
  addRandomQuestions,
  addPaperQuestion,
  updatePaperQuestion,
  removePaperQuestion,
  submitPaperVersion,
  startPaperModeration,
  submitModerationReview,
  releasePaperVersion,
  listModerationReviews,
  listPaperStatusHistory,
};
