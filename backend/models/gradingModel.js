const pool = require('../config/db');

const buildMeta = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});

// ===========================================================================
// Mappers
// ===========================================================================
const mapMark = (r) => ({
  id: r.id,
  examSessionId: r.exam_session_id,
  courseOfferingId: r.course_offering_id,
  paperVersionId: r.paper_version_id,
  enrollmentId: r.enrollment_id,
  studentUserId: r.student_user_id || null,
  studentNumber: r.student_number || null,
  studentName: r.student_name || null,
  paperQuestionId: r.paper_question_id,
  displayOrder: r.display_order || null,
  maxMarks: r.max_marks !== undefined ? Number(r.max_marks) : null,
  marksAwarded: Number(r.marks_awarded),
  enteredBy: r.entered_by,
  enteredAt: r.entered_at,
  updatedAt: r.updated_at,
});

const mapMarkHistory = (r) => ({
  id: r.id,
  questionMarkId: r.question_mark_id,
  previousMarks: r.previous_marks !== null ? Number(r.previous_marks) : null,
  newMarks: Number(r.new_marks),
  changedBy: r.changed_by,
  changedByName: r.changed_by_name || null,
  reason: r.reason,
  changedAt: r.changed_at,
});

const mapResult = (r) => ({
  id: r.id,
  examSessionId: r.exam_session_id,
  sessionTitle: r.session_title || null,
  courseOfferingId: r.course_offering_id,
  courseCode: r.course_code || null,
  courseTitle: r.course_title || null,
  paperVersionId: r.paper_version_id,
  paperMaxMarks: r.paper_max_marks !== undefined ? Number(r.paper_max_marks) : null,
  enrollmentId: r.enrollment_id,
  studentUserId: r.student_user_id,
  studentNumber: r.student_number || null,
  studentName: r.student_name || null,
  totalMarks: Number(r.total_marks),
  graceMarks: Number(r.grace_marks || 0),
  grade: r.grade,
  status: r.status,
  finalizedBy: r.finalized_by,
  finalizedAt: r.finalized_at,
  publishedBy: r.published_by,
  publishedAt: r.published_at,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapResultModeration = (r) => ({
  id: r.id,
  resultId: r.result_id,
  graceMarkRequestId: r.grace_mark_request_id,
  moderatorUserId: r.moderator_user_id,
  moderatorName: r.moderator_name || null,
  decision: r.decision,
  adjustmentType: r.adjustment_type,
  marksAdjustment: Number(r.marks_adjustment),
  comments: r.comments,
  reviewedAt: r.reviewed_at,
});

const mapStatusHistory = (r) => ({
  id: r.id,
  previousStatus: r.previous_status,
  newStatus: r.new_status,
  changedBy: r.changed_by,
  changedByName: r.changed_by_name || null,
  reason: r.reason,
  changedAt: r.changed_at,
});

const mapGraceRequest = (r) => ({
  id: r.id,
  resultId: r.result_id,
  examSessionId: r.exam_session_id || null,
  studentUserId: r.student_user_id || null,
  studentNumber: r.student_number || null,
  courseCode: r.course_code || null,
  requestedBy: r.requested_by,
  requestedByName: r.requested_by_name || null,
  requestedAdjustment: Number(r.requested_adjustment),
  reason: r.reason,
  status: r.status,
  requestedAt: r.requested_at,
  decidedBy: r.decided_by,
  decidedByName: r.decided_by_name || null,
  decidedAt: r.decided_at,
  appliedAt: r.applied_at,
  resolution: r.resolution,
});

const mapRecheckingRequest = (r) => ({
  id: r.id,
  resultId: r.result_id,
  examSessionId: r.exam_session_id || null,
  courseCode: r.course_code || null,
  studentUserId: r.student_user_id,
  studentNumber: r.student_number || null,
  studentName: r.student_name || null,
  requestNumber: r.request_number,
  reason: r.reason,
  status: r.status,
  requestedAt: r.requested_at,
  decidedBy: r.decided_by,
  decidedByName: r.decided_by_name || null,
  decidedAt: r.decided_at,
  resolution: r.resolution,
});

// ===========================================================================
// Helpers & Access Checks
// ===========================================================================
const findSessionContext = async (sessionId, client = pool) => {
  const res = await client.query(
    `SELECT es.id, es.course_offering_id, es.course_id, es.paper_version_id, es.title, es.status,
            (SELECT COALESCE(SUM(pq.max_marks), 0) FROM paper_questions pq WHERE pq.paper_version_id = es.paper_version_id) AS paper_max_marks
       FROM exam_sessions es
      WHERE es.id = $1`,
    [sessionId]
  );
  if (!res.rows[0]) return null;
  return {
    ...res.rows[0],
    paper_max_marks: Number(res.rows[0].paper_max_marks),
  };
};

const isInstructorAssignedToOffering = async (courseOfferingId, instructorUserId, client = pool) => {
  const res = await client.query(
    `SELECT 1 FROM course_offering_instructors WHERE course_offering_id = $1 AND instructor_user_id = $2`,
    [courseOfferingId, instructorUserId]
  );
  return res.rowCount > 0;
};

const findEnrollment = async (enrollmentId, client = pool) => {
  const res = await client.query(
    `SELECT id, course_offering_id, student_user_id, status FROM enrollments WHERE id = $1`,
    [enrollmentId]
  );
  return res.rows[0] || null;
};

const findActiveEnrollmentsForOffering = async (courseOfferingId, client = pool) => {
  const res = await client.query(
    `SELECT id, course_offering_id, student_user_id, status
       FROM enrollments
      WHERE course_offering_id = $1 AND status IN ('enrolled', 'completed')
      ORDER BY student_user_id ASC`,
    [courseOfferingId]
  );
  return res.rows;
};

const getPaperMaxMarks = async (paperVersionId, client = pool) => {
  const res = await client.query(
    `SELECT COALESCE(SUM(max_marks), 0) AS total FROM paper_questions WHERE paper_version_id = $1`,
    [paperVersionId]
  );
  return Number(res.rows[0].total);
};

// ===========================================================================
// Question Marks & History
// ===========================================================================
const MARK_SELECT = `
  SELECT qm.*,
         e.student_user_id,
         sp.student_number,
         (u.given_name || ' ' || u.family_name) AS student_name,
         pq.display_order,
         pq.max_marks
    FROM question_marks qm
    JOIN enrollments e ON e.id = qm.enrollment_id
    JOIN student_profiles sp ON sp.user_id = e.student_user_id
    JOIN users u ON u.id = sp.user_id
    JOIN paper_questions pq ON pq.id = qm.paper_question_id
`;

const listSessionMarks = async (examSessionId, { enrollmentId, paperQuestionId }, client = pool) => {
  const where = ['qm.exam_session_id = $1'];
  const params = [examSessionId];
  let idx = 2;
  if (enrollmentId) {
    params.push(enrollmentId);
    where.push(`qm.enrollment_id = $${idx++}`);
  }
  if (paperQuestionId) {
    params.push(paperQuestionId);
    where.push(`qm.paper_question_id = $${idx++}`);
  }
  const res = await client.query(
    `${MARK_SELECT} WHERE ${where.join(' AND ')} ORDER BY sp.student_number ASC, pq.display_order ASC`,
    params
  );
  return res.rows.map(mapMark);
};

const findExistingQuestionMark = async (examSessionId, enrollmentId, paperQuestionId, client) => {
  const res = await client.query(
    `SELECT * FROM question_marks
      WHERE exam_session_id = $1 AND enrollment_id = $2 AND paper_question_id = $3
      FOR UPDATE`,
    [examSessionId, enrollmentId, paperQuestionId]
  );
  return res.rows[0] || null;
};

const findQuestionMarkById = async (markId, client = pool) => {
  const res = await client.query(`${MARK_SELECT} WHERE qm.id = $1`, [markId]);
  return res.rows[0] ? mapMark(res.rows[0]) : null;
};

const upsertQuestionMarkWithHistory = async (
  { examSessionId, courseOfferingId, paperVersionId, enrollmentId, paperQuestionId, marksAwarded, actorUserId, reason },
  client
) => {
  const existing = await findExistingQuestionMark(examSessionId, enrollmentId, paperQuestionId, client);
  let markId;
  let previousMarks = null;

  if (existing) {
    previousMarks = Number(existing.marks_awarded);
    markId = existing.id;
    await client.query(
      `UPDATE question_marks SET marks_awarded = $1, entered_by = $2 WHERE id = $3`,
      [marksAwarded, actorUserId, markId]
    );
  } else {
    const ins = await client.query(
      `INSERT INTO question_marks (
          exam_session_id, course_offering_id, paper_version_id,
          enrollment_id, paper_question_id, marks_awarded, entered_by
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [examSessionId, courseOfferingId, paperVersionId, enrollmentId, paperQuestionId, marksAwarded, actorUserId]
    );
    markId = ins.rows[0].id;
  }

  await client.query(
    `INSERT INTO question_mark_history (question_mark_id, previous_marks, new_marks, changed_by, reason)
     VALUES ($1, $2, $3, $4, $5)`,
    [markId, previousMarks, marksAwarded, actorUserId, reason || (existing ? 'Marks updated' : 'Initial marks entry')]
  );

  return findQuestionMarkById(markId, client);
};

const listMarkHistory = async (markId, client = pool) => {
  const res = await client.query(
    `SELECT h.*, (u.given_name || ' ' || u.family_name) AS changed_by_name
       FROM question_mark_history h
       LEFT JOIN users u ON u.id = h.changed_by
      WHERE h.question_mark_id = $1
      ORDER BY h.changed_at DESC, h.id DESC`,
    [markId]
  );
  return res.rows.map(mapMarkHistory);
};

const sumMarksForEnrollment = async (examSessionId, enrollmentId, client = pool) => {
  const res = await client.query(
    `SELECT COALESCE(SUM(marks_awarded), 0) AS total, COUNT(*)::int AS graded_count
       FROM question_marks
      WHERE exam_session_id = $1 AND enrollment_id = $2`,
    [examSessionId, enrollmentId]
  );
  return {
    totalMarks: Number(res.rows[0].total),
    gradedCount: res.rows[0].graded_count,
  };
};

// ===========================================================================
// Results, Moderation & Status History
// ===========================================================================
const RESULT_SELECT = `
  SELECT r.*,
         es.title AS session_title,
         c.course_code, c.title AS course_title,
         sp.student_number,
         (u.given_name || ' ' || u.family_name) AS student_name,
         (SELECT COALESCE(SUM(pq.max_marks), 0) FROM paper_questions pq WHERE pq.paper_version_id = r.paper_version_id) AS paper_max_marks,
         (SELECT COALESCE(SUM(rm.marks_adjustment), 0) FROM result_moderations rm
           WHERE rm.result_id = r.id AND rm.adjustment_type = 'grace_marks') AS grace_marks
    FROM results r
    JOIN exam_sessions es ON es.id = r.exam_session_id
    JOIN courses c ON c.id = es.course_id
    JOIN student_profiles sp ON sp.user_id = r.student_user_id
    JOIN users u ON u.id = sp.user_id
`;

const listResults = async (
  { page, limit, examSessionId, courseOfferingId, studentUserId, status },
  { scopeStudentUserId = null, scopeInstructorUserId = null, onlyPublished = false } = {},
  client = pool
) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (examSessionId) {
    params.push(examSessionId);
    where.push(`r.exam_session_id = $${idx++}`);
  }
  if (courseOfferingId) {
    params.push(courseOfferingId);
    where.push(`r.course_offering_id = $${idx++}`);
  }
  if (studentUserId) {
    params.push(studentUserId);
    where.push(`r.student_user_id = $${idx++}`);
  }
  if (status) {
    params.push(status);
    where.push(`r.status = $${idx++}`);
  }
  if (onlyPublished) {
    where.push(`r.status = 'published'`);
  }
  if (scopeStudentUserId) {
    params.push(scopeStudentUserId);
    where.push(`r.student_user_id = $${idx++}`);
  }
  if (scopeInstructorUserId) {
    params.push(scopeInstructorUserId);
    where.push(
      `EXISTS (
         SELECT 1 FROM course_offering_instructors coi
          WHERE coi.course_offering_id = r.course_offering_id
            AND coi.instructor_user_id = $${idx++}
       )`
    );
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const count = await client.query(`SELECT COUNT(*)::int AS total FROM results r ${whereSql}`, params);
  const rows = await client.query(
    `${RESULT_SELECT} ${whereSql} ORDER BY r.updated_at DESC, r.id ASC LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapResult), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findResultById = async (id, client = pool) => {
  const res = await client.query(`${RESULT_SELECT} WHERE r.id = $1`, [id]);
  return res.rows[0] ? mapResult(res.rows[0]) : null;
};

const lockResultById = async (id, client) => {
  const res = await client.query(`SELECT * FROM results WHERE id = $1 FOR UPDATE`, [id]);
  return res.rows[0] || null;
};

const findResultBySessionAndEnrollment = async (examSessionId, enrollmentId, client = pool) => {
  const res = await client.query(
    `SELECT * FROM results WHERE exam_session_id = $1 AND enrollment_id = $2`,
    [examSessionId, enrollmentId]
  );
  return res.rows[0] || null;
};

/** Whether the user entered any of the result's current marks, or submitted it. */
const isResultMarker = async (result, userId, client = pool) => {
  const res = await client.query(
    `SELECT EXISTS (
              SELECT 1 FROM question_marks
               WHERE exam_session_id = $1 AND enrollment_id = $2 AND entered_by = $3
            )
            OR EXISTS (
              SELECT 1 FROM result_status_history
               WHERE result_id = $4 AND new_status = 'submitted' AND changed_by = $3
            ) AS is_marker`,
    [result.exam_session_id, result.enrollment_id, userId, result.id]
  );
  return res.rows[0].is_marker;
};

/** Grace marks already applied to a result, which are not part of its question marks. */
const listResultMarkers = async (result, client = pool) => {
  const res = await client.query(
    `SELECT DISTINCT entered_by AS user_id FROM question_marks
      WHERE exam_session_id = $1 AND enrollment_id = $2`,
    [result.exam_session_id, result.enrollment_id]
  );
  return res.rows.map((row) => row.user_id);
};

const countUnappliedGrace = async (resultIds, client = pool) => {
  const res = await client.query(
    `SELECT COUNT(*)::int AS total FROM grace_mark_requests
      WHERE result_id = ANY($1::uuid[]) AND status = 'approved'`,
    [resultIds]
  );
  return res.rows[0].total;
};

const sumAppliedGraceMarks = async (resultId, client = pool) => {
  const res = await client.query(
    `SELECT COALESCE(SUM(marks_adjustment), 0) AS total
       FROM result_moderations
      WHERE result_id = $1 AND adjustment_type = 'grace_marks'`,
    [resultId]
  );
  return Number(res.rows[0].total);
};

const insertResult = async (
  { examSessionId, courseOfferingId, paperVersionId, enrollmentId, studentUserId, totalMarks, grade },
  client
) => {
  const res = await client.query(
    `INSERT INTO results (
        exam_session_id, course_offering_id, paper_version_id,
        enrollment_id, student_user_id, total_marks, grade, status
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'draft')
     RETURNING id`,
    [examSessionId, courseOfferingId, paperVersionId, enrollmentId, studentUserId, totalMarks, grade]
  );
  return res.rows[0].id;
};

const updateResultTotals = async (id, { totalMarks, grade }, client) => {
  await client.query(`UPDATE results SET total_marks = $1, grade = $2 WHERE id = $3`, [
    totalMarks,
    grade,
    id,
  ]);
};

const updateResultStatus = async (id, { status, finalizedBy, finalizedAt, publishedBy, publishedAt }, client) => {
  await client.query(
    `UPDATE results
        SET status = $1,
            finalized_by = $2,
            finalized_at = $3,
            published_by = $4,
            published_at = $5
      WHERE id = $6`,
    [status, finalizedBy || null, finalizedAt || null, publishedBy || null, publishedAt || null, id]
  );
};

const createResultStatusHistory = async ({ resultId, previousStatus, newStatus, changedBy, reason }, client) => {
  await client.query(
    `INSERT INTO result_status_history (result_id, previous_status, new_status, changed_by, reason)
     VALUES ($1, $2, $3, $4, $5)`,
    [resultId, previousStatus, newStatus, changedBy, reason || null]
  );
};

const listResultStatusHistory = async (resultId, client = pool) => {
  const res = await client.query(
    `SELECT h.*, (u.given_name || ' ' || u.family_name) AS changed_by_name
       FROM result_status_history h
       LEFT JOIN users u ON u.id = h.changed_by
      WHERE h.result_id = $1
      ORDER BY h.changed_at DESC, h.id DESC`,
    [resultId]
  );
  return res.rows.map(mapStatusHistory);
};

const createResultModeration = async (
  { resultId, graceMarkRequestId = null, moderatorUserId, decision, adjustmentType = 'none', marksAdjustment = 0, comments = null },
  client
) => {
  const res = await client.query(
    `INSERT INTO result_moderations (
        result_id, grace_mark_request_id, moderator_user_id, decision,
        adjustment_type, marks_adjustment, comments
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [resultId, graceMarkRequestId, moderatorUserId, decision, adjustmentType, marksAdjustment, comments]
  );
  return mapResultModeration(res.rows[0]);
};

const listResultModerations = async (resultId, client = pool) => {
  const res = await client.query(
    `SELECT rm.*, (u.given_name || ' ' || u.family_name) AS moderator_name
       FROM result_moderations rm
       JOIN users u ON u.id = rm.moderator_user_id
      WHERE rm.result_id = $1
      ORDER BY rm.reviewed_at DESC`,
    [resultId]
  );
  return res.rows.map(mapResultModeration);
};

// ===========================================================================
// Grace Mark Requests & History
// ===========================================================================
const GRACE_SELECT = `
  SELECT g.*,
         r.exam_session_id, r.student_user_id,
         sp.student_number,
         c.course_code,
         (req_u.given_name || ' ' || req_u.family_name) AS requested_by_name,
         (dec_u.given_name || ' ' || dec_u.family_name) AS decided_by_name
    FROM grace_mark_requests g
    JOIN results r ON r.id = g.result_id
    JOIN exam_sessions es ON es.id = r.exam_session_id
    JOIN courses c ON c.id = es.course_id
    JOIN student_profiles sp ON sp.user_id = r.student_user_id
    JOIN users req_u ON req_u.id = g.requested_by
    LEFT JOIN users dec_u ON dec_u.id = g.decided_by
`;

const listGraceRequests = async ({ page, limit, resultId, status }, { scopeRequesterId = null } = {}, client = pool) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (resultId) {
    params.push(resultId);
    where.push(`g.result_id = $${idx++}`);
  }
  if (status) {
    params.push(status);
    where.push(`g.status = $${idx++}`);
  }
  if (scopeRequesterId) {
    params.push(scopeRequesterId);
    where.push(`g.requested_by = $${idx++}`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const count = await client.query(`SELECT COUNT(*)::int AS total FROM grace_mark_requests g ${whereSql}`, params);
  const rows = await client.query(
    `${GRACE_SELECT} ${whereSql} ORDER BY g.requested_at DESC, g.id ASC LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapGraceRequest), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findGraceRequestById = async (id, client = pool) => {
  const res = await client.query(`${GRACE_SELECT} WHERE g.id = $1`, [id]);
  return res.rows[0] ? mapGraceRequest(res.rows[0]) : null;
};

const lockGraceRequestById = async (id, client) => {
  const res = await client.query(`SELECT * FROM grace_mark_requests WHERE id = $1 FOR UPDATE`, [id]);
  return res.rows[0] || null;
};

const createGraceRequest = async ({ resultId, requestedBy, requestedAdjustment, reason }, client) => {
  const res = await client.query(
    `INSERT INTO grace_mark_requests (result_id, requested_by, requested_adjustment, reason, status)
     VALUES ($1, $2, $3, $4, 'requested')
     RETURNING id`,
    [resultId, requestedBy, requestedAdjustment, reason]
  );
  return res.rows[0].id;
};

const updateGraceRequest = async (id, { status, decidedBy = null, decidedAt = null, appliedAt = null, resolution = null }, client) => {
  await client.query(
    `UPDATE grace_mark_requests
        SET status = $1, decided_by = $2, decided_at = $3, applied_at = $4, resolution = $5
      WHERE id = $6`,
    [status, decidedBy, decidedAt, appliedAt, resolution, id]
  );
};

const createGraceHistory = async ({ graceMarkRequestId, previousStatus, newStatus, changedBy, reason }, client) => {
  await client.query(
    `INSERT INTO grace_mark_status_history (grace_mark_request_id, previous_status, new_status, changed_by, reason)
     VALUES ($1, $2, $3, $4, $5)`,
    [graceMarkRequestId, previousStatus, newStatus, changedBy, reason || null]
  );
};

const listGraceHistory = async (graceMarkRequestId, client = pool) => {
  const res = await client.query(
    `SELECT h.*, (u.given_name || ' ' || u.family_name) AS changed_by_name
       FROM grace_mark_status_history h
       LEFT JOIN users u ON u.id = h.changed_by
      WHERE h.grace_mark_request_id = $1
      ORDER BY h.changed_at DESC, h.id DESC`,
    [graceMarkRequestId]
  );
  return res.rows.map(mapStatusHistory);
};

// ===========================================================================
// Rechecking / Re-evaluation Requests & History
// ===========================================================================
const RECHECK_SELECT = `
  SELECT rc.*,
         r.exam_session_id,
         c.course_code,
         sp.student_number,
         (stu.given_name || ' ' || stu.family_name) AS student_name,
         (dec_u.given_name || ' ' || dec_u.family_name) AS decided_by_name
    FROM rechecking_requests rc
    JOIN results r ON r.id = rc.result_id
    JOIN exam_sessions es ON es.id = r.exam_session_id
    JOIN courses c ON c.id = es.course_id
    JOIN student_profiles sp ON sp.user_id = rc.student_user_id
    JOIN users stu ON stu.id = rc.student_user_id
    LEFT JOIN users dec_u ON dec_u.id = rc.decided_by
`;

const listRecheckingRequests = async (
  { page, limit, resultId, status },
  { scopeStudentUserId = null, scopeInstructorUserId = null } = {},
  client = pool
) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (resultId) {
    params.push(resultId);
    where.push(`rc.result_id = $${idx++}`);
  }
  if (status) {
    params.push(status);
    where.push(`rc.status = $${idx++}`);
  }
  if (scopeStudentUserId) {
    params.push(scopeStudentUserId);
    where.push(`rc.student_user_id = $${idx++}`);
  } else if (scopeInstructorUserId) {
    params.push(scopeInstructorUserId);
    where.push(
      `EXISTS (
         SELECT 1 FROM results r_i
         JOIN course_offering_instructors coi ON coi.course_offering_id = r_i.course_offering_id
          WHERE r_i.id = rc.result_id AND coi.instructor_user_id = $${idx++}
       )`
    );
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const count = await client.query(`SELECT COUNT(*)::int AS total FROM rechecking_requests rc ${whereSql}`, params);
  const rows = await client.query(
    `${RECHECK_SELECT} ${whereSql} ORDER BY rc.requested_at DESC, rc.id ASC LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapRecheckingRequest), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findRecheckingRequestById = async (id, client = pool) => {
  const res = await client.query(`${RECHECK_SELECT} WHERE rc.id = $1`, [id]);
  return res.rows[0] ? mapRecheckingRequest(res.rows[0]) : null;
};

const lockRecheckingRequestById = async (id, client) => {
  const res = await client.query(`SELECT * FROM rechecking_requests WHERE id = $1 FOR UPDATE`, [id]);
  return res.rows[0] || null;
};

const getNextRecheckingNumber = async (resultId, client) => {
  const res = await client.query(
    `SELECT COALESCE(MAX(request_number), 0)::int + 1 AS next_num FROM rechecking_requests WHERE result_id = $1`,
    [resultId]
  );
  return res.rows[0].next_num;
};

const createRecheckingRequest = async ({ resultId, studentUserId, requestNumber, reason }, client) => {
  const res = await client.query(
    `INSERT INTO rechecking_requests (result_id, student_user_id, request_number, reason, status)
     VALUES ($1, $2, $3, $4, 'requested')
     RETURNING id`,
    [resultId, studentUserId, requestNumber, reason]
  );
  return res.rows[0].id;
};

const updateRecheckingRequest = async (id, { status, decidedBy = null, decidedAt = null, resolution = null }, client) => {
  await client.query(
    `UPDATE rechecking_requests
        SET status = $1, decided_by = $2, decided_at = $3, resolution = $4
      WHERE id = $5`,
    [status, decidedBy, decidedAt, resolution, id]
  );
};

const createRecheckingHistory = async ({ recheckingRequestId, previousStatus, newStatus, changedBy, reason }, client) => {
  await client.query(
    `INSERT INTO rechecking_status_history (rechecking_request_id, previous_status, new_status, changed_by, reason)
     VALUES ($1, $2, $3, $4, $5)`,
    [recheckingRequestId, previousStatus, newStatus, changedBy, reason || null]
  );
};

const listRecheckingHistory = async (recheckingRequestId, client = pool) => {
  const res = await client.query(
    `SELECT h.*, (u.given_name || ' ' || u.family_name) AS changed_by_name
       FROM rechecking_status_history h
       LEFT JOIN users u ON u.id = h.changed_by
      WHERE h.rechecking_request_id = $1
      ORDER BY h.changed_at DESC, h.id DESC`,
    [recheckingRequestId]
  );
  return res.rows.map(mapStatusHistory);
};

// ===========================================================================
// Session Statistics & CLO Attainment
// ===========================================================================
const getSessionStatisticsRows = async (examSessionId, client = pool) => {
  const resultsRes = await client.query(
    `SELECT total_marks, grade, status FROM results WHERE exam_session_id = $1 ORDER BY total_marks ASC`,
    [examSessionId]
  );
  const questionStatsRes = await client.query(
    `SELECT pq.id AS paper_question_id,
            pq.display_order,
            pq.max_marks,
            qv.difficulty,
            COUNT(qm.id)::int AS graded_count,
            COALESCE(AVG(qm.marks_awarded), 0) AS avg_marks
       FROM paper_questions pq
       JOIN exam_sessions es ON es.paper_version_id = pq.paper_version_id
       JOIN question_versions qv ON qv.id = pq.question_version_id
       LEFT JOIN question_marks qm ON qm.exam_session_id = es.id AND qm.paper_question_id = pq.id
      WHERE es.id = $1
      GROUP BY pq.id, pq.display_order, pq.max_marks, qv.difficulty
      ORDER BY pq.display_order ASC`,
    [examSessionId]
  );
  const cloStatsRes = await client.query(
    `SELECT o.id AS outcome_id,
            o.outcome_code,
            o.description,
            COUNT(qm.id)::int AS graded_responses,
            COALESCE(SUM(qm.marks_awarded), 0) AS total_awarded,
            COALESCE(SUM(pq.max_marks), 0) AS total_possible
       FROM exam_sessions es
       JOIN paper_questions pq ON pq.paper_version_id = es.paper_version_id
       JOIN question_version_outcomes qvo ON qvo.question_version_id = pq.question_version_id
       JOIN course_learning_outcomes o ON o.id = qvo.outcome_id
       JOIN question_marks qm ON qm.exam_session_id = es.id AND qm.paper_question_id = pq.id
      WHERE es.id = $1
      GROUP BY o.id, o.outcome_code, o.description
      ORDER BY o.outcome_code ASC`,
    [examSessionId]
  );

  const topicStatsRes = await client.query(
    `SELECT t.id AS topic_id,
            t.name,
            COUNT(qm.id)::int AS graded_responses,
            COALESCE(SUM(qm.marks_awarded), 0) AS total_awarded,
            COALESCE(SUM(pq.max_marks), 0) AS total_possible
       FROM exam_sessions es
       JOIN paper_questions pq ON pq.paper_version_id = es.paper_version_id
       JOIN question_version_topics qvt ON qvt.question_version_id = pq.question_version_id
       JOIN topics t ON t.id = qvt.topic_id
       JOIN question_marks qm ON qm.exam_session_id = es.id AND qm.paper_question_id = pq.id
      WHERE es.id = $1
      GROUP BY t.id, t.name
      ORDER BY t.name ASC`,
    [examSessionId]
  );

  return {
    results: resultsRes.rows,
    questionStats: questionStatsRes.rows,
    cloStats: cloStatsRes.rows,
    topicStats: topicStatsRes.rows,
  };
};

module.exports = {
  findSessionContext,
  isInstructorAssignedToOffering,
  findEnrollment,
  findActiveEnrollmentsForOffering,
  getPaperMaxMarks,
  // Marks
  listSessionMarks,
  findQuestionMarkById,
  upsertQuestionMarkWithHistory,
  listMarkHistory,
  sumMarksForEnrollment,
  // Results
  listResults,
  findResultById,
  lockResultById,
  findResultBySessionAndEnrollment,
  isResultMarker,
  listResultMarkers,
  countUnappliedGrace,
  sumAppliedGraceMarks,
  insertResult,
  updateResultTotals,
  updateResultStatus,
  createResultStatusHistory,
  listResultStatusHistory,
  createResultModeration,
  listResultModerations,
  // Grace marks
  listGraceRequests,
  findGraceRequestById,
  lockGraceRequestById,
  createGraceRequest,
  updateGraceRequest,
  createGraceHistory,
  listGraceHistory,
  // Rechecking
  listRecheckingRequests,
  findRecheckingRequestById,
  lockRecheckingRequestById,
  getNextRecheckingNumber,
  createRecheckingRequest,
  updateRecheckingRequest,
  createRecheckingHistory,
  listRecheckingHistory,
  // Analytics
  getSessionStatisticsRows,
};
