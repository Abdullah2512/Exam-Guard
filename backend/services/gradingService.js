const pool = require('../config/db');
const AppError = require('../utils/AppError');
const { ROLES } = require('../config/constants');
const { GRADING_POLICY, round2, calculateGrade } = require('../utils/gradingValidators');
const gradingModel = require('../models/gradingModel');
const auditLogModel = require('../models/auditLogModel');
const { notifyUsers } = require('./notificationEvents');

const hasAnyRole = (user, roles) =>
  Boolean(user && Array.isArray(user.roles) && user.roles.some((r) => roles.includes(r)));

const isAdmin = (user) => hasAnyRole(user, [ROLES.ADMINISTRATOR]);
const isModerator = (user) => hasAnyRole(user, [ROLES.MODERATOR]);
const isCoordinator = (user) => hasAnyRole(user, [ROLES.EXAM_COORDINATOR]);
const isInstructor = (user) => hasAnyRole(user, [ROLES.INSTRUCTOR]);
const isStudent = (user) => hasAnyRole(user, [ROLES.STUDENT]);

/** Staff who are also students must not decide on their own marks. */
const assertNotOwnResult = (user, studentUserId) => {
  if (studentUserId === user.id) {
    throw new AppError(403, 'You cannot decide on your own result', { code: 'SELF_REVIEW' });
  }
};

const assertNotMarker = async (user, resultId, client) => {
  const result = await gradingModel.lockResultById(resultId, client);
  if (await gradingModel.isResultMarker(result, user.id, client)) {
    throw new AppError(403, 'You cannot recheck a result that you marked or submitted', {
      code: 'SELF_REVIEW',
    });
  }
};

/** Published totals are fixed, so grace marks approved earlier must be applied first. */
const assertNoUnappliedGrace = async (resultIds, client) => {
  const count = await gradingModel.countUnappliedGrace(resultIds, client);
  if (count > 0) {
    throw new AppError(
      409,
      `${count} approved grace mark ${count === 1 ? 'request has' : 'requests have'} not been applied yet. A moderator has to apply or an administrator withdraw ${count === 1 ? 'it' : 'them'} before publishing`,
      { code: 'GRACE_NOT_APPLIED' }
    );
  }
};

const notifyPublished = (user, result, client) =>
  notifyUsers(
    {
      actorUserId: user.id,
      recipientUserIds: [result.studentUserId],
      notificationType: 'result_publication',
      title: 'Result published',
      message: `Your result for ${result.sessionTitle} is available.`,
      referenceType: 'result',
      referenceId: result.id,
    },
    client
  );

const notifyRechecking = (user, requestId, studentUserId, outcome, client) =>
  notifyUsers(
    {
      actorUserId: user.id,
      recipientUserIds: [studentUserId],
      notificationType: 'rechecking',
      title: `Rechecking ${outcome}`,
      message: `Your rechecking request was ${outcome}. Open it to read the explanation.`,
      referenceType: 'rechecking_request',
      referenceId: requestId,
    },
    client
  );

const mapDbError = (err) => {
  if (!err || !err.code) throw err;
  if (err.code === '55000') {
    throw new AppError(409, err.message, { code: 'WORKFLOW_STATE_ERROR' });
  }
  if (err.code === '23505') {
    const msgs = {
      grace_mark_one_pending_request_per_result_uq:
        'A pending grace mark request already exists for this result',
      rechecking_one_open_request_per_result_uq:
        'An open rechecking request already exists for this result',
      results_exam_session_id_enrollment_id_key:
        'A result already exists for this student in this exam session',
    };
    throw new AppError(409, msgs[err.constraint] || 'Duplicate record violates a unique constraint', {
      code: 'CONFLICT',
    });
  }
  if (err.code === '23503') {
    throw new AppError(400, err.message || 'Referenced record does not exist or does not match session', {
      code: 'REFERENCE_ERROR',
    });
  }
  if (err.code === '23514') {
    throw new AppError(400, err.message || 'Marks or status violate a data integrity constraint', {
      code: 'CONSTRAINT_VIOLATION',
    });
  }
  throw err;
};

const withTransaction = async (fn) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    if (err instanceof AppError) throw err;
    mapDbError(err);
  } finally {
    client.release();
  }
};

const assertCanEnterMarksForSession = async (user, session, client = pool) => {
  if (isAdmin(user)) return;
  if (isInstructor(user)) {
    const assigned = await gradingModel.isInstructorAssignedToOffering(
      session.course_offering_id,
      user.id,
      client
    );
    if (assigned) return;
  }
  throw new AppError(403, 'You are not assigned to enter marks for this exam session', {
    code: 'FORBIDDEN',
  });
};

const assertCanReadSessionMarks = async (user, session, client = pool) => {
  if (isAdmin(user) || isModerator(user) || isCoordinator(user)) return;
  if (isInstructor(user)) {
    const assigned = await gradingModel.isInstructorAssignedToOffering(
      session.course_offering_id,
      user.id,
      client
    );
    if (assigned) return;
  }
  throw new AppError(403, 'You do not have permission to view marks for this exam session', {
    code: 'FORBIDDEN',
  });
};

const assertCanReadResult = async (user, result, client = pool) => {
  if (isAdmin(user) || isModerator(user) || isCoordinator(user)) return;
  if (isInstructor(user)) {
    const assigned = await gradingModel.isInstructorAssignedToOffering(
      result.courseOfferingId,
      user.id,
      client
    );
    if (assigned) return;
  }
  if (isStudent(user) && result.studentUserId === user.id && result.status === 'published') {
    return;
  }
  throw new AppError(403, 'You do not have permission to access this result', { code: 'FORBIDDEN' });
};

const getGradingPolicy = () => GRADING_POLICY;

// ===========================================================================
// Question Marks Entry & History
// ===========================================================================
const listSessionMarks = async (user, sessionId, query) => {
  const session = await gradingModel.findSessionContext(sessionId);
  if (!session) throw new AppError(404, 'Exam session not found', { code: 'SESSION_NOT_FOUND' });
  await assertCanReadSessionMarks(user, session);
  return gradingModel.listSessionMarks(sessionId, query);
};

const enterMark = (user, sessionId, payload, context = {}) =>
  withTransaction(async (client) => {
    const session = await gradingModel.findSessionContext(sessionId, client);
    if (!session) throw new AppError(404, 'Exam session not found', { code: 'SESSION_NOT_FOUND' });
    await assertCanEnterMarksForSession(user, session, client);
    if (session.status === 'cancelled') {
      throw new AppError(409, 'Cannot enter marks for a cancelled exam session', {
        code: 'WORKFLOW_STATE_ERROR',
      });
    }

    const enrollment = await gradingModel.findEnrollment(payload.enrollmentId, client);
    if (!enrollment || enrollment.course_offering_id !== session.course_offering_id) {
      throw new AppError(400, 'Enrollment does not belong to this exam session course offering', {
        code: 'ENROLLMENT_MISMATCH',
      });
    }

    const existingResult = await gradingModel.findResultBySessionAndEnrollment(
      sessionId,
      payload.enrollmentId,
      client
    );
    if (existingResult && !['draft', 'revision_required'].includes(existingResult.status)) {
      throw new AppError(
        409,
        `Cannot edit marks while result status is "${existingResult.status}"`,
        { code: 'RESULT_LOCKED' }
      );
    }

    const mark = await gradingModel.upsertQuestionMarkWithHistory(
      {
        examSessionId: sessionId,
        courseOfferingId: session.course_offering_id,
        paperVersionId: session.paper_version_id,
        enrollmentId: payload.enrollmentId,
        paperQuestionId: payload.paperQuestionId,
        marksAwarded: payload.marksAwarded,
        actorUserId: user.id,
        reason: payload.reason,
      },
      client
    );

    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'grading.mark_entered',
        entityType: 'question_mark',
        entityId: mark.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {
          examSessionId: sessionId,
          enrollmentId: payload.enrollmentId,
          paperQuestionId: payload.paperQuestionId,
          marksAwarded: mark.marksAwarded,
        },
      },
      client
    );
    return mark;
  });

const bulkEnterMarks = (user, sessionId, marks, context = {}) =>
  withTransaction(async (client) => {
    const session = await gradingModel.findSessionContext(sessionId, client);
    if (!session) throw new AppError(404, 'Exam session not found', { code: 'SESSION_NOT_FOUND' });
    await assertCanEnterMarksForSession(user, session, client);
    if (session.status === 'cancelled') {
      throw new AppError(409, 'Cannot enter marks for a cancelled exam session', {
        code: 'WORKFLOW_STATE_ERROR',
      });
    }

    const saved = [];
    for (const item of marks) {
      const enrollment = await gradingModel.findEnrollment(item.enrollmentId, client);
      if (!enrollment || enrollment.course_offering_id !== session.course_offering_id) {
        throw new AppError(400, `Enrollment ${item.enrollmentId} does not belong to this session`, {
          code: 'ENROLLMENT_MISMATCH',
        });
      }
      const existingResult = await gradingModel.findResultBySessionAndEnrollment(
        sessionId,
        item.enrollmentId,
        client
      );
      if (existingResult && !['draft', 'revision_required'].includes(existingResult.status)) {
        throw new AppError(
          409,
          `Cannot edit marks for enrollment ${item.enrollmentId} while result is "${existingResult.status}"`,
          { code: 'RESULT_LOCKED' }
        );
      }
      saved.push(
        await gradingModel.upsertQuestionMarkWithHistory(
          {
            examSessionId: sessionId,
            courseOfferingId: session.course_offering_id,
            paperVersionId: session.paper_version_id,
            enrollmentId: item.enrollmentId,
            paperQuestionId: item.paperQuestionId,
            marksAwarded: item.marksAwarded,
            actorUserId: user.id,
            reason: item.reason,
          },
          client
        )
      );
    }

    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'grading.marks_bulk_entered',
        entityType: 'exam_session',
        entityId: sessionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { count: saved.length },
      },
      client
    );
    return saved;
  });

const getMarkHistory = async (user, markId) => {
  const mark = await gradingModel.findQuestionMarkById(markId);
  if (!mark) throw new AppError(404, 'Question mark not found', { code: 'MARK_NOT_FOUND' });
  const session = await gradingModel.findSessionContext(mark.examSessionId);
  await assertCanReadSessionMarks(user, session);
  return gradingModel.listMarkHistory(markId);
};

// ===========================================================================
// Result Calculation & Management
// ===========================================================================
const calculateSessionResults = (user, sessionId, { enrollmentId = null, reason = null }, context = {}) =>
  withTransaction(async (client) => {
    const session = await gradingModel.findSessionContext(sessionId, client);
    if (!session) throw new AppError(404, 'Exam session not found', { code: 'SESSION_NOT_FOUND' });
    await assertCanEnterMarksForSession(user, session, client);

    const targets = enrollmentId
      ? [await gradingModel.findEnrollment(enrollmentId, client)].filter(Boolean)
      : await gradingModel.findActiveEnrollmentsForOffering(session.course_offering_id, client);

    if (enrollmentId && (!targets.length || targets[0].course_offering_id !== session.course_offering_id)) {
      throw new AppError(400, 'Enrollment does not belong to this exam session course offering', {
        code: 'ENROLLMENT_MISMATCH',
      });
    }

    const calculated = [];
    for (const enr of targets) {
      const found = await gradingModel.findResultBySessionAndEnrollment(sessionId, enr.id, client);
      // Locked, so that grace marks applied at the same moment are not missed.
      const existing = found && (await gradingModel.lockResultById(found.id, client));
      if (existing && !['draft', 'revision_required'].includes(existing.status)) {
        if (enrollmentId) {
          throw new AppError(
            409,
            `Cannot recalculate result while status is "${existing.status}"`,
            { code: 'RESULT_LOCKED' }
          );
        }
        continue;
      }

      const marks = await gradingModel.sumMarksForEnrollment(sessionId, enr.id, client);
      const graceMarks = existing ? await gradingModel.sumAppliedGraceMarks(existing.id, client) : 0;
      const totalMarks =
        graceMarks > 0
          ? Math.min(Number(session.paper_max_marks), round2(marks.totalMarks + graceMarks))
          : marks.totalMarks;
      const { grade } = calculateGrade(totalMarks, session.paper_max_marks);

      let resultId;
      if (existing) {
        resultId = existing.id;
        await gradingModel.updateResultTotals(resultId, { totalMarks, grade }, client);
      } else {
        resultId = await gradingModel.insertResult(
          {
            examSessionId: sessionId,
            courseOfferingId: session.course_offering_id,
            paperVersionId: session.paper_version_id,
            enrollmentId: enr.id,
            studentUserId: enr.student_user_id,
            totalMarks,
            grade,
          },
          client
        );
        await gradingModel.createResultStatusHistory(
          {
            resultId,
            previousStatus: null,
            newStatus: 'draft',
            changedBy: user.id,
            reason: reason || 'Calculated from question marks',
          },
          client
        );
      }

      calculated.push(await gradingModel.findResultById(resultId, client));
    }

    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'grading.results_calculated',
        entityType: 'exam_session',
        entityId: sessionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { count: calculated.length, singleEnrollmentId: enrollmentId },
      },
      client
    );
    return calculated;
  });

const listResults = (user, query) => {
  if (isAdmin(user) || isModerator(user) || isCoordinator(user)) {
    return gradingModel.listResults(query);
  }
  if (isInstructor(user)) {
    return gradingModel.listResults(query, { scopeInstructorUserId: user.id });
  }
  return listMyPublishedResults(user, query);
};

// Grace marks are internal, like the moderation records they come from.
const hideGraceMarks = ({ graceMarks, ...result }) => result;

const listMyPublishedResults = async (user, query) => {
  const { items, meta } = await gradingModel.listResults(query, {
    scopeStudentUserId: user.id,
    onlyPublished: true,
  });
  return { items: items.map(hideGraceMarks), meta };
};

const getResultById = async (user, id) => {
  const result = await gradingModel.findResultById(id);
  if (!result) throw new AppError(404, 'Result not found', { code: 'RESULT_NOT_FOUND' });
  await assertCanReadResult(user, result);
  return result.studentUserId === user.id ? hideGraceMarks(result) : result;
};

const submitResult = (user, resultId, reason = null, context = {}) =>
  withTransaction(async (client) => {
    const existing = await gradingModel.lockResultById(resultId, client);
    if (!existing) throw new AppError(404, 'Result not found', { code: 'RESULT_NOT_FOUND' });
    const session = await gradingModel.findSessionContext(existing.exam_session_id, client);
    await assertCanEnterMarksForSession(user, session, client);

    if (!['draft', 'revision_required'].includes(existing.status)) {
      throw new AppError(
        409,
        `Only draft or revision_required results can be submitted (current: "${existing.status}")`,
        { code: 'INVALID_STATUS_TRANSITION' }
      );
    }

    await gradingModel.updateResultStatus(resultId, { status: 'submitted' }, client);
    await gradingModel.createResultStatusHistory(
      {
        resultId,
        previousStatus: existing.status,
        newStatus: 'submitted',
        changedBy: user.id,
        reason: reason || 'Submitted for moderation',
      },
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'grading.result_submitted',
        entityType: 'result',
        entityId: resultId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { previousStatus: existing.status },
      },
      client
    );
    return gradingModel.findResultById(resultId, client);
  });

const startResultModeration = (user, resultId, reason = null, context = {}) =>
  withTransaction(async (client) => {
    const existing = await gradingModel.lockResultById(resultId, client);
    if (!existing) throw new AppError(404, 'Result not found', { code: 'RESULT_NOT_FOUND' });
    if (existing.status !== 'submitted') {
      throw new AppError(
        409,
        `Only submitted results can enter moderation (current: "${existing.status}")`,
        { code: 'INVALID_STATUS_TRANSITION' }
      );
    }

    await gradingModel.updateResultStatus(resultId, { status: 'under_moderation' }, client);
    await gradingModel.createResultStatusHistory(
      {
        resultId,
        previousStatus: existing.status,
        newStatus: 'under_moderation',
        changedBy: user.id,
        reason: reason || 'Result moderation started',
      },
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'grading.result_moderation_started',
        entityType: 'result',
        entityId: resultId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {},
      },
      client
    );
    return gradingModel.findResultById(resultId, client);
  });

const submitResultModeration = (user, resultId, payload, context = {}) =>
  withTransaction(async (client) => {
    const existing = await gradingModel.lockResultById(resultId, client);
    if (!existing) throw new AppError(404, 'Result not found', { code: 'RESULT_NOT_FOUND' });
    if (existing.status !== 'under_moderation') {
      throw new AppError(
        409,
        `Result must be under_moderation to submit a review (current: "${existing.status}")`,
        { code: 'INVALID_STATUS_TRANSITION' }
      );
    }
    assertNotOwnResult(user, existing.student_user_id);
    if (await gradingModel.isResultMarker(existing, user.id, client)) {
      throw new AppError(403, 'You cannot review a result that you marked or submitted', {
        code: 'SELF_REVIEW',
      });
    }

    const paperMaxMarks = await gradingModel.getPaperMaxMarks(existing.paper_version_id, client);
    let nextTotal = Number(existing.total_marks);
    let nextGrade = existing.grade;

    if (payload.decision === 'approved' && payload.adjustmentType === 'correction') {
      nextTotal = round2(nextTotal + Number(payload.marksAdjustment));
      if (nextTotal < 0 || nextTotal > paperMaxMarks) {
        throw new AppError(
          400,
          `Adjusted total marks (${nextTotal}) must be between 0 and paper maximum (${paperMaxMarks})`,
          { code: 'MARKS_OUT_OF_RANGE' }
        );
      }
      nextGrade = calculateGrade(nextTotal, paperMaxMarks).grade;
    }

    const moderation = await gradingModel.createResultModeration(
      {
        resultId,
        graceMarkRequestId: null,
        moderatorUserId: user.id,
        decision: payload.decision,
        adjustmentType: payload.adjustmentType,
        marksAdjustment: payload.marksAdjustment,
        comments: payload.comments,
      },
      client
    );

    const nextStatus = payload.decision === 'approved' ? 'approved' : 'revision_required';
    const nowIso = new Date().toISOString();

    if (payload.decision === 'approved' && payload.adjustmentType === 'correction') {
      await gradingModel.updateResultTotals(resultId, { totalMarks: nextTotal, grade: nextGrade }, client);
    }

    await gradingModel.updateResultStatus(
      resultId,
      {
        status: nextStatus,
        finalizedBy: nextStatus === 'approved' ? user.id : null,
        finalizedAt: nextStatus === 'approved' ? nowIso : null,
      },
      client
    );

    await gradingModel.createResultStatusHistory(
      {
        resultId,
        previousStatus: existing.status,
        newStatus: nextStatus,
        changedBy: user.id,
        reason: payload.comments || `Moderation decision: ${payload.decision}`,
      },
      client
    );

    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'grading.result_moderated',
        entityType: 'result',
        entityId: resultId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {
          moderationId: moderation.id,
          decision: payload.decision,
          adjustmentType: payload.adjustmentType,
          marksAdjustment: payload.marksAdjustment,
        },
      },
      client
    );

    const updated = await gradingModel.findResultById(resultId, client);
    if (nextStatus === 'revision_required') {
      const markers = await gradingModel.listResultMarkers(existing, client);
      await notifyUsers(
        {
          actorUserId: user.id,
          recipientUserIds: markers,
          notificationType: 'moderation',
          title: 'Result returned for revision',
          message: `A result for ${updated.sessionTitle} (${updated.studentNumber}) needs changes.`,
          referenceType: 'result',
          referenceId: resultId,
        },
        client
      );
    }
    return { result: updated, moderation };
  });

const publishResult = (user, resultId, reason = null, context = {}) =>
  withTransaction(async (client) => {
    const existing = await gradingModel.lockResultById(resultId, client);
    if (!existing) throw new AppError(404, 'Result not found', { code: 'RESULT_NOT_FOUND' });
    if (existing.status !== 'approved') {
      throw new AppError(
        409,
        `Only approved results can be published (current: "${existing.status}")`,
        { code: 'INVALID_STATUS_TRANSITION' }
      );
    }

    await assertNoUnappliedGrace([resultId], client);

    const nowIso = new Date().toISOString();
    await gradingModel.updateResultStatus(
      resultId,
      {
        status: 'published',
        finalizedBy: existing.finalized_by,
        finalizedAt: existing.finalized_at,
        publishedBy: user.id,
        publishedAt: nowIso,
      },
      client
    );
    await gradingModel.createResultStatusHistory(
      {
        resultId,
        previousStatus: existing.status,
        newStatus: 'published',
        changedBy: user.id,
        reason: reason || 'Result published to student',
      },
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'grading.result_published',
        entityType: 'result',
        entityId: resultId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { examSessionId: existing.exam_session_id, studentUserId: existing.student_user_id },
      },
      client
    );
    const published = await gradingModel.findResultById(resultId, client);
    await notifyPublished(user, published, client);
    return published;
  });

const publishSessionResults = (user, sessionId, reason = null, context = {}) =>
  withTransaction(async (client) => {
    const session = await gradingModel.findSessionContext(sessionId, client);
    if (!session) throw new AppError(404, 'Exam session not found', { code: 'SESSION_NOT_FOUND' });

    const approvedRes = await client.query(
      `SELECT id, finalized_by, finalized_at, status FROM results WHERE exam_session_id = $1 AND status = 'approved' FOR UPDATE`,
      [sessionId]
    );
    if (approvedRes.rowCount === 0) {
      throw new AppError(409, 'No approved results available to publish for this session', {
        code: 'NO_APPROVED_RESULTS',
      });
    }

    await assertNoUnappliedGrace(approvedRes.rows.map((row) => row.id), client);

    const nowIso = new Date().toISOString();
    const published = [];
    for (const row of approvedRes.rows) {
      await gradingModel.updateResultStatus(
        row.id,
        {
          status: 'published',
          finalizedBy: row.finalized_by,
          finalizedAt: row.finalized_at,
          publishedBy: user.id,
          publishedAt: nowIso,
        },
        client
      );
      await gradingModel.createResultStatusHistory(
        {
          resultId: row.id,
          previousStatus: row.status,
          newStatus: 'published',
          changedBy: user.id,
          reason: reason || 'Bulk result publication',
        },
        client
      );
      const result = await gradingModel.findResultById(row.id, client);
      await notifyPublished(user, result, client);
      published.push(result);
    }

    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'grading.session_results_published',
        entityType: 'exam_session',
        entityId: sessionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { count: published.length },
      },
      client
    );
    return published;
  });

const listResultModerations = async (user, resultId) => {
  await getResultById(user, resultId);
  if (isStudent(user) && !isAdmin(user) && !isModerator(user) && !isCoordinator(user) && !isInstructor(user)) {
    throw new AppError(403, 'Students cannot view internal moderation records', { code: 'FORBIDDEN' });
  }
  return gradingModel.listResultModerations(resultId);
};

const listResultStatusHistory = async (user, resultId) => {
  await getResultById(user, resultId);
  if (isStudent(user) && !isAdmin(user) && !isModerator(user) && !isCoordinator(user) && !isInstructor(user)) {
    throw new AppError(403, 'Students cannot view internal result status history', { code: 'FORBIDDEN' });
  }
  return gradingModel.listResultStatusHistory(resultId);
};

// ===========================================================================
// Grace Mark Requests
// ===========================================================================
const listGraceRequests = (user, query) => {
  const scopeRequesterId = isAdmin(user) || isModerator(user) ? null : user.id;
  return gradingModel.listGraceRequests(query, { scopeRequesterId });
};

const getGraceRequestById = async (user, id) => {
  const reqObj = await gradingModel.findGraceRequestById(id);
  if (!reqObj) throw new AppError(404, 'Grace mark request not found', { code: 'GRACE_REQUEST_NOT_FOUND' });
  if (!isAdmin(user) && !isModerator(user) && reqObj.requestedBy !== user.id) {
    throw new AppError(403, 'You do not have permission to view this grace mark request', { code: 'FORBIDDEN' });
  }
  return reqObj;
};

const createGraceRequest = (user, payload, context = {}) =>
  withTransaction(async (client) => {
    const result = await gradingModel.lockResultById(payload.resultId, client);
    if (!result) throw new AppError(404, 'Result not found', { code: 'RESULT_NOT_FOUND' });
    const session = await gradingModel.findSessionContext(result.exam_session_id, client);
    await assertCanEnterMarksForSession(user, session, client);

    if (result.status === 'published') {
      throw new AppError(409, 'Grace marks cannot be requested after result publication', {
        code: 'WORKFLOW_STATE_ERROR',
      });
    }
    const paperMax = await gradingModel.getPaperMaxMarks(result.paper_version_id, client);
    if (round2(Number(result.total_marks) + Number(payload.requestedAdjustment)) > paperMax) {
      throw new AppError(
        400,
        `Requested grace adjustment would exceed paper maximum marks (${paperMax})`,
        { code: 'MARKS_OUT_OF_RANGE' }
      );
    }

    const requestId = await gradingModel.createGraceRequest(
      {
        resultId: payload.resultId,
        requestedBy: user.id,
        requestedAdjustment: payload.requestedAdjustment,
        reason: payload.reason,
      },
      client
    );
    await gradingModel.createGraceHistory(
      {
        graceMarkRequestId: requestId,
        previousStatus: null,
        newStatus: 'requested',
        changedBy: user.id,
        reason: payload.reason,
      },
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'grading.grace_requested',
        entityType: 'grace_mark_request',
        entityId: requestId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { resultId: payload.resultId, requestedAdjustment: payload.requestedAdjustment },
      },
      client
    );
    return gradingModel.findGraceRequestById(requestId, client);
  });

const startGraceReview = (user, requestId, reason = null, context = {}) =>
  withTransaction(async (client) => {
    const existing = await gradingModel.lockGraceRequestById(requestId, client);
    if (!existing) throw new AppError(404, 'Grace mark request not found', { code: 'GRACE_REQUEST_NOT_FOUND' });
    if (existing.status !== 'requested') {
      throw new AppError(409, `Only requested grace mark entries can enter review (current: "${existing.status}")`, {
        code: 'INVALID_STATUS_TRANSITION',
      });
    }
    await gradingModel.updateGraceRequest(requestId, { status: 'under_review' }, client);
    await gradingModel.createGraceHistory(
      {
        graceMarkRequestId: requestId,
        previousStatus: existing.status,
        newStatus: 'under_review',
        changedBy: user.id,
        reason: reason || 'Grace mark request under review',
      },
      client
    );
    return gradingModel.findGraceRequestById(requestId, client);
  });

const decideGraceRequest = (user, requestId, { decision, resolution }, context = {}) =>
  withTransaction(async (client) => {
    const existing = await gradingModel.lockGraceRequestById(requestId, client);
    if (!existing) throw new AppError(404, 'Grace mark request not found', { code: 'GRACE_REQUEST_NOT_FOUND' });
    if (!['requested', 'under_review'].includes(existing.status)) {
      throw new AppError(
        409,
        `Grace mark request cannot be decided from status "${existing.status}"`,
        { code: 'INVALID_STATUS_TRANSITION' }
      );
    }
    if (existing.requested_by === user.id) {
      throw new AppError(403, 'You cannot decide your own grace mark request', { code: 'SELF_REVIEW' });
    }
    const { studentUserId } = await gradingModel.findResultById(existing.result_id, client);
    assertNotOwnResult(user, studentUserId);
    const nowIso = new Date().toISOString();
    await gradingModel.updateGraceRequest(
      requestId,
      {
        status: decision,
        decidedBy: user.id,
        decidedAt: nowIso,
        resolution: resolution || null,
      },
      client
    );
    await gradingModel.createGraceHistory(
      {
        graceMarkRequestId: requestId,
        previousStatus: existing.status,
        newStatus: decision,
        changedBy: user.id,
        reason: resolution || `Grace mark request ${decision}`,
      },
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'grading.grace_decided',
        entityType: 'grace_mark_request',
        entityId: requestId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { decision, resultId: existing.result_id },
      },
      client
    );
    await notifyUsers(
      {
        actorUserId: user.id,
        recipientUserIds: [existing.requested_by],
        notificationType: 'moderation',
        title: `Grace marks ${decision}`,
        message: `Your grace mark request was ${decision}.`,
        referenceType: 'grace_mark_request',
        referenceId: requestId,
      },
      client
    );
    return gradingModel.findGraceRequestById(requestId, client);
  });

const applyGraceRequest = (user, requestId, reason = null, context = {}) =>
  withTransaction(async (client) => {
    const existing = await gradingModel.lockGraceRequestById(requestId, client);
    if (!existing) throw new AppError(404, 'Grace mark request not found', { code: 'GRACE_REQUEST_NOT_FOUND' });
    if (existing.status !== 'approved') {
      throw new AppError(409, `Only approved grace mark requests can be applied (current: "${existing.status}")`, {
        code: 'INVALID_STATUS_TRANSITION',
      });
    }

    const result = await gradingModel.lockResultById(existing.result_id, client);
    if (result.status === 'published') {
      throw new AppError(409, 'Cannot apply grace marks to an already published result', {
        code: 'WORKFLOW_STATE_ERROR',
      });
    }

    const paperMax = await gradingModel.getPaperMaxMarks(result.paper_version_id, client);
    const adjustment = Number(existing.requested_adjustment);
    const newTotal = round2(Number(result.total_marks) + adjustment);
    if (newTotal > paperMax) {
      throw new AppError(400, `Applying grace marks (${newTotal}) exceeds paper maximum (${paperMax})`, {
        code: 'MARKS_OUT_OF_RANGE',
      });
    }

    // Order matters for DB triggers:
    // 1. Insert result_moderations row while grace_mark_request is 'approved'
    const moderation = await gradingModel.createResultModeration(
      {
        resultId: existing.result_id,
        graceMarkRequestId: requestId,
        moderatorUserId: user.id,
        decision: 'approved',
        adjustmentType: 'grace_marks',
        marksAdjustment: adjustment,
        comments: reason || existing.resolution || 'Grace marks applied',
      },
      client
    );

    // 2. Update grace_mark_request to 'applied' (trigger validates the moderation row above)
    await gradingModel.updateGraceRequest(
      requestId,
      {
        status: 'applied',
        decidedBy: existing.decided_by,
        decidedAt: existing.decided_at,
        appliedAt: new Date().toISOString(),
        resolution: reason || existing.resolution,
      },
      client
    );
    await gradingModel.createGraceHistory(
      {
        graceMarkRequestId: requestId,
        previousStatus: 'approved',
        newStatus: 'applied',
        changedBy: user.id,
        reason: reason || 'Grace marks applied to result',
      },
      client
    );

    // 3. Update result total marks and grade
    const { grade: newGrade } = calculateGrade(newTotal, paperMax);
    await gradingModel.updateResultTotals(existing.result_id, { totalMarks: newTotal, grade: newGrade }, client);

    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'grading.grace_applied',
        entityType: 'grace_mark_request',
        entityId: requestId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {
          resultId: existing.result_id,
          moderationId: moderation.id,
          adjustment,
          newTotal,
          newGrade,
        },
      },
      client
    );

    return {
      graceRequest: await gradingModel.findGraceRequestById(requestId, client),
      result: await gradingModel.findResultById(existing.result_id, client),
      moderation,
    };
  });

const withdrawGraceRequest = (user, requestId, reason = null) =>
  withTransaction(async (client) => {
    const existing = await gradingModel.lockGraceRequestById(requestId, client);
    if (!existing) throw new AppError(404, 'Grace mark request not found', { code: 'GRACE_REQUEST_NOT_FOUND' });
    if (!isAdmin(user) && existing.requested_by !== user.id) {
      throw new AppError(403, 'You may only withdraw your own grace mark request', { code: 'FORBIDDEN' });
    }
    // An approved request that cannot be applied would otherwise block publishing for good.
    if (!['requested', 'under_review', 'approved'].includes(existing.status)) {
      throw new AppError(409, `Grace mark request cannot be withdrawn from status "${existing.status}"`, {
        code: 'INVALID_STATUS_TRANSITION',
      });
    }
    await gradingModel.updateGraceRequest(requestId, { status: 'withdrawn', resolution: reason }, client);
    await gradingModel.createGraceHistory(
      {
        graceMarkRequestId: requestId,
        previousStatus: existing.status,
        newStatus: 'withdrawn',
        changedBy: user.id,
        reason: reason || 'Withdrawn by requester',
      },
      client
    );
    return gradingModel.findGraceRequestById(requestId, client);
  });

const listGraceHistory = async (user, requestId) => {
  await getGraceRequestById(user, requestId);
  return gradingModel.listGraceHistory(requestId);
};

// ===========================================================================
// Rechecking & Re-evaluation Requests
// ===========================================================================
const listRecheckingRequests = (user, query) => {
  if (isAdmin(user) || isModerator(user) || isCoordinator(user)) {
    return gradingModel.listRecheckingRequests(query);
  }
  if (isInstructor(user)) {
    return gradingModel.listRecheckingRequests(query, { scopeInstructorUserId: user.id });
  }
  return gradingModel.listRecheckingRequests(query, { scopeStudentUserId: user.id });
};

const getRecheckingRequestById = async (user, id) => {
  const reqObj = await gradingModel.findRecheckingRequestById(id);
  if (!reqObj) throw new AppError(404, 'Rechecking request not found', { code: 'RECHECKING_NOT_FOUND' });
  if (isAdmin(user) || isModerator(user) || isCoordinator(user)) {
    const result = await gradingModel.findResultById(reqObj.resultId);
    const markedByYou = await gradingModel.isResultMarker(
      { id: result.id, exam_session_id: result.examSessionId, enrollment_id: result.enrollmentId },
      user.id
    );
    return { ...reqObj, markedByYou };
  }
  if (isStudent(user) && reqObj.studentUserId === user.id) return reqObj;
  if (isInstructor(user)) {
    const result = await gradingModel.findResultById(reqObj.resultId);
    if (result && (await gradingModel.isInstructorAssignedToOffering(result.courseOfferingId, user.id))) {
      return reqObj;
    }
  }
  throw new AppError(403, 'You do not have permission to view this rechecking request', { code: 'FORBIDDEN' });
};

const createRecheckingRequest = (user, { resultId, reason }, context = {}) =>
  withTransaction(async (client) => {
    const result = await gradingModel.lockResultById(resultId, client);
    if (!result) throw new AppError(404, 'Result not found', { code: 'RESULT_NOT_FOUND' });
    if (result.student_user_id !== user.id) {
      throw new AppError(403, 'You may only request rechecking for your own result', { code: 'FORBIDDEN' });
    }
    if (result.status !== 'published') {
      throw new AppError(409, 'Rechecking can only be requested for published results', {
        code: 'RESULT_NOT_PUBLISHED',
      });
    }

    const requestNumber = await gradingModel.getNextRecheckingNumber(resultId, client);
    const reqId = await gradingModel.createRecheckingRequest(
      { resultId, studentUserId: user.id, requestNumber, reason },
      client
    );
    await gradingModel.createRecheckingHistory(
      {
        recheckingRequestId: reqId,
        previousStatus: null,
        newStatus: 'requested',
        changedBy: user.id,
        reason,
      },
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'grading.rechecking_requested',
        entityType: 'rechecking_request',
        entityId: reqId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { resultId, requestNumber },
      },
      client
    );
    return gradingModel.findRecheckingRequestById(reqId, client);
  });

const startRecheckingReview = (user, requestId, reason = null) =>
  withTransaction(async (client) => {
    const existing = await gradingModel.lockRecheckingRequestById(requestId, client);
    if (!existing) throw new AppError(404, 'Rechecking request not found', { code: 'RECHECKING_NOT_FOUND' });
    if (existing.status !== 'requested') {
      throw new AppError(409, `Only requested entries can enter review (current: "${existing.status}")`, {
        code: 'INVALID_STATUS_TRANSITION',
      });
    }
    await gradingModel.updateRecheckingRequest(requestId, { status: 'under_review' }, client);
    await gradingModel.createRecheckingHistory(
      {
        recheckingRequestId: requestId,
        previousStatus: existing.status,
        newStatus: 'under_review',
        changedBy: user.id,
        reason: reason || 'Rechecking under review',
      },
      client
    );
    return gradingModel.findRecheckingRequestById(requestId, client);
  });

const decideRecheckingRequest = (user, requestId, { decision, resolution }, context = {}) =>
  withTransaction(async (client) => {
    const existing = await gradingModel.lockRecheckingRequestById(requestId, client);
    if (!existing) throw new AppError(404, 'Rechecking request not found', { code: 'RECHECKING_NOT_FOUND' });
    if (!['requested', 'under_review'].includes(existing.status)) {
      throw new AppError(409, `Cannot decide rechecking request from status "${existing.status}"`, {
        code: 'INVALID_STATUS_TRANSITION',
      });
    }
    assertNotOwnResult(user, existing.student_user_id);
    await assertNotMarker(user, existing.result_id, client);
    await gradingModel.updateRecheckingRequest(
      requestId,
      {
        status: decision,
        decidedBy: user.id,
        decidedAt: new Date().toISOString(),
        resolution: resolution || null,
      },
      client
    );
    await gradingModel.createRecheckingHistory(
      {
        recheckingRequestId: requestId,
        previousStatus: existing.status,
        newStatus: decision,
        changedBy: user.id,
        reason: resolution || `Rechecking request ${decision}`,
      },
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'grading.rechecking_decided',
        entityType: 'rechecking_request',
        entityId: requestId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { decision, resultId: existing.result_id },
      },
      client
    );
    await notifyRechecking(user, requestId, existing.student_user_id, decision, client);
    return gradingModel.findRecheckingRequestById(requestId, client);
  });

const completeRecheckingRequest = (user, requestId, { resolution, markUpdates = [] }, context = {}) =>
  withTransaction(async (client) => {
    const existing = await gradingModel.lockRecheckingRequestById(requestId, client);
    if (!existing) throw new AppError(404, 'Rechecking request not found', { code: 'RECHECKING_NOT_FOUND' });
    if (existing.status !== 'approved') {
      throw new AppError(409, `Only approved rechecking requests can be completed (current: "${existing.status}")`, {
        code: 'INVALID_STATUS_TRANSITION',
      });
    }
    assertNotOwnResult(user, existing.student_user_id);
    await assertNotMarker(user, existing.result_id, client);

    const result = await gradingModel.lockResultById(existing.result_id, client);
    const paperMax = await gradingModel.getPaperMaxMarks(result.paper_version_id, client);
    let totalDelta = 0;

    if (markUpdates.length > 0) {
      for (const upd of markUpdates) {
        const prevMarkRes = await client.query(
          `SELECT marks_awarded FROM question_marks
            WHERE exam_session_id = $1 AND enrollment_id = $2 AND paper_question_id = $3`,
          [result.exam_session_id, result.enrollment_id, upd.paperQuestionId]
        );
        const prevMarks = prevMarkRes.rows[0] ? Number(prevMarkRes.rows[0].marks_awarded) : 0;

        await gradingModel.upsertQuestionMarkWithHistory(
          {
            examSessionId: result.exam_session_id,
            courseOfferingId: result.course_offering_id,
            paperVersionId: result.paper_version_id,
            enrollmentId: result.enrollment_id,
            paperQuestionId: upd.paperQuestionId,
            marksAwarded: upd.marksAwarded,
            actorUserId: user.id,
            reason: `Re-evaluation: ${upd.reason}`,
          },
          client
        );

        totalDelta = round2(totalDelta + (Number(upd.marksAwarded) - prevMarks));
      }
    }

    let moderation = null;
    if (totalDelta !== 0) {
      const nextTotal = round2(Math.max(0, Math.min(paperMax, Number(result.total_marks) + totalDelta)));
      const actualDelta = round2(nextTotal - Number(result.total_marks));
      const { grade: nextGrade } = calculateGrade(nextTotal, paperMax);
      if (actualDelta !== 0) {
        moderation = await gradingModel.createResultModeration(
          {
            resultId: result.id,
            graceMarkRequestId: null,
            moderatorUserId: user.id,
            decision: 'approved',
            adjustmentType: 'correction',
            marksAdjustment: actualDelta,
            comments: `Re-evaluation completion: ${resolution}`,
          },
          client
        );
        await gradingModel.updateResultTotals(result.id, { totalMarks: nextTotal, grade: nextGrade }, client);
      }
    }

    await gradingModel.updateRecheckingRequest(
      requestId,
      {
        status: 'completed',
        decidedBy: user.id,
        decidedAt: new Date().toISOString(),
        resolution,
      },
      client
    );
    await gradingModel.createRecheckingHistory(
      {
        recheckingRequestId: requestId,
        previousStatus: 'approved',
        newStatus: 'completed',
        changedBy: user.id,
        reason: resolution,
      },
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'grading.rechecking_completed',
        entityType: 'rechecking_request',
        entityId: requestId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { resultId: result.id, totalDelta, updatesCount: markUpdates.length },
      },
      client
    );

    await notifyRechecking(user, requestId, existing.student_user_id, 'completed', client);

    return {
      recheckingRequest: await gradingModel.findRecheckingRequestById(requestId, client),
      result: await gradingModel.findResultById(result.id, client),
      moderation,
    };
  });

const withdrawRecheckingRequest = (user, requestId, reason = null) =>
  withTransaction(async (client) => {
    const existing = await gradingModel.lockRecheckingRequestById(requestId, client);
    if (!existing) throw new AppError(404, 'Rechecking request not found', { code: 'RECHECKING_NOT_FOUND' });
    if (!isAdmin(user) && existing.student_user_id !== user.id) {
      throw new AppError(403, 'You may only withdraw your own rechecking request', { code: 'FORBIDDEN' });
    }
    if (!['requested', 'under_review'].includes(existing.status)) {
      throw new AppError(409, `Cannot withdraw rechecking request from status "${existing.status}"`, {
        code: 'INVALID_STATUS_TRANSITION',
      });
    }
    await gradingModel.updateRecheckingRequest(requestId, { status: 'withdrawn', resolution: reason }, client);
    await gradingModel.createRecheckingHistory(
      {
        recheckingRequestId: requestId,
        previousStatus: existing.status,
        newStatus: 'withdrawn',
        changedBy: user.id,
        reason: reason || 'Withdrawn by student',
      },
      client
    );
    return gradingModel.findRecheckingRequestById(requestId, client);
  });

const listRecheckingHistory = async (user, requestId) => {
  await getRecheckingRequestById(user, requestId);
  return gradingModel.listRecheckingHistory(requestId);
};

// ===========================================================================
// Statistics, Grade Distribution & CLO Attainment
// ===========================================================================
const getSessionStatistics = async (user, sessionId) => {
  const session = await gradingModel.findSessionContext(sessionId);
  if (!session) throw new AppError(404, 'Exam session not found', { code: 'SESSION_NOT_FOUND' });
  await assertCanReadSessionMarks(user, session);

  const { results, questionStats, cloStats, topicStats } = await gradingModel.getSessionStatisticsRows(sessionId);
  const paperMax = session.paper_max_marks;
  const totals = results.map((r) => Number(r.total_marks)).sort((a, b) => a - b);
  const count = totals.length;

  const mean = count ? round2(totals.reduce((s, v) => s + v, 0) / count) : 0;
  const median = count
    ? count % 2 === 1
      ? totals[Math.floor(count / 2)]
      : round2((totals[count / 2 - 1] + totals[count / 2]) / 2)
    : 0;
  const min = count ? totals[0] : 0;
  const max = count ? totals[count - 1] : 0;
  const passCount = results.filter(
    (r) => calculateGrade(r.total_marks, paperMax).passed
  ).length;
  const passRate = count ? round2((passCount / count) * 100) : 0;

  const gradeDistribution = {};
  for (const r of results) {
    const g = r.grade || 'UNGRADED';
    gradeDistribution[g] = (gradeDistribution[g] || 0) + 1;
  }

  return {
    examSessionId: sessionId,
    paperMaxMarks: paperMax,
    passThresholdPercent: GRADING_POLICY.passThresholdPercent,
    summary: {
      totalStudents: count,
      meanMarks: mean,
      medianMarks: median,
      minMarks: min,
      maxMarks: max,
      passCount,
      failCount: count - passCount,
      passRatePercent: passRate,
    },
    gradeDistribution,
    questionAnalysis: questionStats.map((q) => {
      const qMax = Number(q.max_marks);
      const avg = round2(Number(q.avg_marks));
      return {
        paperQuestionId: q.paper_question_id,
        displayOrder: q.display_order,
        difficulty: q.difficulty,
        maxMarks: qMax,
        gradedCount: q.graded_count,
        averageMarks: avg,
        averagePercent: qMax > 0 ? round2((avg / qMax) * 100) : 0,
      };
    }),
    cloAttainment: cloStats.map((c) => {
      const awarded = Number(c.total_awarded);
      const possible = Number(c.total_possible);
      return {
        outcomeId: c.outcome_id,
        outcomeCode: c.outcome_code,
        description: c.description,
        gradedResponses: c.graded_responses,
        attainmentPercent: possible > 0 ? round2((awarded / possible) * 100) : 0,
      };
    }),
    topicAttainment: topicStats.map((t) => {
      const possible = Number(t.total_possible);
      return {
        topicId: t.topic_id,
        name: t.name,
        gradedResponses: t.graded_responses,
        attainmentPercent:
          possible > 0 ? round2((Number(t.total_awarded) / possible) * 100) : 0,
      };
    }),
  };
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
  getSessionStatistics,
};
