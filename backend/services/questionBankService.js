const pool = require('../config/db');
const AppError = require('../utils/AppError');
const { ROLES } = require('../config/constants');
const qbModel = require('../models/questionBankModel');
const auditLogModel = require('../models/auditLogModel');
const { getSimilarity } = require('../utils/textSimilarity');
const { notifyUsers, notifyRole } = require('./notificationEvents');

// At this share of common words, two questions usually ask the same thing.
const SIMILAR_FROM = 0.6;
const MAX_SIMILAR = 5;

const hasAnyRole = (user, roles) =>
  Boolean(user && Array.isArray(user.roles) && user.roles.some((r) => roles.includes(r)));

const isAdmin = (user) => hasAnyRole(user, [ROLES.ADMINISTRATOR]);
const isModerator = (user) => hasAnyRole(user, [ROLES.MODERATOR]);
const isCoordinator = (user) => hasAnyRole(user, [ROLES.EXAM_COORDINATOR]);
const isInstructor = (user) => hasAnyRole(user, [ROLES.INSTRUCTOR]);

const mapTriggerOrDbError = (err, { deleteContext = false } = {}) => {
  if (!err || !err.code) throw err;
  if (err.code === '55000') {
    throw new AppError(409, err.message, { code: 'WORKFLOW_STATE_ERROR' });
  }
  if (err.code === '23001') {
    throw new AppError(409, 'Resource cannot be deleted because it is referenced by other records', {
      code: 'RESOURCE_IN_USE',
    });
  }
  if (err.code === '23503') {
    if (deleteContext) {
      throw new AppError(409, 'Resource cannot be deleted because it is referenced by other records', {
        code: 'RESOURCE_IN_USE',
      });
    }
    throw new AppError(400, 'Referenced record does not exist or belongs to a different course', {
      code: 'REFERENCE_ERROR',
    });
  }
  if (err.code === '23514') {
    throw new AppError(400, err.message || 'Operation violates a data integrity constraint', {
      code: 'CONSTRAINT_VIOLATION',
    });
  }
  throw err;
};

const withTransaction = async (fn, options = {}) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    if (err instanceof AppError) throw err;
    mapTriggerOrDbError(err, options);
  } finally {
    client.release();
  }
};

const assertCourseExists = async (courseId, client = pool) => {
  const course = await qbModel.findCourseById(courseId, client);
  if (!course) {
    throw new AppError(404, 'Referenced course not found', { code: 'COURSE_NOT_FOUND' });
  }
  return course;
};

const assertCanAuthorCourse = async (user, courseId, client = pool) => {
  if (isAdmin(user)) return;
  if (isInstructor(user)) {
    const assigned = await qbModel.isInstructorAssignedToCourse(courseId, user.id, client);
    if (assigned) return;
  }
  throw new AppError(403, 'You are not assigned to author content for this course', {
    code: 'FORBIDDEN',
  });
};

const assertCanReadQuestionCourse = async (user, question, client = pool) => {
  if (isAdmin(user) || isModerator(user)) return;
  if (isInstructor(user)) {
    if (question.createdBy === user.id) return;
    const assigned = await qbModel.isInstructorAssignedToCourse(question.courseId, user.id, client);
    if (assigned) return;
  }
  throw new AppError(403, 'You do not have permission to access this question', {
    code: 'FORBIDDEN',
  });
};

const assertCanEditQuestion = async (user, question, client = pool) => {
  if (isAdmin(user)) return;
  if (isInstructor(user) && question.createdBy === user.id) return;
  if (isInstructor(user)) {
    const assigned = await qbModel.isInstructorAssignedToCourse(question.courseId, user.id, client);
    if (assigned) return;
  }
  throw new AppError(403, 'You do not have permission to modify this question', {
    code: 'FORBIDDEN',
  });
};

const assertCanReadPaper = async (user, paper, client = pool) => {
  if (isAdmin(user) || isModerator(user) || isCoordinator(user)) return;
  if (isInstructor(user)) {
    if (paper.createdBy === user.id) return;
    const assigned = await qbModel.isInstructorAssignedToCourse(paper.courseId, user.id, client);
    if (assigned) return;
  }
  throw new AppError(403, 'You do not have permission to access this paper', {
    code: 'FORBIDDEN',
  });
};

const assertCanReadPaperVersion = async (user, paperVersion, client = pool) => {
  if (isAdmin(user) || isModerator(user)) return;
  if (isCoordinator(user) && !isInstructor(user)) {
    if (!['approved', 'released'].includes(paperVersion.status)) {
      throw new AppError(
        403,
        'Exam coordinators may only view approved or released paper versions',
        { code: 'FORBIDDEN' }
      );
    }
    return;
  }
  if (isInstructor(user)) {
    if (paperVersion.createdBy === user.id) return;
    const assigned = await qbModel.isInstructorAssignedToCourse(paperVersion.courseId, user.id, client);
    if (assigned) return;
  }
  throw new AppError(403, 'You do not have permission to access this paper version', {
    code: 'FORBIDDEN',
  });
};

// ===========================================================================
// Topics
// ===========================================================================
const listTopics = (user, query) => {
  const scopeInstructorId =
    isAdmin(user) || isModerator(user) || isCoordinator(user) ? null : user.id;
  return qbModel.listTopics(query, scopeInstructorId);
};

const getTopicById = async (user, id) => {
  const topic = await qbModel.findTopicById(id);
  if (!topic) throw new AppError(404, 'Topic not found', { code: 'TOPIC_NOT_FOUND' });
  if (!isAdmin(user) && !isModerator(user) && !isCoordinator(user)) {
    await assertCanAuthorCourse(user, topic.courseId);
  }
  return topic;
};

const createTopic = (user, payload, context = {}) =>
  withTransaction(async (client) => {
    await assertCourseExists(payload.courseId, client);
    await assertCanAuthorCourse(user, payload.courseId, client);
    const topic = await qbModel.createTopic(payload, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'qb.topic_created',
        entityType: 'topic',
        entityId: topic.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { courseId: topic.courseId, name: topic.name },
      },
      client
    );
    return topic;
  });

const updateTopic = (user, id, updates, context = {}) =>
  withTransaction(async (client) => {
    const existing = await qbModel.findTopicById(id, client);
    if (!existing) throw new AppError(404, 'Topic not found', { code: 'TOPIC_NOT_FOUND' });
    await assertCanAuthorCourse(user, existing.courseId, client);
    const topic = await qbModel.updateTopic(id, updates, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'qb.topic_updated',
        entityType: 'topic',
        entityId: topic.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { name: topic.name },
      },
      client
    );
    return topic;
  });

const deleteTopic = (user, id, context = {}) =>
  withTransaction(
    async (client) => {
      const existing = await qbModel.findTopicById(id, client);
      if (!existing) throw new AppError(404, 'Topic not found', { code: 'TOPIC_NOT_FOUND' });
      await assertCanAuthorCourse(user, existing.courseId, client);
      await qbModel.deleteTopic(id, client);
      await auditLogModel.createAuditLog(
        {
          actorUserId: user.id,
          action: 'qb.topic_deleted',
          entityType: 'topic',
          entityId: id,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata: { courseId: existing.courseId },
        },
        client
      );
      return { deleted: true, id };
    },
    { deleteContext: true }
  );

// ===========================================================================
// Course Learning Outcomes
// ===========================================================================
const listOutcomes = (user, query) => {
  const scopeInstructorId =
    isAdmin(user) || isModerator(user) || isCoordinator(user) ? null : user.id;
  return qbModel.listOutcomes(query, scopeInstructorId);
};

const getOutcomeById = async (user, id) => {
  const outcome = await qbModel.findOutcomeById(id);
  if (!outcome) throw new AppError(404, 'Course learning outcome not found', { code: 'OUTCOME_NOT_FOUND' });
  if (!isAdmin(user) && !isModerator(user) && !isCoordinator(user)) {
    await assertCanAuthorCourse(user, outcome.courseId);
  }
  return outcome;
};

const createOutcome = (user, payload, context = {}) =>
  withTransaction(async (client) => {
    await assertCourseExists(payload.courseId, client);
    await assertCanAuthorCourse(user, payload.courseId, client);
    const outcome = await qbModel.createOutcome(payload, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'qb.outcome_created',
        entityType: 'course_learning_outcome',
        entityId: outcome.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { courseId: outcome.courseId, outcomeCode: outcome.outcomeCode },
      },
      client
    );
    return outcome;
  });

const updateOutcome = (user, id, updates, context = {}) =>
  withTransaction(async (client) => {
    const existing = await qbModel.findOutcomeById(id, client);
    if (!existing) throw new AppError(404, 'Course learning outcome not found', { code: 'OUTCOME_NOT_FOUND' });
    await assertCanAuthorCourse(user, existing.courseId, client);
    const outcome = await qbModel.updateOutcome(id, updates, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'qb.outcome_updated',
        entityType: 'course_learning_outcome',
        entityId: outcome.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { updatedFields: Object.keys(updates) },
      },
      client
    );
    return outcome;
  });

const deleteOutcome = (user, id, context = {}) =>
  withTransaction(
    async (client) => {
      const existing = await qbModel.findOutcomeById(id, client);
      if (!existing) throw new AppError(404, 'Course learning outcome not found', { code: 'OUTCOME_NOT_FOUND' });
      await assertCanAuthorCourse(user, existing.courseId, client);
      await qbModel.deleteOutcome(id, client);
      await auditLogModel.createAuditLog(
        {
          actorUserId: user.id,
          action: 'qb.outcome_deleted',
          entityType: 'course_learning_outcome',
          entityId: id,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata: { courseId: existing.courseId },
        },
        client
      );
      return { deleted: true, id };
    },
    { deleteContext: true }
  );

// ===========================================================================
// Questions, Versions, Options & Mappings
// ===========================================================================
const attachVersionChildren = async (versionId, courseId, { options = [], topicIds = [], outcomeIds = [] }, client) => {
  for (const opt of options) {
    await qbModel.createOption(versionId, opt, client);
  }
  for (const topicId of topicIds) {
    await qbModel.addQuestionVersionTopic(versionId, courseId, topicId, client);
  }
  for (const outcomeId of outcomeIds) {
    await qbModel.addQuestionVersionOutcome(versionId, courseId, outcomeId, client);
  }
};

const listQuestions = (user, query) => {
  const scopeInstructorId = isAdmin(user) || isModerator(user) ? null : user.id;
  return qbModel.listQuestions(query, scopeInstructorId);
};

const getQuestionById = async (user, id) => {
  const question = await qbModel.findQuestionById(id);
  if (!question) throw new AppError(404, 'Question not found', { code: 'QUESTION_NOT_FOUND' });
  await assertCanReadQuestionCourse(user, question);
  const versions = await qbModel.listQuestionVersions(id);
  return { ...question, versions };
};

const createQuestion = (user, payload, context = {}) =>
  withTransaction(async (client) => {
    await assertCourseExists(payload.courseId, client);
    await assertCanAuthorCourse(user, payload.courseId, client);

    const question = await qbModel.createQuestion(
      { courseId: payload.courseId, createdBy: user.id },
      client
    );
    const versionId = await qbModel.createQuestionVersion(
      {
        questionId: question.id,
        courseId: payload.courseId,
        versionNumber: 1,
        questionType: payload.questionType,
        difficulty: payload.difficulty,
        prompt: payload.prompt,
        answerKey: payload.answerKey,
        markingGuidance: payload.markingGuidance,
        defaultMarks: payload.defaultMarks,
        createdBy: user.id,
      },
      client
    );

    await attachVersionChildren(versionId, payload.courseId, payload, client);

    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'qb.question_created',
        entityType: 'question',
        entityId: question.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { courseId: question.courseId, initialVersionId: versionId },
      },
      client
    );

    const version = await qbModel.findQuestionVersionById(versionId, client);
    return { ...question, versions: [version] };
  });

const updateQuestion = (user, id, { status }, context = {}) =>
  withTransaction(async (client) => {
    const existing = await qbModel.findQuestionById(id, client);
    if (!existing) throw new AppError(404, 'Question not found', { code: 'QUESTION_NOT_FOUND' });
    await assertCanEditQuestion(user, existing, client);
    const updated = await qbModel.updateQuestionStatus(id, status, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'qb.question_status_updated',
        entityType: 'question',
        entityId: id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { previousStatus: existing.status, newStatus: status },
      },
      client
    );
    return updated;
  });

const assertUsableOptions = (version) => {
  if (version.questionType !== 'mcq') return;
  if (version.options.length < 2 || !version.options.some((option) => option.isCorrect)) {
    throw new AppError(
      409,
      'A multiple choice question needs at least two options and a correct answer',
      { code: 'INCOMPLETE_OPTIONS' }
    );
  }
};

/** The papers that use any version of a question. */
const listQuestionUsage = async (user, questionId) => {
  const question = await qbModel.findQuestionById(questionId);
  if (!question) throw new AppError(404, 'Question not found', { code: 'QUESTION_NOT_FOUND' });
  await assertCanReadQuestionCourse(user, question);
  return qbModel.listQuestionUsage(questionId);
};

/** Other questions of the same course whose latest version has a similar text. */
const listSimilarQuestions = async (user, versionId) => {
  const version = await getQuestionVersionById(user, versionId);
  const others = await qbModel.listLatestPrompts(version.courseId, version.questionId);
  return others
    .map((other) => ({
      ...other,
      similarityPercent: Math.round(getSimilarity(version.prompt, other.prompt) * 100),
    }))
    .filter(({ similarityPercent }) => similarityPercent >= SIMILAR_FROM * 100)
    .sort((a, b) => b.similarityPercent - a.similarityPercent)
    .slice(0, MAX_SIMILAR);
};

const listQuestionVersions = async (user, questionId) => {
  const question = await qbModel.findQuestionById(questionId);
  if (!question) throw new AppError(404, 'Question not found', { code: 'QUESTION_NOT_FOUND' });
  await assertCanReadQuestionCourse(user, question);
  return qbModel.listQuestionVersions(questionId);
};

const createQuestionVersion = (user, questionId, payload, context = {}) =>
  withTransaction(async (client) => {
    const question = await qbModel.findQuestionById(questionId, client);
    if (!question) throw new AppError(404, 'Question not found', { code: 'QUESTION_NOT_FOUND' });
    await assertCanEditQuestion(user, question, client);

    const versionNumber = await qbModel.getNextQuestionVersionNumber(questionId, client);
    const versionId = await qbModel.createQuestionVersion(
      {
        questionId,
        courseId: question.courseId,
        versionNumber,
        questionType: payload.questionType,
        difficulty: payload.difficulty,
        prompt: payload.prompt,
        answerKey: payload.answerKey,
        markingGuidance: payload.markingGuidance,
        defaultMarks: payload.defaultMarks,
        createdBy: user.id,
      },
      client
    );

    await attachVersionChildren(versionId, question.courseId, payload, client);

    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'qb.question_version_created',
        entityType: 'question_version',
        entityId: versionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { questionId, versionNumber },
      },
      client
    );

    return qbModel.findQuestionVersionById(versionId, client);
  });

const getQuestionVersionById = async (user, versionId) => {
  const version = await qbModel.findQuestionVersionById(versionId);
  if (!version) throw new AppError(404, 'Question version not found', { code: 'QUESTION_VERSION_NOT_FOUND' });
  const question = await qbModel.findQuestionById(version.questionId);
  await assertCanReadQuestionCourse(user, question);
  return version;
};

const updateQuestionVersion = (user, versionId, updates, context = {}) =>
  withTransaction(async (client) => {
    const version = await qbModel.findQuestionVersionById(versionId, client);
    if (!version) throw new AppError(404, 'Question version not found', { code: 'QUESTION_VERSION_NOT_FOUND' });
    const question = await qbModel.findQuestionById(version.questionId, client);
    await assertCanEditQuestion(user, question, client);

    await qbModel.updateQuestionVersion(versionId, updates, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'qb.question_version_updated',
        entityType: 'question_version',
        entityId: versionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { updatedFields: Object.keys(updates) },
      },
      client
    );
    return qbModel.findQuestionVersionById(versionId, client);
  });

const QUESTION_TRANSITIONS = Object.freeze({
  draft: {
    submitted: [ROLES.INSTRUCTOR, ROLES.ADMINISTRATOR],
    archived: [ROLES.INSTRUCTOR, ROLES.ADMINISTRATOR],
  },
  revision_required: {
    submitted: [ROLES.INSTRUCTOR, ROLES.ADMINISTRATOR],
    archived: [ROLES.INSTRUCTOR, ROLES.ADMINISTRATOR],
  },
  submitted: {
    approved: [ROLES.MODERATOR, ROLES.ADMINISTRATOR],
    revision_required: [ROLES.MODERATOR, ROLES.ADMINISTRATOR],
    rejected: [ROLES.MODERATOR, ROLES.ADMINISTRATOR],
  },
  approved: {
    archived: [ROLES.MODERATOR, ROLES.INSTRUCTOR, ROLES.ADMINISTRATOR],
  },
  rejected: {
    archived: [ROLES.INSTRUCTOR, ROLES.ADMINISTRATOR],
  },
  archived: {},
});

const transitionQuestionVersionStatus = (user, versionId, targetStatus, context = {}) =>
  withTransaction(async (client) => {
    const version = await qbModel.findQuestionVersionById(versionId, client);
    if (!version) throw new AppError(404, 'Question version not found', { code: 'QUESTION_VERSION_NOT_FOUND' });
    const question = await qbModel.findQuestionById(version.questionId, client);

    if (version.status === targetStatus) {
      throw new AppError(400, `Question version is already in "${targetStatus}" status`, {
        code: 'INVALID_STATUS_TRANSITION',
      });
    }

    const allowedRoles =
      QUESTION_TRANSITIONS[version.status] && QUESTION_TRANSITIONS[version.status][targetStatus];
    if (!allowedRoles) {
      throw new AppError(
        409,
        `Invalid question version transition from "${version.status}" to "${targetStatus}"`,
        { code: 'INVALID_STATUS_TRANSITION' }
      );
    }

    if (!hasAnyRole(user, allowedRoles)) {
      throw new AppError(
        403,
        `You do not have permission to transition a question version to "${targetStatus}"`,
        { code: 'FORBIDDEN' }
      );
    }

    if (targetStatus === 'approved' && version.createdBy === user.id) {
      throw new AppError(403, 'You cannot approve your own question', { code: 'SELF_REVIEW' });
    }

    if (!isAdmin(user) && !isModerator(user)) {
      await assertCanEditQuestion(user, question, client);
    }

    if (targetStatus === 'submitted' || targetStatus === 'approved') assertUsableOptions(version);

    await qbModel.updateQuestionVersion(versionId, { status: targetStatus }, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'qb.question_version_status_changed',
        entityType: 'question_version',
        entityId: versionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { previousStatus: version.status, newStatus: targetStatus },
      },
      client
    );
    if (['approved', 'revision_required', 'rejected'].includes(targetStatus)) {
      await notifyUsers(
        {
          actorUserId: user.id,
          recipientUserIds: [version.createdBy],
          notificationType: 'moderation',
          title: `Question ${targetStatus === 'revision_required' ? 'returned for revision' : targetStatus}`,
          message: `A moderator has reviewed version ${version.versionNumber} of your ${question.courseCode} question.`,
          referenceType: 'question',
          referenceId: version.questionId,
        },
        client
      );
    }
    return qbModel.findQuestionVersionById(versionId, client);
  });

const deleteQuestionVersion = (user, versionId, context = {}) =>
  withTransaction(
    async (client) => {
      const version = await qbModel.findQuestionVersionById(versionId, client);
      if (!version) throw new AppError(404, 'Question version not found', { code: 'QUESTION_VERSION_NOT_FOUND' });
      const question = await qbModel.findQuestionById(version.questionId, client);
      await assertCanEditQuestion(user, question, client);

      await qbModel.deleteQuestionVersion(versionId, client);
      await auditLogModel.createAuditLog(
        {
          actorUserId: user.id,
          action: 'qb.question_version_deleted',
          entityType: 'question_version',
          entityId: versionId,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata: { questionId: version.questionId },
        },
        client
      );
      return { deleted: true, id: versionId };
    },
    { deleteContext: true }
  );

// Options
const addQuestionOption = (user, versionId, payload, context = {}) =>
  withTransaction(async (client) => {
    const version = await qbModel.findQuestionVersionById(versionId, client);
    if (!version) throw new AppError(404, 'Question version not found', { code: 'QUESTION_VERSION_NOT_FOUND' });
    const question = await qbModel.findQuestionById(version.questionId, client);
    await assertCanEditQuestion(user, question, client);
    const option = await qbModel.createOption(versionId, payload, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'qb.question_option_added',
        entityType: 'question_version',
        entityId: versionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { optionId: option.id, optionLabel: option.optionLabel },
      },
      client
    );
    return option;
  });

const updateQuestionOption = (user, versionId, optionId, updates, context = {}) =>
  withTransaction(async (client) => {
    const version = await qbModel.findQuestionVersionById(versionId, client);
    if (!version) throw new AppError(404, 'Question version not found', { code: 'QUESTION_VERSION_NOT_FOUND' });
    const question = await qbModel.findQuestionById(version.questionId, client);
    await assertCanEditQuestion(user, question, client);
    const option = await qbModel.updateOption(optionId, versionId, updates, client);
    if (!option) throw new AppError(404, 'Question option not found', { code: 'OPTION_NOT_FOUND' });
    return option;
  });

const deleteQuestionOption = (user, versionId, optionId) =>
  withTransaction(
    async (client) => {
      const version = await qbModel.findQuestionVersionById(versionId, client);
      if (!version) throw new AppError(404, 'Question version not found', { code: 'QUESTION_VERSION_NOT_FOUND' });
      const question = await qbModel.findQuestionById(version.questionId, client);
      await assertCanEditQuestion(user, question, client);
      const removed = await qbModel.deleteOption(optionId, versionId, client);
      if (!removed) throw new AppError(404, 'Question option not found', { code: 'OPTION_NOT_FOUND' });
      return { deleted: true, id: optionId };
    },
    { deleteContext: true }
  );

// Topic & Outcome Mappings
const addTopicMapping = (user, versionId, topicId, context = {}) =>
  withTransaction(async (client) => {
    const version = await qbModel.findQuestionVersionById(versionId, client);
    if (!version) throw new AppError(404, 'Question version not found', { code: 'QUESTION_VERSION_NOT_FOUND' });
    const question = await qbModel.findQuestionById(version.questionId, client);
    await assertCanEditQuestion(user, question, client);
    await qbModel.addQuestionVersionTopic(versionId, version.courseId, topicId, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'qb.question_topic_mapped',
        entityType: 'question_version',
        entityId: versionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { topicId },
      },
      client
    );
    return qbModel.findQuestionVersionById(versionId, client);
  });

const removeTopicMapping = (user, versionId, topicId) =>
  withTransaction(
    async (client) => {
      const version = await qbModel.findQuestionVersionById(versionId, client);
      if (!version) throw new AppError(404, 'Question version not found', { code: 'QUESTION_VERSION_NOT_FOUND' });
      const question = await qbModel.findQuestionById(version.questionId, client);
      await assertCanEditQuestion(user, question, client);
      const removed = await qbModel.removeQuestionVersionTopic(versionId, topicId, client);
      if (!removed) throw new AppError(404, 'Topic mapping not found', { code: 'MAPPING_NOT_FOUND' });
      return { removed: true, questionVersionId: versionId, topicId };
    },
    { deleteContext: true }
  );

const addOutcomeMapping = (user, versionId, outcomeId, context = {}) =>
  withTransaction(async (client) => {
    const version = await qbModel.findQuestionVersionById(versionId, client);
    if (!version) throw new AppError(404, 'Question version not found', { code: 'QUESTION_VERSION_NOT_FOUND' });
    const question = await qbModel.findQuestionById(version.questionId, client);
    await assertCanEditQuestion(user, question, client);
    await qbModel.addQuestionVersionOutcome(versionId, version.courseId, outcomeId, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'qb.question_outcome_mapped',
        entityType: 'question_version',
        entityId: versionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { outcomeId },
      },
      client
    );
    return qbModel.findQuestionVersionById(versionId, client);
  });

const removeOutcomeMapping = (user, versionId, outcomeId) =>
  withTransaction(
    async (client) => {
      const version = await qbModel.findQuestionVersionById(versionId, client);
      if (!version) throw new AppError(404, 'Question version not found', { code: 'QUESTION_VERSION_NOT_FOUND' });
      const question = await qbModel.findQuestionById(version.questionId, client);
      await assertCanEditQuestion(user, question, client);
      const removed = await qbModel.removeQuestionVersionOutcome(versionId, outcomeId, client);
      if (!removed) throw new AppError(404, 'Outcome mapping not found', { code: 'MAPPING_NOT_FOUND' });
      return { removed: true, questionVersionId: versionId, outcomeId };
    },
    { deleteContext: true }
  );

// ===========================================================================
// Papers, Paper Versions, Questions, Moderation & Status History
// ===========================================================================
const listPapers = (user, query) => {
  const onlyApprovedOrReleased = isCoordinator(user) && !isAdmin(user) && !isModerator(user) && !isInstructor(user);
  const scopeInstructorId =
    isAdmin(user) || isModerator(user) || isCoordinator(user) ? null : user.id;
  return qbModel.listPapers(query, { scopeInstructorId, onlyApprovedOrReleased });
};

const getPaperById = async (user, id) => {
  const paper = await qbModel.findPaperById(id);
  if (!paper) throw new AppError(404, 'Paper not found', { code: 'PAPER_NOT_FOUND' });
  await assertCanReadPaper(user, paper);
  const onlyApprovedOrReleased =
    isCoordinator(user) && !isAdmin(user) && !isModerator(user) && !isInstructor(user);
  const versions = await qbModel.listPaperVersions(id, { onlyApprovedOrReleased });
  return { ...paper, versions };
};

const createPaper = (user, payload, context = {}) =>
  withTransaction(async (client) => {
    await assertCourseExists(payload.courseId, client);
    await assertCanAuthorCourse(user, payload.courseId, client);

    const paper = await qbModel.createPaper(
      { courseId: payload.courseId, title: payload.title, createdBy: user.id },
      client
    );

    const versions = [];
    if (payload.createInitialVersion) {
      const versionId = await qbModel.createPaperVersion(
        { paperId: paper.id, courseId: paper.courseId, versionNumber: 1, createdBy: user.id },
        client
      );
      await qbModel.createPaperStatusHistory(
        {
          paperVersionId: versionId,
          previousStatus: null,
          newStatus: 'draft',
          changedBy: user.id,
          reason: 'Initial paper version created',
        },
        client
      );
      versions.push(await qbModel.findPaperVersionById(versionId, client));
    }

    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'paper.created',
        entityType: 'paper',
        entityId: paper.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { courseId: paper.courseId, title: paper.title },
      },
      client
    );

    return { ...paper, versions };
  });

const updatePaper = (user, id, { title }, context = {}) =>
  withTransaction(async (client) => {
    const existing = await qbModel.findPaperById(id, client);
    if (!existing) throw new AppError(404, 'Paper not found', { code: 'PAPER_NOT_FOUND' });
    await assertCanAuthorCourse(user, existing.courseId, client);
    const updated = await qbModel.updatePaperTitle(id, title, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'paper.updated',
        entityType: 'paper',
        entityId: id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { title },
      },
      client
    );
    return updated;
  });

const createPaperVersion = (user, paperId, context = {}) =>
  withTransaction(async (client) => {
    const paper = await qbModel.findPaperById(paperId, client);
    if (!paper) throw new AppError(404, 'Paper not found', { code: 'PAPER_NOT_FOUND' });
    await assertCanAuthorCourse(user, paper.courseId, client);

    const versionNumber = await qbModel.getNextPaperVersionNumber(paperId, client);
    const versionId = await qbModel.createPaperVersion(
      { paperId, courseId: paper.courseId, versionNumber, createdBy: user.id },
      client
    );
    await qbModel.createPaperStatusHistory(
      {
        paperVersionId: versionId,
        previousStatus: null,
        newStatus: 'draft',
        changedBy: user.id,
        reason: `Version ${versionNumber} created`,
      },
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'paper.version_created',
        entityType: 'paper_version',
        entityId: versionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { paperId, versionNumber },
      },
      client
    );
    return qbModel.findPaperVersionById(versionId, client);
  });

const getPaperVersionById = async (user, versionId) => {
  const version = await qbModel.findPaperVersionById(versionId);
  if (!version) throw new AppError(404, 'Paper version not found', { code: 'PAPER_VERSION_NOT_FOUND' });
  await assertCanReadPaperVersion(user, version);
  const questions = await qbModel.listPaperQuestions(versionId);
  return { ...version, questions };
};

const deletePaperVersion = (user, versionId, context = {}) =>
  withTransaction(
    async (client) => {
      const version = await qbModel.findPaperVersionById(versionId, client);
      if (!version) throw new AppError(404, 'Paper version not found', { code: 'PAPER_VERSION_NOT_FOUND' });
      await assertCanAuthorCourse(user, version.courseId, client);
      await qbModel.deletePaperVersion(versionId, client);
      await auditLogModel.createAuditLog(
        {
          actorUserId: user.id,
          action: 'paper.version_deleted',
          entityType: 'paper_version',
          entityId: versionId,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata: { paperId: version.paperId },
        },
        client
      );
      return { deleted: true, id: versionId };
    },
    { deleteContext: true }
  );

// Paper Questions
/**
 * A paper version with everything needed to print it. Only those who may open
 * the questions themselves get the answers.
 */
const getPrintablePaper = async (user, versionId, context = {}) => {
  const version = await qbModel.findPaperVersionById(versionId);
  if (!version) throw new AppError(404, 'Paper version not found', { code: 'PAPER_VERSION_NOT_FOUND' });
  await assertCanReadPaperVersion(user, version);

  const includesAnswers = isAdmin(user) || isModerator(user) || isInstructor(user);
  const questions = await qbModel.listPrintableQuestions(versionId);
  await auditLogModel.createAuditLog({
    actorUserId: user.id,
    action: 'paper.version_opened_for_print',
    entityType: 'paper_version',
    entityId: versionId,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    metadata: { versionNumber: version.versionNumber, includesAnswers },
  });
  return {
    ...version,
    includesAnswers,
    questions: includesAnswers
      ? questions
      : questions.map(({ answerKey, markingGuidance, options, ...question }) => ({
          ...question,
          options: options.map(({ isCorrect, ...option }) => option),
        })),
  };
};

/**
 * Adds random approved questions, one group per rule. Each question is used
 * once, and if any rule cannot be met nothing is added.
 */
const addRandomQuestions = (user, versionId, rules, context = {}) =>
  withTransaction(async (client) => {
    const version = await qbModel.findPaperVersionById(versionId, client);
    if (!version) throw new AppError(404, 'Paper version not found', { code: 'PAPER_VERSION_NOT_FOUND' });
    await assertCanAuthorCourse(user, version.courseId, client);

    const existing = await qbModel.listPaperQuestions(versionId, client);
    const usedQuestionIds = existing.map((question) => question.questionId);
    let displayOrder = Math.max(0, ...existing.map((question) => question.displayOrder));

    for (const [index, rule] of rules.entries()) {
      const picked = await qbModel.pickRandomApprovedVersions(
        { ...rule, courseId: version.courseId, usedQuestionIds },
        client
      );
      if (picked.length < rule.count) {
        throw new AppError(
          409,
          `Rule ${index + 1} asks for ${rule.count} questions, but only ${picked.length} unused approved questions match it. Nothing was added`,
          { code: 'NOT_ENOUGH_QUESTIONS' }
        );
      }
      for (const question of picked) {
        displayOrder += 1;
        usedQuestionIds.push(question.questionId);
        await qbModel.addPaperQuestion(
          {
            paperVersionId: versionId,
            courseId: version.courseId,
            questionVersionId: question.id,
            displayOrder,
            maxMarks: rule.maxMarks ?? question.defaultMarks,
          },
          client
        );
      }
    }

    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'paper.random_questions_added',
        entityType: 'paper_version',
        entityId: versionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { rules, added: usedQuestionIds.length - existing.length },
      },
      client
    );
    return qbModel.listPaperQuestions(versionId, client);
  });

const listPaperQuestions = async (user, versionId) => {
  const version = await qbModel.findPaperVersionById(versionId);
  if (!version) throw new AppError(404, 'Paper version not found', { code: 'PAPER_VERSION_NOT_FOUND' });
  await assertCanReadPaperVersion(user, version);
  return qbModel.listPaperQuestions(versionId);
};

const addPaperQuestion = (user, versionId, payload, context = {}) =>
  withTransaction(async (client) => {
    const version = await qbModel.findPaperVersionById(versionId, client);
    if (!version) throw new AppError(404, 'Paper version not found', { code: 'PAPER_VERSION_NOT_FOUND' });
    await assertCanAuthorCourse(user, version.courseId, client);

    const added = await qbModel.addPaperQuestion(
      {
        paperVersionId: versionId,
        courseId: version.courseId,
        questionVersionId: payload.questionVersionId,
        displayOrder: payload.displayOrder,
        maxMarks: payload.maxMarks,
      },
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'paper.question_added',
        entityType: 'paper_version',
        entityId: versionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {
          paperQuestionId: added.id,
          questionVersionId: added.questionVersionId,
          maxMarks: added.maxMarks,
        },
      },
      client
    );
    return added;
  });

const updatePaperQuestion = (user, versionId, paperQuestionId, updates, context = {}) =>
  withTransaction(async (client) => {
    const version = await qbModel.findPaperVersionById(versionId, client);
    if (!version) throw new AppError(404, 'Paper version not found', { code: 'PAPER_VERSION_NOT_FOUND' });
    await assertCanAuthorCourse(user, version.courseId, client);
    const updated = await qbModel.updatePaperQuestion(paperQuestionId, versionId, updates, client);
    if (!updated) throw new AppError(404, 'Paper question not found', { code: 'PAPER_QUESTION_NOT_FOUND' });
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'paper.question_updated',
        entityType: 'paper_version',
        entityId: versionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { paperQuestionId, updatedFields: Object.keys(updates) },
      },
      client
    );
    return updated;
  });

const removePaperQuestion = (user, versionId, paperQuestionId, context = {}) =>
  withTransaction(
    async (client) => {
      const version = await qbModel.findPaperVersionById(versionId, client);
      if (!version) throw new AppError(404, 'Paper version not found', { code: 'PAPER_VERSION_NOT_FOUND' });
      await assertCanAuthorCourse(user, version.courseId, client);
      const removed = await qbModel.removePaperQuestion(paperQuestionId, versionId, client);
      if (!removed) throw new AppError(404, 'Paper question not found', { code: 'PAPER_QUESTION_NOT_FOUND' });
      await auditLogModel.createAuditLog(
        {
          actorUserId: user.id,
          action: 'paper.question_removed',
          entityType: 'paper_version',
          entityId: versionId,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata: { paperQuestionId },
        },
        client
      );
      return { removed: true, id: paperQuestionId };
    },
    { deleteContext: true }
  );

// Paper workflow actions
const submitPaperVersion = (user, versionId, reason = null, context = {}) =>
  withTransaction(async (client) => {
    const version = await qbModel.findPaperVersionById(versionId, client);
    if (!version) throw new AppError(404, 'Paper version not found', { code: 'PAPER_VERSION_NOT_FOUND' });
    await assertCanAuthorCourse(user, version.courseId, client);

    if (!['draft', 'revision_required'].includes(version.status)) {
      throw new AppError(
        409,
        `Only draft or revision_required paper versions can be submitted (current: "${version.status}")`,
        { code: 'INVALID_STATUS_TRANSITION' }
      );
    }
    if (version.questionCount < 1) {
      throw new AppError(400, 'Paper version must contain at least one question before submission', {
        code: 'EMPTY_PAPER_VERSION',
      });
    }

    await qbModel.updatePaperVersionStatus(versionId, 'submitted', client);
    await qbModel.createPaperStatusHistory(
      {
        paperVersionId: versionId,
        previousStatus: version.status,
        newStatus: 'submitted',
        changedBy: user.id,
        reason: reason || 'Submitted for moderation',
      },
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'paper.version_submitted',
        entityType: 'paper_version',
        entityId: versionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { previousStatus: version.status, newStatus: 'submitted' },
      },
      client
    );
    await notifyRole(
      {
        actorUserId: user.id,
        roleKey: ROLES.MODERATOR,
        notificationType: 'moderation',
        title: 'Paper submitted for moderation',
        message: `${version.paperTitle}, version ${version.versionNumber}, is waiting for a moderator.`,
        referenceType: 'paper',
        referenceId: version.paperId,
      },
      client
    );
    return qbModel.findPaperVersionById(versionId, client);
  });

const startPaperModeration = (user, versionId, reason = null, context = {}) =>
  withTransaction(async (client) => {
    const version = await qbModel.findPaperVersionById(versionId, client);
    if (!version) throw new AppError(404, 'Paper version not found', { code: 'PAPER_VERSION_NOT_FOUND' });
    if (version.status !== 'submitted') {
      throw new AppError(
        409,
        `Only submitted paper versions can enter moderation (current: "${version.status}")`,
        { code: 'INVALID_STATUS_TRANSITION' }
      );
    }
    await qbModel.updatePaperVersionStatus(versionId, 'under_moderation', client);
    await qbModel.createPaperStatusHistory(
      {
        paperVersionId: versionId,
        previousStatus: version.status,
        newStatus: 'under_moderation',
        changedBy: user.id,
        reason: reason || 'Moderation started',
      },
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'paper.moderation_started',
        entityType: 'paper_version',
        entityId: versionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { previousStatus: version.status, newStatus: 'under_moderation' },
      },
      client
    );
    return qbModel.findPaperVersionById(versionId, client);
  });

const submitModerationReview = (user, versionId, { decision, comments }, context = {}) =>
  withTransaction(async (client) => {
    const version = await qbModel.findPaperVersionById(versionId, client);
    if (!version) throw new AppError(404, 'Paper version not found', { code: 'PAPER_VERSION_NOT_FOUND' });
    if (version.createdBy === user.id) {
      throw new AppError(403, 'You cannot review your own paper', { code: 'SELF_REVIEW' });
    }
    if (version.status !== 'under_moderation') {
      throw new AppError(
        409,
        `Paper version must be under_moderation to record a review decision (current: "${version.status}")`,
        { code: 'INVALID_STATUS_TRANSITION' }
      );
    }

    const review = await qbModel.createModerationReview(
      {
        paperVersionId: versionId,
        moderatorUserId: user.id,
        decision,
        comments,
      },
      client
    );

    await qbModel.updatePaperVersionStatus(versionId, decision, client);
    await qbModel.createPaperStatusHistory(
      {
        paperVersionId: versionId,
        previousStatus: version.status,
        newStatus: decision,
        changedBy: user.id,
        reason: comments || `Moderation decision: ${decision}`,
      },
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'paper.moderation_reviewed',
        entityType: 'paper_version',
        entityId: versionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { reviewId: review.id, decision },
      },
      client
    );

    await notifyUsers(
      {
        actorUserId: user.id,
        recipientUserIds: [version.createdBy],
        notificationType: 'moderation',
        title: `Paper ${decision === 'revision_required' ? 'returned for revision' : decision}`,
        message: `A moderator has reviewed ${version.paperTitle}, version ${version.versionNumber}.`,
        referenceType: 'paper',
        referenceId: version.paperId,
      },
      client
    );
    const updated = await qbModel.findPaperVersionById(versionId, client);
    return { paperVersion: updated, review };
  });

const releasePaperVersion = (user, versionId, reason = null, context = {}) =>
  withTransaction(async (client) => {
    const version = await qbModel.findPaperVersionById(versionId, client);
    if (!version) throw new AppError(404, 'Paper version not found', { code: 'PAPER_VERSION_NOT_FOUND' });
    if (version.status !== 'approved') {
      throw new AppError(
        409,
        `Only approved paper versions can be released (current: "${version.status}")`,
        { code: 'INVALID_STATUS_TRANSITION' }
      );
    }

    await qbModel.updatePaperVersionStatus(versionId, 'released', client);
    await qbModel.createPaperStatusHistory(
      {
        paperVersionId: versionId,
        previousStatus: version.status,
        newStatus: 'released',
        changedBy: user.id,
        reason: reason || 'Paper released for examination scheduling',
      },
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'paper.version_released',
        entityType: 'paper_version',
        entityId: versionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { previousStatus: version.status, newStatus: 'released' },
      },
      client
    );
    return qbModel.findPaperVersionById(versionId, client);
  });

const listModerationReviews = async (user, versionId) => {
  const version = await qbModel.findPaperVersionById(versionId);
  if (!version) throw new AppError(404, 'Paper version not found', { code: 'PAPER_VERSION_NOT_FOUND' });
  await assertCanReadPaperVersion(user, version);
  return qbModel.listModerationReviews(versionId);
};

const listPaperStatusHistory = async (user, versionId) => {
  const version = await qbModel.findPaperVersionById(versionId);
  if (!version) throw new AppError(404, 'Paper version not found', { code: 'PAPER_VERSION_NOT_FOUND' });
  await assertCanReadPaperVersion(user, version);
  return qbModel.listPaperStatusHistory(versionId);
};

module.exports = {
  QUESTION_TRANSITIONS,
  // Topics & outcomes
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
  // Questions & versions
  listQuestions,
  getQuestionById,
  createQuestion,
  updateQuestion,
  listQuestionVersions,
  listQuestionUsage,
  listSimilarQuestions,
  createQuestionVersion,
  getQuestionVersionById,
  updateQuestionVersion,
  transitionQuestionVersionStatus,
  deleteQuestionVersion,
  addQuestionOption,
  updateQuestionOption,
  deleteQuestionOption,
  addTopicMapping,
  removeTopicMapping,
  addOutcomeMapping,
  removeOutcomeMapping,
  // Papers
  listPapers,
  getPaperById,
  createPaper,
  updatePaper,
  createPaperVersion,
  getPaperVersionById,
  deletePaperVersion,
  listPaperQuestions,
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
