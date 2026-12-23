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

let adminUser, instUser, modUser, coordUser, stu1User, stu2User, invigUser;
let adminToken, instToken, modToken, coordToken, stu1Token, stu2Token, invigToken;

let deptId, progId, termId, courseId, secId, offId, outcomeId;
let enroll1Id, enroll2Id, pq1Id, pq2Id, sessionId;
let mark1Id, result1Id, result2Id, graceId, recheckId;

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
  const email = `gr-${label}-${tag.toLowerCase()}@examguard.test`;
  createdEmails.push(email);
  const hash = await bcrypt.hash('TestPass!123', 10);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const roleRes = await client.query(`SELECT id FROM roles WHERE role_key = $1`, [roleKey]);
    const uRes = await client.query(
      `INSERT INTO users (email, password_hash, given_name, family_name, account_status)
       VALUES ($1, $2, $3, 'GRTest', 'active') RETURNING id, email`,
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
  instUser = await seedUser('instructor', 'inst');
  modUser = await seedUser('moderator', 'mod');
  coordUser = await seedUser('exam_coordinator', 'coord');
  stu1User = await seedUser('student', 'stu1');
  stu2User = await seedUser('student', 'stu2');
  invigUser = await seedUser('invigilator', 'invig');

  adminToken = signAccessToken(adminUser).accessToken;
  instToken = signAccessToken(instUser).accessToken;
  modToken = signAccessToken(modUser).accessToken;
  coordToken = signAccessToken(coordUser).accessToken;
  stu1Token = signAccessToken(stu1User).accessToken;
  stu2Token = signAccessToken(stu2User).accessToken;
  invigToken = signAccessToken(invigUser).accessToken;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    deptId = (await client.query(`INSERT INTO departments (department_code, name) VALUES ($1, $2) RETURNING id`, [`GD${tag}`, `GR Dept ${tag}`])).rows[0].id;
    progId = (await client.query(`INSERT INTO programs (department_id, program_code, name) VALUES ($1, $2, $3) RETURNING id`, [deptId, `GP${tag}`, `GR Prog ${tag}`])).rows[0].id;
    termId = (await client.query(`INSERT INTO academic_terms (term_code, name, starts_on, ends_on, status) VALUES ($1, $2, '2026-09-01', '2026-12-31', 'active') RETURNING id`, [`GT${tag}`, `GR Term ${tag}`])).rows[0].id;
    courseId = (await client.query(`INSERT INTO courses (department_id, course_code, title, credits) VALUES ($1, $2, $3, 3.0) RETURNING id`, [deptId, `GC${tag}`, `GR Course ${tag}`])).rows[0].id;
    await client.query(`INSERT INTO program_courses (program_id, course_id) VALUES ($1, $2)`, [progId, courseId]);
    secId = (await client.query(`INSERT INTO sections (program_id, academic_term_id, section_code, name) VALUES ($1, $2, $3, $4) RETURNING id`, [progId, termId, `GS${tag}`, `GR Sec ${tag}`])).rows[0].id;
    offId = (await client.query(`INSERT INTO course_offerings (course_id, program_id, academic_term_id, section_id, status) VALUES ($1, $2, $3, $4, 'open') RETURNING id`, [courseId, progId, termId, secId])).rows[0].id;
    outcomeId = (await client.query(`INSERT INTO course_learning_outcomes (course_id, outcome_code, description) VALUES ($1, $2, 'Apply core concepts') RETURNING id`, [courseId, `CLO1-${tag}`])).rows[0].id;

    await client.query(`INSERT INTO instructor_profiles (user_id, employee_number, department_id) VALUES ($1, $2, $3)`, [instUser.id, `GEMP${tag}`, deptId]);
    await client.query(`INSERT INTO course_offering_instructors (course_offering_id, instructor_user_id, assigned_by) VALUES ($1, $2, $3)`, [offId, instUser.id, adminUser.id]);
    await client.query(`INSERT INTO student_profiles (user_id, student_number, program_id) VALUES ($1, $2, $3), ($4, $5, $3)`, [stu1User.id, `GS1-${tag}`, progId, stu2User.id, `GS2-${tag}`]);

    enroll1Id = (await client.query(`INSERT INTO enrollments (course_offering_id, student_user_id, status) VALUES ($1, $2, 'enrolled') RETURNING id`, [offId, stu1User.id])).rows[0].id;
    enroll2Id = (await client.query(`INSERT INTO enrollments (course_offering_id, student_user_id, status) VALUES ($1, $2, 'enrolled') RETURNING id`, [offId, stu2User.id])).rows[0].id;

    // Seed two approved questions mapped to CLO1 and a released paper (total 20 marks)
    const q1 = (await client.query(`INSERT INTO questions (course_id, created_by) VALUES ($1, $2) RETURNING id`, [courseId, instUser.id])).rows[0].id;
    const qv1 = (await client.query(`INSERT INTO question_versions (question_id, course_id, version_number, question_type, difficulty, prompt, default_marks, status, created_by) VALUES ($1, $2, 1, 'short_answer', 'easy', 'Q1', 10, 'draft', $3) RETURNING id`, [q1, courseId, instUser.id])).rows[0].id;
    await client.query(`INSERT INTO question_version_outcomes (question_version_id, course_id, outcome_id) VALUES ($1, $2, $3)`, [qv1, courseId, outcomeId]);
    await client.query(`UPDATE question_versions SET status = 'approved' WHERE id = $1`, [qv1]);

    const q2 = (await client.query(`INSERT INTO questions (course_id, created_by) VALUES ($1, $2) RETURNING id`, [courseId, instUser.id])).rows[0].id;
    const qv2 = (await client.query(`INSERT INTO question_versions (question_id, course_id, version_number, question_type, difficulty, prompt, default_marks, status, created_by) VALUES ($1, $2, 1, 'descriptive', 'medium', 'Q2', 10, 'approved', $3) RETURNING id`, [q2, courseId, instUser.id])).rows[0].id;

    const paperId = (await client.query(`INSERT INTO papers (course_id, title, created_by) VALUES ($1, $2, $3) RETURNING id`, [courseId, `GR Paper ${tag}`, instUser.id])).rows[0].id;
    const pvId = (await client.query(`INSERT INTO paper_versions (paper_id, course_id, version_number, status, created_by) VALUES ($1, $2, 1, 'draft', $3) RETURNING id`, [paperId, courseId, instUser.id])).rows[0].id;
    pq1Id = (await client.query(`INSERT INTO paper_questions (paper_version_id, course_id, question_version_id, display_order, max_marks) VALUES ($1, $2, $3, 1, 10) RETURNING id`, [pvId, courseId, qv1])).rows[0].id;
    pq2Id = (await client.query(`INSERT INTO paper_questions (paper_version_id, course_id, question_version_id, display_order, max_marks) VALUES ($1, $2, $3, 2, 10) RETURNING id`, [pvId, courseId, qv2])).rows[0].id;
    await client.query(`UPDATE paper_versions SET status = 'released' WHERE id = $1`, [pvId]);

    sessionId = (
      await client.query(
        `INSERT INTO exam_sessions (course_offering_id, course_id, paper_version_id, title, starts_at, ends_at, status, created_by)
         VALUES ($1, $2, $3, $4, '2026-12-29T09:00:00Z', '2026-12-29T11:00:00Z', 'completed', $5) RETURNING id`,
        [offId, courseId, pvId, `GR Session ${tag}`, coordUser.id]
      )
    ).rows[0].id;

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

after(async () => {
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

describe('ExamGuard Grading, Moderation, Grace Marks & Rechecking (Live Neon DB)', () => {
  it('enforces RBAC on grading policy, marks entry, and blocks ceiling violations', async () => {
    const policy = await api('GET', '/api/v1/grading/policy', { token: stu1Token });
    assert.equal(policy.status, 200);
    assert.equal(policy.body.data.passThresholdPercent, 50);

    // Invigilator & student cannot enter marks
    assert.equal(
      (await api('PUT', `/api/v1/grading/sessions/${sessionId}/marks`, { token: invigToken, body: { enrollmentId: enroll1Id, paperQuestionId: pq1Id, marksAwarded: 5 } })).status,
      403
    );
    assert.equal(
      (await api('PUT', `/api/v1/grading/sessions/${sessionId}/marks`, { token: stu1Token, body: { enrollmentId: enroll1Id, paperQuestionId: pq1Id, marksAwarded: 5 } })).status,
      403
    );

    // Marks exceeding question max_marks (10) rejected by DB trigger -> 400
    const overMax = await api('PUT', `/api/v1/grading/sessions/${sessionId}/marks`, {
      token: instToken,
      body: { enrollmentId: enroll1Id, paperQuestionId: pq1Id, marksAwarded: 11 },
    });
    assert.equal(overMax.status, 400);

    // Bulk enter marks for both students (stu1: 4+4 = 8/20 = 40% F; stu2: 9+8 = 17/20 = 85% A)
    const bulk = await api('POST', `/api/v1/grading/sessions/${sessionId}/marks/bulk`, {
      token: instToken,
      body: {
        reason: 'Initial marking',
        marks: [
          { enrollmentId: enroll1Id, paperQuestionId: pq1Id, marksAwarded: 4 },
          { enrollmentId: enroll1Id, paperQuestionId: pq2Id, marksAwarded: 4 },
          { enrollmentId: enroll2Id, paperQuestionId: pq1Id, marksAwarded: 9 },
          { enrollmentId: enroll2Id, paperQuestionId: pq2Id, marksAwarded: 8 },
        ],
      },
    });
    assert.equal(bulk.status, 200);
    assert.equal(bulk.body.data.length, 4);
    mark1Id = bulk.body.data[0].id;

    // Update stu1 Q1 from 4 to 5 -> creates 2nd history entry
    const upd = await api('PUT', `/api/v1/grading/sessions/${sessionId}/marks`, {
      token: instToken,
      body: { enrollmentId: enroll1Id, paperQuestionId: pq1Id, marksAwarded: 5, reason: 'Partial credit' },
    });
    assert.equal(upd.status, 200);

    const hist = await api('GET', `/api/v1/grading/marks/${mark1Id}/history`, { token: modToken });
    assert.equal(hist.status, 200);
    assert.equal(hist.body.data.length, 2);
  });

  it('calculates draft results, hides unpublished results from students, and runs moderation', async () => {
    const calc = await api('POST', `/api/v1/grading/sessions/${sessionId}/calculate`, {
      token: instToken,
      body: { reason: 'Initial calculation' },
    });
    assert.equal(calc.status, 200);
    assert.equal(calc.body.data.length, 2);

    const r1 = calc.body.data.find((r) => r.studentUserId === stu1User.id);
    const r2 = calc.body.data.find((r) => r.studentUserId === stu2User.id);
    result1Id = r1.id;
    result2Id = r2.id;
    assert.equal(r1.totalMarks, 9); // 5 + 4 = 9/20 (45% F)
    assert.equal(r1.grade, 'F');
    assert.equal(r2.totalMarks, 17); // 9 + 8 = 17/20 (85% A)
    assert.equal(r2.grade, 'A');

    // Students CANNOT see unpublished results
    assert.equal((await api('GET', `/api/v1/results/me`, { token: stu1Token })).body.data.length, 0);
    assert.equal((await api('GET', `/api/v1/results/${result1Id}`, { token: stu1Token })).status, 403);

    // Submit both results
    assert.equal((await api('POST', `/api/v1/results/${result1Id}/submit`, { token: instToken, body: {} })).status, 200);
    assert.equal((await api('POST', `/api/v1/results/${result2Id}/submit`, { token: instToken, body: {} })).status, 200);

    // Marks are now LOCKED while result is submitted -> 409 RESULT_LOCKED
    const lockedMark = await api('PUT', `/api/v1/grading/sessions/${sessionId}/marks`, {
      token: instToken,
      body: { enrollmentId: enroll1Id, paperQuestionId: pq1Id, marksAwarded: 6 },
    });
    assert.equal(lockedMark.status, 409);

    // Moderate & approve result2 (no adjustment)
    assert.equal((await api('POST', `/api/v1/results/${result2Id}/start-moderation`, { token: modToken, body: {} })).status, 200);
    const mod2 = await api('POST', `/api/v1/results/${result2Id}/moderations`, {
      token: modToken,
      body: { decision: 'approved', comments: 'Verified marking' },
    });
    assert.equal(mod2.status, 201);
    assert.equal(mod2.body.data.result.status, 'approved');
  });

  it('handles grace marks approval + DB-trigger-ordered application, then publishes results', async () => {
    // Request +1 grace mark on result1 (9 -> 10/20 = 50% D pass)
    const gr = await api('POST', '/api/v1/results/grace-mark-requests', {
      token: instToken,
      body: { resultId: result1Id, requestedAdjustment: 1, reason: 'Borderline pass candidate' },
    });
    assert.equal(gr.status, 201);
    graceId = gr.body.data.id;

    // Duplicate open grace request blocked by partial unique index -> 409
    const dupGr = await api('POST', '/api/v1/results/grace-mark-requests', {
      token: instToken,
      body: { resultId: result1Id, requestedAdjustment: 1, reason: 'Duplicate' },
    });
    assert.equal(dupGr.status, 409);

    // Start review -> Approve -> Apply
    assert.equal((await api('POST', `/api/v1/results/grace-mark-requests/${graceId}/start-review`, { token: modToken, body: {} })).status, 200);
    assert.equal(
      (await api('POST', `/api/v1/results/grace-mark-requests/${graceId}/decision`, { token: modToken, body: { decision: 'approved', resolution: 'Approved by board' } })).status,
      200
    );
    // Publishing waits until approved grace marks are applied
    const early = await api('POST', `/api/v1/results/grace-mark-requests`, {
      token: instToken,
      body: { resultId: result2Id, requestedAdjustment: 1, reason: 'Second look' },
    });
    const earlyPath = `/api/v1/results/grace-mark-requests/${early.body.data.id}`;
    assert.equal(
      (await api('POST', `${earlyPath}/decision`, { token: modToken, body: { decision: 'approved' } })).status,
      200
    );
    const blocked = await api('POST', `/api/v1/results/sessions/${sessionId}/publish`, { token: coordToken, body: {} });
    assert.equal(blocked.status, 409);
    assert.equal(blocked.body.code, 'GRACE_NOT_APPLIED');
    assert.equal((await api('POST', `/api/v1/results/${result2Id}/publish`, { token: coordToken, body: {} })).status, 409);
    assert.equal((await api('POST', `${earlyPath}/withdraw`, { token: instToken, body: {} })).status, 200);

    const applied = await api('POST', `/api/v1/results/grace-mark-requests/${graceId}/apply`, {
      token: modToken,
      body: { reason: 'Applied grace mark' },
    });
    assert.equal(applied.status, 200);
    assert.equal(applied.body.data.graceRequest.status, 'applied');
    assert.equal(applied.body.data.result.totalMarks, 10);
    assert.equal(applied.body.data.result.grade, 'D');

    // Recalculating a result returned for revision keeps its grace mark (5 + 4 + 1 = 10)
    assert.equal((await api('POST', `/api/v1/results/${result1Id}/start-moderation`, { token: modToken, body: {} })).status, 200);
    assert.equal(
      (await api('POST', `/api/v1/results/${result1Id}/moderations`, { token: modToken, body: { decision: 'revision_required', comments: 'Check again' } })).status,
      201
    );
    const recalc = await api('POST', `/api/v1/grading/sessions/${sessionId}/calculate`, {
      token: instToken,
      body: { enrollmentId: enroll1Id },
    });
    assert.equal(recalc.status, 200);
    assert.equal(recalc.body.data[0].totalMarks, 10);
    assert.equal(recalc.body.data[0].graceMarks, 1);
    assert.equal(recalc.body.data[0].grade, 'D');

    // Nobody can decide their own grace mark request, administrators included
    const own = await api('POST', '/api/v1/results/grace-mark-requests', {
      token: adminToken,
      body: { resultId: result2Id, requestedAdjustment: 1, reason: 'Own request' },
    });
    assert.equal(own.status, 201);
    const ownDecision = await api('POST', `/api/v1/results/grace-mark-requests/${own.body.data.id}/decision`, {
      token: adminToken,
      body: { decision: 'approved', resolution: 'Self approval' },
    });
    assert.equal(ownDecision.status, 403);
    assert.equal(ownDecision.body.code, 'SELF_REVIEW');
    assert.equal(
      (await api('POST', `/api/v1/results/grace-mark-requests/${own.body.data.id}/withdraw`, { token: adminToken, body: {} })).status,
      200
    );

    // Nor can whoever submitted a result review it
    assert.equal((await api('POST', `/api/v1/results/${result1Id}/submit`, { token: adminToken, body: {} })).status, 200);
    assert.equal((await api('POST', `/api/v1/results/${result1Id}/start-moderation`, { token: modToken, body: {} })).status, 200);
    const ownReview = await api('POST', `/api/v1/results/${result1Id}/moderations`, {
      token: adminToken,
      body: { decision: 'approved', comments: 'Self approval' },
    });
    assert.equal(ownReview.status, 403);
    assert.equal(ownReview.body.code, 'SELF_REVIEW');

    // Now finish moderating & approving result1, then bulk publish session
    assert.equal(
      (await api('POST', `/api/v1/results/${result1Id}/moderations`, { token: modToken, body: { decision: 'approved', comments: 'Approved after grace' } })).status,
      201
    );

    const pub = await api('POST', `/api/v1/results/sessions/${sessionId}/publish`, {
      token: coordToken,
      body: { reason: 'Official release' },
    });
    assert.equal(pub.status, 200);
    assert.equal(pub.body.data.length, 2);

    // Student1 can now view OWN published result, NOT Student2's
    const myRes = await api('GET', '/api/v1/results/me', { token: stu1Token });
    assert.equal(myRes.status, 200);
    assert.equal(myRes.body.data.length, 1);
    assert.equal(myRes.body.data[0].totalMarks, 10);
    assert.equal('graceMarks' in myRes.body.data[0], false);
    assert.equal((await api('GET', `/api/v1/results/${result2Id}`, { token: stu1Token })).status, 403);
  });

  it('runs student rechecking & re-evaluation workflow preserving prior grace marks', async () => {
    // Student1 cannot request rechecking for Student2's result
    assert.equal(
      (await api('POST', '/api/v1/results/rechecking-requests', { token: stu1Token, body: { resultId: result2Id, reason: 'Not mine' } })).status,
      403
    );

    const rc = await api('POST', '/api/v1/results/rechecking-requests', {
      token: stu1Token,
      body: { resultId: result1Id, reason: 'Please recheck Q2' },
    });
    assert.equal(rc.status, 201);
    assert.equal(rc.body.data.requestNumber, 1);
    recheckId = rc.body.data.id;

    // The administrator submitted this result, so somebody else has to recheck it
    const ownRecheck = await api('POST', `/api/v1/results/rechecking-requests/${recheckId}/decision`, {
      token: adminToken,
      body: { decision: 'approved', resolution: 'Self recheck' },
    });
    assert.equal(ownRecheck.status, 403);
    assert.equal(ownRecheck.body.code, 'SELF_REVIEW');

    // Publishing told the student
    const notes = await api('GET', '/api/v1/notifications', { token: stu1Token });
    assert.ok(notes.body.data.some((n) => n.notificationType === 'result_publication' && n.referenceId === result1Id));

    // Moderator reviews -> approves -> completes with Q2 updated from 4 to 6 (+2 delta -> 10 + 2 = 12/20 = 60% C+)
    assert.equal((await api('POST', `/api/v1/results/rechecking-requests/${recheckId}/start-review`, { token: modToken, body: {} })).status, 200);
    assert.equal(
      (await api('POST', `/api/v1/results/rechecking-requests/${recheckId}/decision`, { token: modToken, body: { decision: 'approved', resolution: 'Re-evaluation authorized' } })).status,
      200
    );
    const done = await api('POST', `/api/v1/results/rechecking-requests/${recheckId}/complete`, {
      token: modToken,
      body: {
        resolution: 'Q2 awarded 2 additional marks',
        markUpdates: [{ paperQuestionId: pq2Id, marksAwarded: 6, reason: 'Missed valid step' }],
      },
    });
    assert.equal(done.status, 200);
    assert.equal(done.body.data.recheckingRequest.status, 'completed');
    assert.equal(done.body.data.result.totalMarks, 12);
    assert.equal(done.body.data.result.grade, 'C+');

    const rcHist = await api('GET', `/api/v1/results/rechecking-requests/${recheckId}/history`, { token: stu1Token });
    assert.equal(rcHist.status, 200);
    assert.equal(rcHist.body.data.length, 4);
  });

  it('computes session statistics, grade distribution, and CLO attainment', async () => {
    const stats = await api('GET', `/api/v1/results/sessions/${sessionId}/statistics`, { token: coordToken });
    assert.equal(stats.status, 200);
    assert.equal(stats.body.data.summary.totalStudents, 2);
    assert.equal(stats.body.data.summary.passCount, 2);
    assert.equal(stats.body.data.summary.passRatePercent, 100);
    assert.equal(stats.body.data.summary.meanMarks, 14.5); // (12 + 17) / 2
    assert.equal(stats.body.data.questionAnalysis.length, 2);
    assert.ok(Array.isArray(stats.body.data.topicAttainment));
    assert.equal(stats.body.data.cloAttainment.length, 1);
    assert.equal(stats.body.data.cloAttainment[0].attainmentPercent, 70); // (5 + 9) / 20
  });
});
