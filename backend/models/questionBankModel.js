const pool = require('../config/db');

const buildMeta = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});

const buildUpdateSet = (fields, fieldMap) => {
  const setClauses = [];
  const params = [];
  let idx = 1;
  for (const [key, column] of Object.entries(fieldMap)) {
    if (fields[key] !== undefined) {
      setClauses.push(`${column} = $${idx++}`);
      params.push(fields[key]);
    }
  }
  return { setClauses, params, nextIdx: idx };
};

// Helper: check if instructor is assigned to any course offering of courseId
const isInstructorAssignedToCourse = async (courseId, instructorUserId, client = pool) => {
  const res = await client.query(
    `SELECT 1
       FROM course_offering_instructors coi
       JOIN course_offerings co ON co.id = coi.course_offering_id
      WHERE co.course_id = $1
        AND coi.instructor_user_id = $2
      LIMIT 1`,
    [courseId, instructorUserId]
  );
  return res.rowCount > 0;
};

const findCourseById = async (id, client = pool) => {
  const res = await client.query(`SELECT id, course_code, title, department_id, status FROM courses WHERE id = $1`, [id]);
  return res.rows[0] || null;
};

// ===========================================================================
// Mappers
// ===========================================================================
const mapTopic = (r) => ({
  id: r.id,
  courseId: r.course_id,
  courseCode: r.course_code || null,
  courseTitle: r.course_title || null,
  name: r.name,
  createdAt: r.created_at,
});

const mapOutcome = (r) => ({
  id: r.id,
  courseId: r.course_id,
  courseCode: r.course_code || null,
  courseTitle: r.course_title || null,
  outcomeCode: r.outcome_code,
  description: r.description,
  createdAt: r.created_at,
});

const mapQuestion = (r) => ({
  id: r.id,
  courseId: r.course_id,
  courseCode: r.course_code || null,
  courseTitle: r.course_title || null,
  createdBy: r.created_by,
  status: r.status,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  ...(r.version_count !== undefined ? { versionCount: Number(r.version_count) } : {}),
  ...(r.latest_version_number !== undefined ? { latestVersionNumber: r.latest_version_number } : {}),
  ...(r.latest_version_status !== undefined ? { latestVersionStatus: r.latest_version_status } : {}),
});

const mapQuestionVersion = (r) => ({
  id: r.id,
  questionId: r.question_id,
  courseId: r.course_id,
  versionNumber: r.version_number,
  questionType: r.question_type,
  difficulty: r.difficulty,
  prompt: r.prompt,
  answerKey: r.answer_key,
  markingGuidance: r.marking_guidance,
  defaultMarks: Number(r.default_marks),
  status: r.status,
  createdBy: r.created_by,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapOption = (r) => ({
  id: r.id,
  questionVersionId: r.question_version_id,
  optionLabel: r.option_label,
  optionText: r.option_text,
  isCorrect: r.is_correct,
  createdAt: r.created_at,
});

const mapPaper = (r) => ({
  id: r.id,
  courseId: r.course_id,
  courseCode: r.course_code || null,
  courseTitle: r.course_title || null,
  title: r.title,
  createdBy: r.created_by,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  ...(r.version_count !== undefined ? { versionCount: Number(r.version_count) } : {}),
  ...(r.latest_version_status !== undefined ? { latestVersionStatus: r.latest_version_status } : {}),
});

const mapPaperVersion = (r) => ({
  id: r.id,
  paperId: r.paper_id,
  paperTitle: r.paper_title || null,
  courseId: r.course_id,
  courseCode: r.course_code || null,
  versionNumber: r.version_number,
  status: r.status,
  createdBy: r.created_by,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  ...(r.question_count !== undefined ? { questionCount: Number(r.question_count) } : {}),
  ...(r.total_marks !== undefined ? { totalMarks: Number(r.total_marks) } : {}),
});

const mapPaperQuestion = (r) => ({
  id: r.id,
  paperVersionId: r.paper_version_id,
  courseId: r.course_id,
  questionVersionId: r.question_version_id,
  questionId: r.question_id || null,
  versionNumber: r.version_number || null,
  questionType: r.question_type || null,
  difficulty: r.difficulty || null,
  prompt: r.prompt || null,
  displayOrder: r.display_order,
  maxMarks: Number(r.max_marks),
  createdAt: r.created_at,
});

const mapModerationReview = (r) => ({
  id: r.id,
  paperVersionId: r.paper_version_id,
  moderatorUserId: r.moderator_user_id,
  moderatorName: r.moderator_name || null,
  moderatorEmail: r.moderator_email || null,
  decision: r.decision,
  comments: r.comments,
  reviewedAt: r.reviewed_at,
});

const mapStatusHistory = (r) => ({
  id: r.id,
  paperVersionId: r.paper_version_id,
  previousStatus: r.previous_status,
  newStatus: r.new_status,
  changedBy: r.changed_by,
  changedByName: r.changed_by_name || null,
  reason: r.reason,
  changedAt: r.changed_at,
});

// ===========================================================================
// Topics
// ===========================================================================
const listTopics = async ({ page, limit, search, courseId }, scopeInstructorId = null, client = pool) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (courseId) {
    params.push(courseId);
    where.push(`t.course_id = $${idx++}`);
  }
  if (search) {
    params.push(`%${search}%`);
    where.push(`(t.name ILIKE $${idx} OR c.course_code ILIKE $${idx})`);
    idx += 1;
  }
  if (scopeInstructorId) {
    params.push(scopeInstructorId);
    where.push(
      `EXISTS (
         SELECT 1 FROM course_offerings co
         JOIN course_offering_instructors coi ON coi.course_offering_id = co.id
         WHERE co.course_id = t.course_id AND coi.instructor_user_id = $${idx++}
       )`
    );
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const count = await client.query(
    `SELECT COUNT(*)::int AS total FROM topics t JOIN courses c ON c.id = t.course_id ${whereSql}`,
    params
  );
  const rows = await client.query(
    `SELECT t.*, c.course_code, c.title AS course_title
       FROM topics t
       JOIN courses c ON c.id = t.course_id
     ${whereSql}
      ORDER BY c.course_code ASC, t.name ASC
      LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapTopic), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findTopicById = async (id, client = pool) => {
  const res = await client.query(
    `SELECT t.*, c.course_code, c.title AS course_title
       FROM topics t
       JOIN courses c ON c.id = t.course_id
      WHERE t.id = $1`,
    [id]
  );
  return res.rows[0] ? mapTopic(res.rows[0]) : null;
};

const createTopic = async ({ courseId, name }, client = pool) => {
  const res = await client.query(
    `INSERT INTO topics (course_id, name) VALUES ($1, $2) RETURNING id`,
    [courseId, name]
  );
  return findTopicById(res.rows[0].id, client);
};

const updateTopic = async (id, { name }, client = pool) => {
  const res = await client.query(`UPDATE topics SET name = $1 WHERE id = $2 RETURNING id`, [name, id]);
  return res.rows[0] ? findTopicById(res.rows[0].id, client) : null;
};

const deleteTopic = async (id, client = pool) => {
  const res = await client.query(`DELETE FROM topics WHERE id = $1 RETURNING id`, [id]);
  return res.rowCount > 0;
};

// ===========================================================================
// Course Learning Outcomes
// ===========================================================================
const listOutcomes = async ({ page, limit, search, courseId }, scopeInstructorId = null, client = pool) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (courseId) {
    params.push(courseId);
    where.push(`o.course_id = $${idx++}`);
  }
  if (search) {
    params.push(`%${search}%`);
    where.push(`(o.outcome_code ILIKE $${idx} OR o.description ILIKE $${idx})`);
    idx += 1;
  }
  if (scopeInstructorId) {
    params.push(scopeInstructorId);
    where.push(
      `EXISTS (
         SELECT 1 FROM course_offerings co
         JOIN course_offering_instructors coi ON coi.course_offering_id = co.id
         WHERE co.course_id = o.course_id AND coi.instructor_user_id = $${idx++}
       )`
    );
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const count = await client.query(
    `SELECT COUNT(*)::int AS total FROM course_learning_outcomes o ${whereSql}`,
    params
  );
  const rows = await client.query(
    `SELECT o.*, c.course_code, c.title AS course_title
       FROM course_learning_outcomes o
       JOIN courses c ON c.id = o.course_id
     ${whereSql}
      ORDER BY c.course_code ASC, o.outcome_code ASC
      LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapOutcome), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findOutcomeById = async (id, client = pool) => {
  const res = await client.query(
    `SELECT o.*, c.course_code, c.title AS course_title
       FROM course_learning_outcomes o
       JOIN courses c ON c.id = o.course_id
      WHERE o.id = $1`,
    [id]
  );
  return res.rows[0] ? mapOutcome(res.rows[0]) : null;
};

const createOutcome = async ({ courseId, outcomeCode, description }, client = pool) => {
  const res = await client.query(
    `INSERT INTO course_learning_outcomes (course_id, outcome_code, description)
     VALUES ($1, $2, $3) RETURNING id`,
    [courseId, outcomeCode, description]
  );
  return findOutcomeById(res.rows[0].id, client);
};

const updateOutcome = async (id, fields, client = pool) => {
  const { setClauses, params, nextIdx } = buildUpdateSet(fields, {
    outcomeCode: 'outcome_code',
    description: 'description',
  });
  if (!setClauses.length) return null;
  const res = await client.query(
    `UPDATE course_learning_outcomes SET ${setClauses.join(', ')} WHERE id = $${nextIdx} RETURNING id`,
    [...params, id]
  );
  return res.rows[0] ? findOutcomeById(res.rows[0].id, client) : null;
};

const deleteOutcome = async (id, client = pool) => {
  const res = await client.query(`DELETE FROM course_learning_outcomes WHERE id = $1 RETURNING id`, [id]);
  return res.rowCount > 0;
};

// ===========================================================================
// Questions, Versions, Options, Topic & Outcome Mappings
// ===========================================================================
const listQuestions = async (
  { page, limit, search, courseId, status, questionType, difficulty, versionStatus, topicId, outcomeId },
  scopeInstructorId = null,
  client = pool
) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (courseId) {
    params.push(courseId);
    where.push(`q.course_id = $${idx++}`);
  }
  if (status) {
    params.push(status);
    where.push(`q.status = $${idx++}`);
  }
  if (search || questionType || difficulty || versionStatus || topicId || outcomeId) {
    const vConds = ['qv_f.question_id = q.id'];
    if (search) {
      params.push(`%${search}%`);
      vConds.push(`qv_f.prompt ILIKE $${idx++}`);
    }
    if (questionType) {
      params.push(questionType);
      vConds.push(`qv_f.question_type = $${idx++}`);
    }
    if (difficulty) {
      params.push(difficulty);
      vConds.push(`qv_f.difficulty = $${idx++}`);
    }
    if (versionStatus) {
      params.push(versionStatus);
      vConds.push(`qv_f.status = $${idx++}`);
    }
    if (topicId) {
      params.push(topicId);
      vConds.push(
        `EXISTS (SELECT 1 FROM question_version_topics qvt WHERE qvt.question_version_id = qv_f.id AND qvt.topic_id = $${idx++})`
      );
    }
    if (outcomeId) {
      params.push(outcomeId);
      vConds.push(
        `EXISTS (SELECT 1 FROM question_version_outcomes qvo WHERE qvo.question_version_id = qv_f.id AND qvo.outcome_id = $${idx++})`
      );
    }
    where.push(`EXISTS (SELECT 1 FROM question_versions qv_f WHERE ${vConds.join(' AND ')})`);
  }
  if (scopeInstructorId) {
    params.push(scopeInstructorId);
    const pIdx = idx++;
    where.push(
      `(q.created_by = $${pIdx} OR EXISTS (
          SELECT 1 FROM course_offerings co
          JOIN course_offering_instructors coi ON coi.course_offering_id = co.id
          WHERE co.course_id = q.course_id AND coi.instructor_user_id = $${pIdx}
        ))`
    );
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const count = await client.query(`SELECT COUNT(*)::int AS total FROM questions q ${whereSql}`, params);
  const rows = await client.query(
    `SELECT q.*, c.course_code, c.title AS course_title,
            (SELECT COUNT(*)::int FROM question_versions qv WHERE qv.question_id = q.id) AS version_count,
            lv.version_number AS latest_version_number,
            lv.status AS latest_version_status
       FROM questions q
       JOIN courses c ON c.id = q.course_id
       LEFT JOIN LATERAL (
         SELECT version_number, status
           FROM question_versions
          WHERE question_id = q.id
          ORDER BY version_number DESC
          LIMIT 1
       ) lv ON true
     ${whereSql}
      ORDER BY q.created_at DESC, q.id ASC
      LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapQuestion), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findQuestionById = async (id, client = pool) => {
  const res = await client.query(
    `SELECT q.*, c.course_code, c.title AS course_title
       FROM questions q
       JOIN courses c ON c.id = q.course_id
      WHERE q.id = $1`,
    [id]
  );
  return res.rows[0] ? mapQuestion(res.rows[0]) : null;
};

const createQuestion = async ({ courseId, createdBy }, client = pool) => {
  const res = await client.query(
    `INSERT INTO questions (course_id, created_by) VALUES ($1, $2) RETURNING id`,
    [courseId, createdBy]
  );
  return findQuestionById(res.rows[0].id, client);
};

const updateQuestionStatus = async (id, status, client = pool) => {
  const res = await client.query(
    `UPDATE questions SET status = $1 WHERE id = $2 RETURNING id`,
    [status, id]
  );
  return res.rows[0] ? findQuestionById(res.rows[0].id, client) : null;
};

const getNextQuestionVersionNumber = async (questionId, client = pool) => {
  const res = await client.query(
    `SELECT COALESCE(MAX(version_number), 0)::int + 1 AS next_version
       FROM question_versions
      WHERE question_id = $1`,
    [questionId]
  );
  return res.rows[0].next_version;
};

const findQuestionVersionById = async (id, client = pool) => {
  const res = await client.query(`SELECT * FROM question_versions WHERE id = $1`, [id]);
  if (!res.rows[0]) return null;
  const version = mapQuestionVersion(res.rows[0]);

  const optionsRes = await client.query(
    `SELECT * FROM question_options WHERE question_version_id = $1 ORDER BY option_label ASC`,
    [id]
  );
  const topicsRes = await client.query(
    `SELECT t.id, t.course_id, t.name, t.created_at
       FROM question_version_topics qvt
       JOIN topics t ON t.id = qvt.topic_id
      WHERE qvt.question_version_id = $1
      ORDER BY t.name ASC`,
    [id]
  );
  const outcomesRes = await client.query(
    `SELECT o.id, o.course_id, o.outcome_code, o.description, o.created_at
       FROM question_version_outcomes qvo
       JOIN course_learning_outcomes o ON o.id = qvo.outcome_id
      WHERE qvo.question_version_id = $1
      ORDER BY o.outcome_code ASC`,
    [id]
  );

  return {
    ...version,
    options: optionsRes.rows.map(mapOption),
    topics: topicsRes.rows.map(mapTopic),
    outcomes: outcomesRes.rows.map(mapOutcome),
  };
};

const listQuestionVersions = async (questionId, client = pool) => {
  const res = await client.query(
    `SELECT * FROM question_versions WHERE question_id = $1 ORDER BY version_number DESC`,
    [questionId]
  );
  return res.rows.map(mapQuestionVersion);
};

const createQuestionVersion = async (
  { questionId, courseId, versionNumber, questionType, difficulty, prompt, answerKey, markingGuidance, defaultMarks, createdBy },
  client = pool
) => {
  const res = await client.query(
    `INSERT INTO question_versions (
        question_id, course_id, version_number, question_type, difficulty,
        prompt, answer_key, marking_guidance, default_marks, status, created_by
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'draft', $10)
     RETURNING id`,
    [questionId, courseId, versionNumber, questionType, difficulty, prompt, answerKey, markingGuidance, defaultMarks, createdBy]
  );
  return res.rows[0].id;
};

const updateQuestionVersion = async (id, fields, client = pool) => {
  const { setClauses, params, nextIdx } = buildUpdateSet(fields, {
    questionType: 'question_type',
    difficulty: 'difficulty',
    prompt: 'prompt',
    answerKey: 'answer_key',
    markingGuidance: 'marking_guidance',
    defaultMarks: 'default_marks',
    status: 'status',
  });
  if (!setClauses.length) return null;
  const res = await client.query(
    `UPDATE question_versions SET ${setClauses.join(', ')} WHERE id = $${nextIdx} RETURNING id`,
    [...params, id]
  );
  return res.rows[0] ? res.rows[0].id : null;
};

const deleteQuestionVersion = async (id, client = pool) => {
  const res = await client.query(`DELETE FROM question_versions WHERE id = $1 RETURNING id`, [id]);
  return res.rowCount > 0;
};

const createOption = async (questionVersionId, { optionLabel, optionText, isCorrect }, client = pool) => {
  const res = await client.query(
    `INSERT INTO question_options (question_version_id, option_label, option_text, is_correct)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [questionVersionId, optionLabel, optionText, Boolean(isCorrect)]
  );
  return mapOption(res.rows[0]);
};

const findOptionById = async (optionId, questionVersionId, client = pool) => {
  const res = await client.query(
    `SELECT * FROM question_options WHERE id = $1 AND question_version_id = $2`,
    [optionId, questionVersionId]
  );
  return res.rows[0] ? mapOption(res.rows[0]) : null;
};

const updateOption = async (optionId, questionVersionId, fields, client = pool) => {
  const { setClauses, params, nextIdx } = buildUpdateSet(fields, {
    optionLabel: 'option_label',
    optionText: 'option_text',
    isCorrect: 'is_correct',
  });
  if (!setClauses.length) return null;
  const res = await client.query(
    `UPDATE question_options SET ${setClauses.join(', ')}
      WHERE id = $${nextIdx} AND question_version_id = $${nextIdx + 1}
      RETURNING *`,
    [...params, optionId, questionVersionId]
  );
  return res.rows[0] ? mapOption(res.rows[0]) : null;
};

const deleteOption = async (optionId, questionVersionId, client = pool) => {
  const res = await client.query(
    `DELETE FROM question_options WHERE id = $1 AND question_version_id = $2 RETURNING id`,
    [optionId, questionVersionId]
  );
  return res.rowCount > 0;
};

const addQuestionVersionTopic = async (questionVersionId, courseId, topicId, client = pool) => {
  await client.query(
    `INSERT INTO question_version_topics (question_version_id, course_id, topic_id)
     VALUES ($1, $2, $3)`,
    [questionVersionId, courseId, topicId]
  );
};

const removeQuestionVersionTopic = async (questionVersionId, topicId, client = pool) => {
  const res = await client.query(
    `DELETE FROM question_version_topics WHERE question_version_id = $1 AND topic_id = $2 RETURNING topic_id`,
    [questionVersionId, topicId]
  );
  return res.rowCount > 0;
};

const addQuestionVersionOutcome = async (questionVersionId, courseId, outcomeId, client = pool) => {
  await client.query(
    `INSERT INTO question_version_outcomes (question_version_id, course_id, outcome_id)
     VALUES ($1, $2, $3)`,
    [questionVersionId, courseId, outcomeId]
  );
};

const removeQuestionVersionOutcome = async (questionVersionId, outcomeId, client = pool) => {
  const res = await client.query(
    `DELETE FROM question_version_outcomes WHERE question_version_id = $1 AND outcome_id = $2 RETURNING outcome_id`,
    [questionVersionId, outcomeId]
  );
  return res.rowCount > 0;
};

// ===========================================================================
// Papers, Paper Versions, Paper Questions, Moderation & History
// ===========================================================================
const listPapers = async (
  { page, limit, search, courseId, status },
  { scopeInstructorId = null, onlyApprovedOrReleased = false } = {},
  client = pool
) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (courseId) {
    params.push(courseId);
    where.push(`p.course_id = $${idx++}`);
  }
  if (search) {
    params.push(`%${search}%`);
    where.push(`(p.title ILIKE $${idx} OR c.course_code ILIKE $${idx})`);
    idx += 1;
  }
  if (status) {
    params.push(status);
    where.push(`EXISTS (SELECT 1 FROM paper_versions pv_s WHERE pv_s.paper_id = p.id AND pv_s.status = $${idx++})`);
  }
  if (onlyApprovedOrReleased) {
    where.push(
      `EXISTS (SELECT 1 FROM paper_versions pv_r WHERE pv_r.paper_id = p.id AND pv_r.status IN ('approved', 'released'))`
    );
  }
  if (scopeInstructorId) {
    params.push(scopeInstructorId);
    const pIdx = idx++;
    where.push(
      `(p.created_by = $${pIdx} OR EXISTS (
          SELECT 1 FROM course_offerings co
          JOIN course_offering_instructors coi ON coi.course_offering_id = co.id
          WHERE co.course_id = p.course_id AND coi.instructor_user_id = $${pIdx}
        ))`
    );
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const count = await client.query(
    `SELECT COUNT(*)::int AS total FROM papers p JOIN courses c ON c.id = p.course_id ${whereSql}`,
    params
  );
  const rows = await client.query(
    `SELECT p.*, c.course_code, c.title AS course_title,
            (SELECT COUNT(*)::int FROM paper_versions pv WHERE pv.paper_id = p.id) AS version_count,
            lv.status AS latest_version_status
       FROM papers p
       JOIN courses c ON c.id = p.course_id
       LEFT JOIN LATERAL (
         SELECT status FROM paper_versions WHERE paper_id = p.id ORDER BY version_number DESC LIMIT 1
       ) lv ON true
     ${whereSql}
      ORDER BY p.created_at DESC, p.id ASC
      LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapPaper), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findPaperById = async (id, client = pool) => {
  const res = await client.query(
    `SELECT p.*, c.course_code, c.title AS course_title
       FROM papers p
       JOIN courses c ON c.id = p.course_id
      WHERE p.id = $1`,
    [id]
  );
  return res.rows[0] ? mapPaper(res.rows[0]) : null;
};

const createPaper = async ({ courseId, title, createdBy }, client = pool) => {
  const res = await client.query(
    `INSERT INTO papers (course_id, title, created_by) VALUES ($1, $2, $3) RETURNING id`,
    [courseId, title, createdBy]
  );
  return findPaperById(res.rows[0].id, client);
};

const updatePaperTitle = async (id, title, client = pool) => {
  const res = await client.query(`UPDATE papers SET title = $1 WHERE id = $2 RETURNING id`, [title, id]);
  return res.rows[0] ? findPaperById(res.rows[0].id, client) : null;
};

const getNextPaperVersionNumber = async (paperId, client = pool) => {
  const res = await client.query(
    `SELECT COALESCE(MAX(version_number), 0)::int + 1 AS next_version
       FROM paper_versions
      WHERE paper_id = $1`,
    [paperId]
  );
  return res.rows[0].next_version;
};

const listPaperVersions = async (paperId, { onlyApprovedOrReleased = false } = {}, client = pool) => {
  const params = [paperId];
  const extraWhere = onlyApprovedOrReleased ? `AND pv.status IN ('approved', 'released')` : '';
  const res = await client.query(
    `SELECT pv.*, p.title AS paper_title, c.course_code,
            (SELECT COUNT(*)::int FROM paper_questions pq WHERE pq.paper_version_id = pv.id) AS question_count,
            (SELECT COALESCE(SUM(pq.max_marks), 0) FROM paper_questions pq WHERE pq.paper_version_id = pv.id) AS total_marks
       FROM paper_versions pv
       JOIN papers p ON p.id = pv.paper_id
       JOIN courses c ON c.id = pv.course_id
      WHERE pv.paper_id = $1 ${extraWhere}
      ORDER BY pv.version_number DESC`,
    params
  );
  return res.rows.map(mapPaperVersion);
};

const findPaperVersionById = async (id, client = pool) => {
  const res = await client.query(
    `SELECT pv.*, p.title AS paper_title, c.course_code,
            (SELECT COUNT(*)::int FROM paper_questions pq WHERE pq.paper_version_id = pv.id) AS question_count,
            (SELECT COALESCE(SUM(pq.max_marks), 0) FROM paper_questions pq WHERE pq.paper_version_id = pv.id) AS total_marks
       FROM paper_versions pv
       JOIN papers p ON p.id = pv.paper_id
       JOIN courses c ON c.id = pv.course_id
      WHERE pv.id = $1`,
    [id]
  );
  return res.rows[0] ? mapPaperVersion(res.rows[0]) : null;
};

const createPaperVersion = async ({ paperId, courseId, versionNumber, createdBy }, client = pool) => {
  const res = await client.query(
    `INSERT INTO paper_versions (paper_id, course_id, version_number, status, created_by)
     VALUES ($1, $2, $3, 'draft', $4)
     RETURNING id`,
    [paperId, courseId, versionNumber, createdBy]
  );
  return res.rows[0].id;
};

const updatePaperVersionStatus = async (id, status, client = pool) => {
  const res = await client.query(
    `UPDATE paper_versions SET status = $1 WHERE id = $2 RETURNING id`,
    [status, id]
  );
  return res.rows[0] ? res.rows[0].id : null;
};

const deletePaperVersion = async (id, client = pool) => {
  const res = await client.query(`DELETE FROM paper_versions WHERE id = $1 RETURNING id`, [id]);
  return res.rowCount > 0;
};

const listPaperQuestions = async (paperVersionId, client = pool) => {
  const res = await client.query(
    `SELECT pq.*, qv.question_id, qv.version_number, qv.question_type, qv.difficulty, qv.prompt
       FROM paper_questions pq
       JOIN question_versions qv ON qv.id = pq.question_version_id
      WHERE pq.paper_version_id = $1
      ORDER BY pq.display_order ASC`,
    [paperVersionId]
  );
  return res.rows.map(mapPaperQuestion);
};

const listPrintableQuestions = async (paperVersionId, client = pool) => {
  const res = await client.query(
    `SELECT pq.*, qv.question_id, qv.version_number, qv.question_type, qv.difficulty, qv.prompt,
            qv.answer_key, qv.marking_guidance
       FROM paper_questions pq
       JOIN question_versions qv ON qv.id = pq.question_version_id
      WHERE pq.paper_version_id = $1
      ORDER BY pq.display_order ASC`,
    [paperVersionId]
  );
  const optionsRes = await client.query(
    `SELECT qo.*
       FROM question_options qo
       JOIN paper_questions pq ON pq.question_version_id = qo.question_version_id
      WHERE pq.paper_version_id = $1
      ORDER BY qo.option_label ASC`,
    [paperVersionId]
  );
  const options = optionsRes.rows.map(mapOption);
  return res.rows.map((row) => ({
    ...mapPaperQuestion(row),
    answerKey: row.answer_key,
    markingGuidance: row.marking_guidance,
    options: options.filter((option) => option.questionVersionId === row.question_version_id),
  }));
};

/** The newest approved version of random active questions; see addRandomQuestions. */
const pickRandomApprovedVersions = async (
  { courseId, usedQuestionIds, topicId, difficulty, questionType, count },
  client = pool
) => {
  const res = await client.query(
    `SELECT v.*
       FROM (
         SELECT DISTINCT ON (qv.question_id) qv.*
           FROM question_versions qv
           JOIN questions q ON q.id = qv.question_id
          WHERE qv.course_id = $1 AND qv.status = 'approved' AND q.status = 'active'
            AND NOT (qv.question_id = ANY($2::uuid[]))
          ORDER BY qv.question_id, qv.version_number DESC
       ) v
      WHERE ($3::text IS NULL OR v.difficulty = $3)
        AND ($4::text IS NULL OR v.question_type = $4)
        AND ($5::uuid IS NULL OR EXISTS (
              SELECT 1 FROM question_version_topics t
               WHERE t.question_version_id = v.id AND t.topic_id = $5))
      ORDER BY random()
      LIMIT $6`,
    [courseId, usedQuestionIds, difficulty, questionType, topicId, count]
  );
  return res.rows.map(mapQuestionVersion);
};

const listQuestionUsage = async (questionId, client = pool) => {
  const res = await client.query(
    `SELECT pq.id, pq.max_marks, pv.version_number AS paper_version_number, pv.status,
            p.id AS paper_id, p.title, qv.version_number AS question_version_number,
            (SELECT COUNT(*)::int FROM exam_sessions es
              WHERE es.paper_version_id = pv.id AND es.status <> 'cancelled') AS exam_count
       FROM paper_questions pq
       JOIN question_versions qv ON qv.id = pq.question_version_id
       JOIN paper_versions pv ON pv.id = pq.paper_version_id
       JOIN papers p ON p.id = pv.paper_id
      WHERE qv.question_id = $1
      ORDER BY pv.created_at DESC`,
    [questionId]
  );
  return res.rows.map((r) => ({
    id: r.id,
    paperId: r.paper_id,
    paperTitle: r.title,
    paperVersionNumber: r.paper_version_number,
    status: r.status,
    questionVersionNumber: r.question_version_number,
    maxMarks: Number(r.max_marks),
    examCount: r.exam_count,
  }));
};

const listLatestPrompts = async (courseId, exceptQuestionId, client = pool) => {
  const res = await client.query(
    `SELECT DISTINCT ON (qv.question_id) qv.question_id, qv.version_number, qv.prompt, qv.status
       FROM question_versions qv
       JOIN questions q ON q.id = qv.question_id
      WHERE qv.course_id = $1 AND qv.question_id <> $2 AND q.status = 'active'
      ORDER BY qv.question_id, qv.version_number DESC`,
    [courseId, exceptQuestionId]
  );
  return res.rows.map((r) => ({
    questionId: r.question_id,
    versionNumber: r.version_number,
    prompt: r.prompt,
    status: r.status,
  }));
};

const findPaperQuestionById = async (id, paperVersionId, client = pool) => {
  const res = await client.query(
    `SELECT pq.*, qv.question_id, qv.version_number, qv.question_type, qv.difficulty, qv.prompt
       FROM paper_questions pq
       JOIN question_versions qv ON qv.id = pq.question_version_id
      WHERE pq.id = $1 AND pq.paper_version_id = $2`,
    [id, paperVersionId]
  );
  return res.rows[0] ? mapPaperQuestion(res.rows[0]) : null;
};

const addPaperQuestion = async (
  { paperVersionId, courseId, questionVersionId, displayOrder, maxMarks },
  client = pool
) => {
  const res = await client.query(
    `INSERT INTO paper_questions (paper_version_id, course_id, question_version_id, display_order, max_marks)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [paperVersionId, courseId, questionVersionId, displayOrder, maxMarks]
  );
  return findPaperQuestionById(res.rows[0].id, paperVersionId, client);
};

const updatePaperQuestion = async (id, paperVersionId, fields, client = pool) => {
  const { setClauses, params, nextIdx } = buildUpdateSet(fields, {
    displayOrder: 'display_order',
    maxMarks: 'max_marks',
  });
  if (!setClauses.length) return null;
  const res = await client.query(
    `UPDATE paper_questions SET ${setClauses.join(', ')}
      WHERE id = $${nextIdx} AND paper_version_id = $${nextIdx + 1}
      RETURNING id`,
    [...params, id, paperVersionId]
  );
  return res.rows[0] ? findPaperQuestionById(res.rows[0].id, paperVersionId, client) : null;
};

const removePaperQuestion = async (id, paperVersionId, client = pool) => {
  const res = await client.query(
    `DELETE FROM paper_questions WHERE id = $1 AND paper_version_id = $2 RETURNING id`,
    [id, paperVersionId]
  );
  return res.rowCount > 0;
};

const createModerationReview = async ({ paperVersionId, moderatorUserId, decision, comments }, client = pool) => {
  const res = await client.query(
    `INSERT INTO paper_moderation_reviews (paper_version_id, moderator_user_id, decision, comments)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [paperVersionId, moderatorUserId, decision, comments || null]
  );
  return mapModerationReview(res.rows[0]);
};

const listModerationReviews = async (paperVersionId, client = pool) => {
  const res = await client.query(
    `SELECT pmr.*, u.email AS moderator_email, (u.given_name || ' ' || u.family_name) AS moderator_name
       FROM paper_moderation_reviews pmr
       JOIN users u ON u.id = pmr.moderator_user_id
      WHERE pmr.paper_version_id = $1
      ORDER BY pmr.reviewed_at DESC`,
    [paperVersionId]
  );
  return res.rows.map(mapModerationReview);
};

const createPaperStatusHistory = async (
  { paperVersionId, previousStatus, newStatus, changedBy, reason = null },
  client = pool
) => {
  const res = await client.query(
    `INSERT INTO paper_status_history (paper_version_id, previous_status, new_status, changed_by, reason)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [paperVersionId, previousStatus, newStatus, changedBy, reason]
  );
  return mapStatusHistory(res.rows[0]);
};

const listPaperStatusHistory = async (paperVersionId, client = pool) => {
  const res = await client.query(
    `SELECT psh.*, (u.given_name || ' ' || u.family_name) AS changed_by_name
       FROM paper_status_history psh
       LEFT JOIN users u ON u.id = psh.changed_by
      WHERE psh.paper_version_id = $1
      ORDER BY psh.changed_at DESC, psh.id DESC`,
    [paperVersionId]
  );
  return res.rows.map(mapStatusHistory);
};

module.exports = {
  isInstructorAssignedToCourse,
  findCourseById,
  // Topics
  listTopics,
  findTopicById,
  createTopic,
  updateTopic,
  deleteTopic,
  // Outcomes
  listOutcomes,
  findOutcomeById,
  createOutcome,
  updateOutcome,
  deleteOutcome,
  // Questions & versions
  listQuestions,
  findQuestionById,
  createQuestion,
  updateQuestionStatus,
  getNextQuestionVersionNumber,
  findQuestionVersionById,
  listQuestionVersions,
  createQuestionVersion,
  updateQuestionVersion,
  deleteQuestionVersion,
  createOption,
  findOptionById,
  updateOption,
  deleteOption,
  addQuestionVersionTopic,
  removeQuestionVersionTopic,
  addQuestionVersionOutcome,
  removeQuestionVersionOutcome,
  // Papers
  listPapers,
  findPaperById,
  createPaper,
  updatePaperTitle,
  getNextPaperVersionNumber,
  listPaperVersions,
  findPaperVersionById,
  createPaperVersion,
  updatePaperVersionStatus,
  deletePaperVersion,
  listPaperQuestions,
  listPrintableQuestions,
  pickRandomApprovedVersions,
  listQuestionUsage,
  listLatestPrompts,
  findPaperQuestionById,
  addPaperQuestion,
  updatePaperQuestion,
  removePaperQuestion,
  createModerationReview,
  listModerationReviews,
  createPaperStatusHistory,
  listPaperStatusHistory,
};
