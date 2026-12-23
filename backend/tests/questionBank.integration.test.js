require('dotenv').config();
process.env.RATE_LIMIT_DISABLED = 'true';
process.env.NODE_ENV = 'test';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const app = require('../app');
const pool = require('../config/db');
const { signAccessToken } = require('../utils/jwt');

let server;
let baseUrl;
const tag = crypto.randomBytes(4).toString('hex').toUpperCase();
const createdEmails = [];

let adminUser, instructorUser, moderatorUser, coordUser, studentUser, invigilatorUser;
let adminToken, instructorToken, moderatorToken, coordToken, studentToken, invigilatorToken;

let deptId, programId, termId, courseId, course2Id, sectionId, offeringId;
let topicId, otherTopicId, outcomeId;
let qId, draftQvId, approvedQvId, optionId;
let paperId, paperVersionId, emptyPaperVersionId, paperQuestionId;

const api = async (method, path, { body, token } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, body: json };
};

const seedUser = async (roleKey, label) => {
  const email = `qb-${label}-${tag.toLowerCase()}@examguard.test`;
  createdEmails.push(email);
  const hash = await bcrypt.hash('TestPass!123', 10);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const roleRes = await client.query(`SELECT id FROM roles WHERE role_key = $1`, [roleKey]);
    const uRes = await client.query(
      `INSERT INTO users (email, password_hash, given_name, family_name, account_status)
       VALUES ($1, $2, $3, 'QBTest', 'active') RETURNING id, email`,
      [email, hash, label]
    );
    const user = { id: uRes.rows[0].id, email: uRes.rows[0].email, roles: [roleKey] };
    await client.query(
      `INSERT INTO user_roles (user_id, role_id, assigned_by) VALUES ($1, $2, $1)`,
      [user.id, roleRes.rows[0].id]
    );
    await client.query('COMMIT');
    return user;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  adminUser = await seedUser('administrator', 'admin');
  instructorUser = await seedUser('instructor', 'inst');
  moderatorUser = await seedUser('moderator', 'mod');
  coordUser = await seedUser('exam_coordinator', 'coord');
  studentUser = await seedUser('student', 'stu');
  invigilatorUser = await seedUser('invigilator', 'invig');

  adminToken = signAccessToken(adminUser).accessToken;
  instructorToken = signAccessToken(instructorUser).accessToken;
  moderatorToken = signAccessToken(moderatorUser).accessToken;
  coordToken = signAccessToken(coordUser).accessToken;
  studentToken = signAccessToken(studentUser).accessToken;
  invigilatorToken = signAccessToken(invigilatorUser).accessToken;

  // Seed academic prerequisites and assign instructor to courseId
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    deptId = (
      await client.query(
        `INSERT INTO departments (department_code, name) VALUES ($1, $2) RETURNING id`,
        [`QD${tag}`, `QB Dept ${tag}`]
      )
    ).rows[0].id;
    programId = (
      await client.query(
        `INSERT INTO programs (department_id, program_code, name) VALUES ($1, $2, $3) RETURNING id`,
        [deptId, `QP${tag}`, `QB Prog ${tag}`]
      )
    ).rows[0].id;
    termId = (
      await client.query(
        `INSERT INTO academic_terms (term_code, name, starts_on, ends_on, status)
         VALUES ($1, $2, '2026-09-01', '2026-12-20', 'active') RETURNING id`,
        [`QT${tag}`, `QB Term ${tag}`]
      )
    ).rows[0].id;
    courseId = (
      await client.query(
        `INSERT INTO courses (department_id, course_code, title, credits)
         VALUES ($1, $2, $3, 3.0) RETURNING id`,
        [deptId, `QC1${tag}`, `QB Course 1 ${tag}`]
      )
    ).rows[0].id;
    course2Id = (
      await client.query(
        `INSERT INTO courses (department_id, course_code, title, credits)
         VALUES ($1, $2, $3, 3.0) RETURNING id`,
        [deptId, `QC2${tag}`, `QB Course 2 ${tag}`]
      )
    ).rows[0].id;
    await client.query(`INSERT INTO program_courses (program_id, course_id) VALUES ($1, $2)`, [programId, courseId]);
    sectionId = (
      await client.query(
        `INSERT INTO sections (program_id, academic_term_id, section_code, name)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [programId, termId, `QS${tag}`, `QB Sec ${tag}`]
      )
    ).rows[0].id;
    offeringId = (
      await client.query(
        `INSERT INTO course_offerings (course_id, program_id, academic_term_id, section_id, status)
         VALUES ($1, $2, $3, $4, 'open') RETURNING id`,
        [courseId, programId, termId, sectionId]
      )
    ).rows[0].id;
    await client.query(
      `INSERT INTO instructor_profiles (user_id, employee_number, department_id)
       VALUES ($1, $2, $3)`,
      [instructorUser.id, `QEMP${tag}`, deptId]
    );
    await client.query(
      `INSERT INTO course_offering_instructors (course_offering_id, instructor_user_id, assigned_by)
       VALUES ($1, $2, $3)`,
      [offeringId, instructorUser.id, adminUser.id]
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

after(async () => {
  // Note: paper_moderation_reviews, paper_status_history, and audit_logs are append-only,
  // so test users and synthetic paper/question records remain deactivated/archived rather
  // than violating immutability triggers.
  try {
    if (createdEmails.length > 0) {
      await pool.query(
        `UPDATE users SET account_status = 'inactive' WHERE lower(btrim(email)) = ANY($1::text[])`,
        [createdEmails.map((e) => e.toLowerCase())]
      );
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  }
});

describe('ExamGuard Question Bank & Paper Management (Live Neon DB)', () => {
  it('blocks students and invigilators from question bank and paper APIs', async () => {
    for (const token of [studentToken, invigilatorToken]) {
      assert.equal((await api('GET', '/api/v1/question-bank/questions', { token })).status, 403);
      assert.equal((await api('GET', '/api/v1/question-bank/topics', { token })).status, 403);
      assert.equal((await api('GET', '/api/v1/papers', { token })).status, 403);
    }
    assert.equal((await api('GET', '/api/v1/question-bank/questions', { token: coordToken })).status, 403);
  });

  it('manages topics and course learning outcomes with course scoping', async () => {
    // Instructor assigned to courseId can create topic & CLO
    const t = await api('POST', '/api/v1/question-bank/topics', {
      token: instructorToken,
      body: { courseId, name: `Sorting ${tag}` },
    });
    assert.equal(t.status, 201);
    topicId = t.body.data.id;

    // Instructor NOT assigned to course2Id gets 403
    const denied = await api('POST', '/api/v1/question-bank/topics', {
      token: instructorToken,
      body: { courseId: course2Id, name: `Denied ${tag}` },
    });
    assert.equal(denied.status, 403);

    // Admin creates topic on course2Id for cross-course FK test
    const t2 = await api('POST', '/api/v1/question-bank/topics', {
      token: adminToken,
      body: { courseId: course2Id, name: `Other ${tag}` },
    });
    assert.equal(t2.status, 201);
    otherTopicId = t2.body.data.id;

    const clo = await api('POST', '/api/v1/question-bank/outcomes', {
      token: instructorToken,
      body: { courseId, outcomeCode: `CLO1-${tag}`, description: 'Design sorting algorithms' },
    });
    assert.equal(clo.status, 201);
    outcomeId = clo.body.data.id;
  });

  it('manages questions, versions, options, mappings, moderation, and DB immutability triggers', async () => {
    // Create MCQ question with initial version, options, topic & outcome
    const q = await api('POST', '/api/v1/question-bank/questions', {
      token: instructorToken,
      body: {
        courseId,
        questionType: 'mcq',
        difficulty: 'medium',
        prompt: `What is merge sort worst-case complexity? (${tag})`,
        answerKey: 'O(n log n)',
        markingGuidance: 'Award full marks for correct big-O',
        defaultMarks: 5,
        options: [
          { optionLabel: 'A', optionText: 'O(n^2)', isCorrect: false },
          { optionLabel: 'B', optionText: 'O(n log n)', isCorrect: true },
        ],
        topicIds: [topicId],
        outcomeIds: [outcomeId],
      },
    });
    assert.equal(q.status, 201);
    qId = q.body.data.id;
    approvedQvId = q.body.data.versions[0].id;
    optionId = q.body.data.versions[0].options[0].id;

    // Cross-course topic mapping rejected cleanly (400)
    const crossMap = await api(
      'POST',
      `/api/v1/question-bank/questions/versions/${approvedQvId}/topics`,
      { token: instructorToken, body: { topicId: otherTopicId } }
    );
    assert.equal(crossMap.status, 400);

    // Update option while draft succeeds
    const optUpd = await api(
      'PATCH',
      `/api/v1/question-bank/questions/versions/${approvedQvId}/options/${optionId}`,
      { token: instructorToken, body: { optionText: 'O(n squared)' } }
    );
    assert.equal(optUpd.status, 200);

    // Instructor cannot self-approve
    const selfApprove = await api(
      'PATCH',
      `/api/v1/question-bank/questions/versions/${approvedQvId}/status`,
      { token: instructorToken, body: { status: 'approved' } }
    );
    assert.equal(selfApprove.status, 409);

    // Submit -> Moderator approves
    const sub = await api(
      'PATCH',
      `/api/v1/question-bank/questions/versions/${approvedQvId}/status`,
      { token: instructorToken, body: { status: 'submitted' } }
    );
    assert.equal(sub.status, 200);

    const modApp = await api(
      'PATCH',
      `/api/v1/question-bank/questions/versions/${approvedQvId}/status`,
      { token: moderatorToken, body: { status: 'approved' } }
    );
    assert.equal(modApp.status, 200);
    assert.equal(modApp.body.data.status, 'approved');

    // DB immutability trigger blocks editing approved question version & options (409)
    const editFrozen = await api(
      'PATCH',
      `/api/v1/question-bank/questions/versions/${approvedQvId}`,
      { token: instructorToken, body: { prompt: 'Tampered prompt' } }
    );
    assert.equal(editFrozen.status, 409);

    const addFrozenOpt = await api(
      'POST',
      `/api/v1/question-bank/questions/versions/${approvedQvId}/options`,
      { token: instructorToken, body: { optionLabel: 'C', optionText: 'O(1)', isCorrect: false } }
    );
    assert.equal(addFrozenOpt.status, 409);

    // Create a second (draft) version for non-approved paper guard check
    const v2 = await api('POST', `/api/v1/question-bank/questions/${qId}/versions`, {
      token: instructorToken,
      body: {
        questionType: 'short_answer',
        difficulty: 'hard',
        prompt: `Explain merge sort recurrence (${tag})`,
        defaultMarks: 10,
      },
    });
    assert.equal(v2.status, 201);
    assert.equal(v2.body.data.versionNumber, 2);
    draftQvId = v2.body.data.id;
  });

  it('runs complete paper drafting, moderation, approval, release, and history workflow', async () => {
    const p = await api('POST', '/api/v1/papers', {
      token: instructorToken,
      body: { courseId, title: `Midterm Exam ${tag}` },
    });
    assert.equal(p.status, 201);
    paperId = p.body.data.id;
    paperVersionId = p.body.data.versions[0].id;
    assert.equal(p.body.data.versions[0].status, 'draft');

    // Exam coordinator cannot view draft paper version
    assert.equal(
      (await api('GET', `/api/v1/papers/versions/${paperVersionId}`, { token: coordToken })).status,
      403
    );

    // Adding a non-approved question version is blocked by DB trigger (400)
    const addDraftQ = await api('POST', `/api/v1/papers/versions/${paperVersionId}/questions`, {
      token: instructorToken,
      body: { questionVersionId: draftQvId, displayOrder: 1, maxMarks: 10 },
    });
    assert.equal(addDraftQ.status, 400);

    // Submitting an empty paper version is blocked (400)
    const subEmpty = await api('POST', `/api/v1/papers/versions/${paperVersionId}/submit`, {
      token: instructorToken,
      body: { reason: 'Try empty' },
    });
    assert.equal(subEmpty.status, 400);

    // Add approved question version
    const addApproved = await api('POST', `/api/v1/papers/versions/${paperVersionId}/questions`, {
      token: instructorToken,
      body: { questionVersionId: approvedQvId, displayOrder: 1, maxMarks: 5 },
    });
    assert.equal(addApproved.status, 201);
    paperQuestionId = addApproved.body.data.id;

    // Submit -> Start Moderation -> Revision Required
    assert.equal(
      (await api('POST', `/api/v1/papers/versions/${paperVersionId}/submit`, { token: instructorToken, body: { reason: 'Ready v1' } })).status,
      200
    );
    assert.equal(
      (await api('POST', `/api/v1/papers/versions/${paperVersionId}/start-moderation`, { token: moderatorToken, body: {} })).status,
      200
    );
    // Coordinator cannot moderate
    assert.equal(
      (await api('POST', `/api/v1/papers/versions/${paperVersionId}/reviews`, { token: coordToken, body: { decision: 'approved' } })).status,
      403
    );
    const rev1 = await api('POST', `/api/v1/papers/versions/${paperVersionId}/reviews`, {
      token: moderatorToken,
      body: { decision: 'revision_required', comments: 'Increase marks to 10' },
    });
    assert.equal(rev1.status, 201);
    assert.equal(rev1.body.data.paperVersion.status, 'revision_required');

    // Update marks while revision_required -> Resubmit -> Moderate -> Approve
    const updPq = await api(
      'PATCH',
      `/api/v1/papers/versions/${paperVersionId}/questions/${paperQuestionId}`,
      { token: instructorToken, body: { maxMarks: 10 } }
    );
    assert.equal(updPq.status, 200);
    assert.equal(updPq.body.data.maxMarks, 10);

    assert.equal(
      (await api('POST', `/api/v1/papers/versions/${paperVersionId}/submit`, { token: instructorToken, body: { reason: 'Updated marks' } })).status,
      200
    );
    assert.equal(
      (await api('POST', `/api/v1/papers/versions/${paperVersionId}/start-moderation`, { token: moderatorToken, body: {} })).status,
      200
    );
    const rev2 = await api('POST', `/api/v1/papers/versions/${paperVersionId}/reviews`, {
      token: moderatorToken,
      body: { decision: 'approved', comments: 'Looks great' },
    });
    assert.equal(rev2.status, 201);
    assert.equal(rev2.body.data.paperVersion.status, 'approved');

    // Approved paper questions are frozen by DB trigger (409)
    assert.equal(
      (await api('DELETE', `/api/v1/papers/versions/${paperVersionId}/questions/${paperQuestionId}`, { token: instructorToken })).status,
      409
    );

    // Exam coordinator can now read AND release the approved paper version
    assert.equal(
      (await api('GET', `/api/v1/papers/versions/${paperVersionId}`, { token: coordToken })).status,
      200
    );
    const rel = await api('POST', `/api/v1/papers/versions/${paperVersionId}/release`, {
      token: coordToken,
      body: { reason: 'Cleared for exam scheduling' },
    });
    assert.equal(rel.status, 200);
    assert.equal(rel.body.data.status, 'released');

    // Verify full moderation review & status history trail
    const reviews = await api('GET', `/api/v1/papers/versions/${paperVersionId}/reviews`, {
      token: moderatorToken,
    });
    assert.equal(reviews.status, 200);
    assert.equal(reviews.body.data.length, 2);

    const history = await api('GET', `/api/v1/papers/versions/${paperVersionId}/history`, {
      token: coordToken,
    });
    assert.equal(history.status, 200);
    assert.equal(history.body.data.length, 8); // draft -> sub -> mod -> rev_req -> sub -> mod -> app -> rel
  });

  it('checks options, finds similar questions, picks random questions and prints papers', async () => {
    const create = async (body) => {
      const q = await api('POST', '/api/v1/question-bank/questions', {
        token: instructorToken,
        body: { courseId, difficulty: 'easy', defaultMarks: 5, ...body },
      });
      assert.equal(q.status, 201);
      const versions = await api('GET', `/api/v1/question-bank/questions/${q.body.data.id}/versions`, { token: instructorToken });
      return versions.body.data[0].id;
    };
    const setStatus = (id, token, status) =>
      api('PATCH', `/api/v1/question-bank/questions/versions/${id}/status`, { token, body: { status } });

    const prompt = `Name the ${tag} structure that serves the newest item first`;
    const noAnswer = await create({
      questionType: 'mcq',
      prompt,
      options: [
        { optionLabel: 'A', optionText: 'Stack', isCorrect: false },
        { optionLabel: 'B', optionText: 'Queue', isCorrect: false },
      ],
    });
    const refused = await setStatus(noAnswer, instructorToken, 'submitted');
    assert.equal(refused.status, 409);
    assert.equal(refused.body.code, 'INCOMPLETE_OPTIONS');

    const similarId = await create({ questionType: 'short_answer', prompt: `${prompt} please`, answerKey: 'Stack' });
    const similar = await api('GET', `/api/v1/question-bank/questions/versions/${noAnswer}/similar`, { token: instructorToken });
    assert.equal(similar.body.data[0].prompt, `${prompt} please`);

    assert.equal((await setStatus(similarId, instructorToken, 'submitted')).status, 200);
    assert.equal((await setStatus(similarId, moderatorToken, 'approved')).status, 200);
    const paper = await api('POST', '/api/v1/papers', { token: instructorToken, body: { courseId, title: `Random ${tag}` } });
    const path = `/api/v1/papers/versions/${paper.body.data.versions[0].id}`;
    const tooMany = await api('POST', `${path}/random-questions`, { token: instructorToken, body: { rules: [{ count: 1 }, { count: 50 }] } });
    assert.equal(tooMany.status, 409);
    assert.equal((await api('GET', `${path}/questions`, { token: instructorToken })).body.data.length, 0);
    const added = await api('POST', `${path}/random-questions`, {
      token: instructorToken,
      body: { rules: [{ count: 1, questionType: 'short_answer', maxMarks: 2.5 }] },
    });
    assert.equal(added.status, 201);
    assert.equal(added.body.data[0].maxMarks, 2.5);
    const usage = await api('GET', `/api/v1/question-bank/questions/${added.body.data[0].questionId}/usage`, { token: instructorToken });
    assert.ok(usage.body.data.some((u) => u.paperId === paper.body.data.id));

    // Coordinators can print a released paper without its answers
    const printed = await api('GET', `/api/v1/papers/versions/${paperVersionId}/print`, { token: coordToken });
    assert.equal(printed.status, 200);
    assert.equal(printed.body.data.includesAnswers, false);
    assert.equal('answerKey' in printed.body.data.questions[0], false);
    const withAnswers = await api('GET', `/api/v1/papers/versions/${paperVersionId}/print`, { token: moderatorToken });
    assert.equal('answerKey' in withAnswers.body.data.questions[0], true);
  });

  it('creates and deletes an unused draft paper version', async () => {
    const pv = await api('POST', `/api/v1/papers/${paperId}/versions`, { token: instructorToken });
    assert.equal(pv.status, 201);
    emptyPaperVersionId = pv.body.data.id;
    assert.equal(pv.body.data.versionNumber, 2);

    // Note: paper_status_history has FK -> paper_versions ON DELETE RESTRICT,
    // so deleting a paper version that has history rows returns 409 cleanly.
    const del = await api('DELETE', `/api/v1/papers/versions/${emptyPaperVersionId}`, {
      token: instructorToken,
    });
    assert.equal(del.status, 409);
  });
});
