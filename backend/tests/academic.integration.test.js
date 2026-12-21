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

let adminUser;
let coordUser;
let instructor1User;
let instructor2User;
let studentUser;
let invigilatorUser;

let adminToken;
let coordToken;
let instructor1Token;
let instructor2Token;
let studentToken;
let invigilatorToken;

let deptId;
let programId;
let termId;
let courseId;
let sectionId;
let section2Id;
let offeringId;
let enrollmentId;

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
  const email = `acad-${label}-${tag.toLowerCase()}@examguard.test`;
  createdEmails.push(email);
  const hash = await bcrypt.hash('TestPass!123', 10);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const roleRes = await client.query(`SELECT id FROM roles WHERE role_key = $1`, [roleKey]);
    const uRes = await client.query(
      `INSERT INTO users (email, password_hash, given_name, family_name, account_status)
       VALUES ($1, $2, $3, 'AcadTest', 'active')
       RETURNING id, email`,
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
  coordUser = await seedUser('exam_coordinator', 'coord');
  instructor1User = await seedUser('instructor', 'inst1');
  instructor2User = await seedUser('instructor', 'inst2');
  studentUser = await seedUser('student', 'stu');
  invigilatorUser = await seedUser('invigilator', 'invig');

  adminToken = signAccessToken(adminUser).accessToken;
  coordToken = signAccessToken(coordUser).accessToken;
  instructor1Token = signAccessToken(instructor1User).accessToken;
  instructor2Token = signAccessToken(instructor2User).accessToken;
  studentToken = signAccessToken(studentUser).accessToken;
  invigilatorToken = signAccessToken(invigilatorUser).accessToken;
});

after(async () => {
  // Clean up academic rows in reverse FK order
  try {
    if (enrollmentId) await pool.query(`DELETE FROM enrollments WHERE id = $1`, [enrollmentId]);
    if (offeringId) {
      await pool.query(`DELETE FROM course_offering_instructors WHERE course_offering_id = $1`, [offeringId]);
      await pool.query(`DELETE FROM course_offerings WHERE id = $1`, [offeringId]);
    }
    if (studentUser) await pool.query(`DELETE FROM student_profiles WHERE user_id = $1`, [studentUser.id]);
    if (instructor1User) {
      await pool.query(`DELETE FROM instructor_profiles WHERE user_id = $1`, [instructor1User.id]);
    }
    if (sectionId) await pool.query(`DELETE FROM sections WHERE id = $1`, [sectionId]);
    if (section2Id) await pool.query(`DELETE FROM sections WHERE id = $1`, [section2Id]);
    if (programId && courseId) {
      await pool.query(`DELETE FROM program_courses WHERE program_id = $1 AND course_id = $2`, [programId, courseId]);
    }
    if (courseId) await pool.query(`DELETE FROM courses WHERE id = $1`, [courseId]);
    if (termId) await pool.query(`DELETE FROM academic_terms WHERE id = $1`, [termId]);
    if (programId) await pool.query(`DELETE FROM programs WHERE id = $1`, [programId]);
    if (deptId) await pool.query(`DELETE FROM departments WHERE id = $1`, [deptId]);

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

describe('ExamGuard Academic Management Integration (Live Neon DB)', () => {
  it('enforces authentication and invigilator denial on academic endpoints', async () => {
    assert.equal((await api('GET', '/api/v1/academics/departments')).status, 401);
    assert.equal((await api('GET', '/api/v1/academics/departments', { token: invigilatorToken })).status, 403);
    assert.equal((await api('GET', '/api/v1/academics/departments', { token: studentToken })).status, 403);
  });

  it('manages departments, programs, academic terms, and courses with RBAC', async () => {
    // Exam coordinator cannot create department
    const denied = await api('POST', '/api/v1/academics/departments', {
      token: coordToken,
      body: { departmentCode: `D${tag}`, name: `Denied ${tag}` },
    });
    assert.equal(denied.status, 403);

    // Admin creates department
    const dept = await api('POST', '/api/v1/academics/departments', {
      token: adminToken,
      body: { departmentCode: `D${tag}`, name: `Computer Science ${tag}` },
    });
    assert.equal(dept.status, 201);
    deptId = dept.body.data.id;

    // Duplicate department code returns 409
    const dupDept = await api('POST', '/api/v1/academics/departments', {
      token: adminToken,
      body: { departmentCode: `D${tag}`, name: `Duplicate ${tag}` },
    });
    assert.equal(dupDept.status, 409);

    // Coordinator can read departments
    const listDepts = await api('GET', `/api/v1/academics/departments?search=${tag}`, {
      token: coordToken,
    });
    assert.equal(listDepts.status, 200);
    assert.equal(listDepts.body.data.length, 1);

    // Update department
    const updDept = await api('PATCH', `/api/v1/academics/departments/${deptId}`, {
      token: adminToken,
      body: { name: `Computing ${tag}` },
    });
    assert.equal(updDept.status, 200);
    assert.equal(updDept.body.data.name, `Computing ${tag}`);

    // Create program
    const prog = await api('POST', '/api/v1/academics/programs', {
      token: adminToken,
      body: { departmentId: deptId, programCode: `BS${tag}`, name: `BSCS ${tag}` },
    });
    assert.equal(prog.status, 201);
    programId = prog.body.data.id;

    // Create academic term
    const term = await api('POST', '/api/v1/academics/academic-terms', {
      token: adminToken,
      body: {
        termCode: `T${tag}`,
        name: `Fall ${tag}`,
        startsOn: '2026-09-01',
        endsOn: '2026-12-20',
        status: 'active',
      },
    });
    assert.equal(term.status, 201);
    termId = term.body.data.id;

    // Partial update with endsOn before existing startsOn fails with 400
    const badTermUpdate = await api('PATCH', `/api/v1/academics/academic-terms/${termId}`, {
      token: adminToken,
      body: { endsOn: '2026-08-01' },
    });
    assert.equal(badTermUpdate.status, 400);

    // Create course
    const course = await api('POST', '/api/v1/academics/courses', {
      token: adminToken,
      body: {
        departmentId: deptId,
        courseCode: `CS${tag}`,
        title: `Algorithms ${tag}`,
        credits: 3.5,
        description: 'Core algorithms course',
      },
    });
    assert.equal(course.status, 201);
    assert.equal(course.body.data.credits, 3.5);
    courseId = course.body.data.id;
  });

  it('links program-courses, manages sections, and enforces composite FKs on offerings', async () => {
    // Create two sections
    const s1 = await api('POST', '/api/v1/academics/sections', {
      token: adminToken,
      body: { programId, academicTermId: termId, sectionCode: `A${tag}`, name: `Section A ${tag}` },
    });
    assert.equal(s1.status, 201);
    sectionId = s1.body.data.id;

    const s2 = await api('POST', '/api/v1/academics/sections', {
      token: adminToken,
      body: { programId, academicTermId: termId, sectionCode: `B${tag}`, name: `Section B ${tag}` },
    });
    assert.equal(s2.status, 201);
    section2Id = s2.body.data.id;

    // Creating offering BEFORE linking program_courses must fail cleanly (400)
    const missingLink = await api('POST', '/api/v1/academics/course-offerings', {
      token: adminToken,
      body: { courseId, programId, academicTermId: termId, sectionId, status: 'open' },
    });
    assert.equal(missingLink.status, 400);
    assert.equal(missingLink.body.code, 'PROGRAM_COURSE_REQUIRED');

    // Link course to program
    const link = await api('POST', `/api/v1/academics/programs/${programId}/courses`, {
      token: adminToken,
      body: { courseId },
    });
    assert.equal(link.status, 201);

    // Verify listing from both sides
    const progCourses = await api('GET', `/api/v1/academics/programs/${programId}/courses`, {
      token: coordToken,
    });
    assert.equal(progCourses.status, 200);
    assert.equal(progCourses.body.data.length, 1);

    const courseProgs = await api('GET', `/api/v1/academics/courses/${courseId}/programs`, {
      token: coordToken,
    });
    assert.equal(courseProgs.status, 200);
    assert.equal(courseProgs.body.data.length, 1);

    // Create offering now succeeds
    const offering = await api('POST', '/api/v1/academics/course-offerings', {
      token: adminToken,
      body: { courseId, programId, academicTermId: termId, sectionId, status: 'open' },
    });
    assert.equal(offering.status, 201);
    offeringId = offering.body.data.id;

    // Deleting referenced section returns 409; deleting unreferenced section succeeds
    const refDel = await api('DELETE', `/api/v1/academics/sections/${sectionId}`, {
      token: adminToken,
    });
    assert.equal(refDel.status, 409);

    const freeDel = await api('DELETE', `/api/v1/academics/sections/${section2Id}`, {
      token: adminToken,
    });
    assert.equal(freeDel.status, 200);
    section2Id = null;

    // Unlinking referenced program-course returns 409
    const refUnlink = await api(
      'DELETE',
      `/api/v1/academics/programs/${programId}/courses/${courseId}`,
      { token: adminToken }
    );
    assert.equal(refUnlink.status, 409);
  });

  it('manages student & instructor profiles, assignments, enrollments, and object-level scoping', async () => {
    // Reject wrong role for student profile
    const badRole = await api('POST', '/api/v1/academics/student-profiles', {
      token: adminToken,
      body: {
        userId: instructor1User.id,
        studentNumber: `STU-BAD-${tag}`,
        programId,
      },
    });
    assert.equal(badRole.status, 400);

    // Create student profile
    const stuProf = await api('POST', '/api/v1/academics/student-profiles', {
      token: adminToken,
      body: {
        userId: studentUser.id,
        studentNumber: `STU-${tag}`,
        programId,
        admittedOn: '2026-09-01',
      },
    });
    assert.equal(stuProf.status, 201);

    // Student can view own profile via /me and /:userId, not list all
    assert.equal(
      (await api('GET', '/api/v1/academics/student-profiles/me', { token: studentToken })).status,
      200
    );
    assert.equal(
      (await api('GET', `/api/v1/academics/student-profiles/${studentUser.id}`, { token: studentToken })).status,
      200
    );
    assert.equal(
      (await api('GET', '/api/v1/academics/student-profiles', { token: studentToken })).status,
      403
    );

    // Create instructor profile
    const instProf = await api('POST', '/api/v1/academics/instructor-profiles', {
      token: adminToken,
      body: {
        userId: instructor1User.id,
        employeeNumber: `EMP-${tag}`,
        departmentId: deptId,
      },
    });
    assert.equal(instProf.status, 201);

    // Assign instructor1 to offering
    const assign = await api('POST', `/api/v1/academics/course-offerings/${offeringId}/instructors`, {
      token: adminToken,
      body: { instructorUserId: instructor1User.id },
    });
    assert.equal(assign.status, 201);

    // Duplicate assignment returns 409
    const dupAssign = await api('POST', `/api/v1/academics/course-offerings/${offeringId}/instructors`, {
      token: adminToken,
      body: { instructorUserId: instructor1User.id },
    });
    assert.equal(dupAssign.status, 409);

    // Instructor1 sees the offering; instructor2 (unassigned) gets 403
    const inst1Offering = await api('GET', `/api/v1/academics/course-offerings/${offeringId}`, {
      token: instructor1Token,
    });
    assert.equal(inst1Offering.status, 200);

    const inst2Offering = await api('GET', `/api/v1/academics/course-offerings/${offeringId}`, {
      token: instructor2Token,
    });
    assert.equal(inst2Offering.status, 403);

    // Enroll student
    const enroll = await api('POST', '/api/v1/academics/enrollments', {
      token: adminToken,
      body: { courseOfferingId: offeringId, studentUserId: studentUser.id },
    });
    assert.equal(enroll.status, 201);
    enrollmentId = enroll.body.data.id;

    // Duplicate enrollment returns 409
    const dupEnroll = await api('POST', '/api/v1/academics/enrollments', {
      token: adminToken,
      body: { courseOfferingId: offeringId, studentUserId: studentUser.id },
    });
    assert.equal(dupEnroll.status, 409);

    // Student sees own enrollment; instructor1 sees it; instructor2 gets 403
    assert.equal(
      (await api('GET', '/api/v1/academics/enrollments/me', { token: studentToken })).body.data.length,
      1
    );
    assert.equal(
      (await api('GET', `/api/v1/academics/enrollments/${enrollmentId}`, { token: instructor1Token })).status,
      200
    );
    assert.equal(
      (await api('GET', `/api/v1/academics/enrollments/${enrollmentId}`, { token: instructor2Token })).status,
      403
    );

    // Deleting referenced student profile returns 409
    const delStuRef = await api('DELETE', `/api/v1/academics/student-profiles/${studentUser.id}`, {
      token: adminToken,
    });
    assert.equal(delStuRef.status, 409);

    // Soft-withdraw enrollment
    const withdrawn = await api('DELETE', `/api/v1/academics/enrollments/${enrollmentId}`, {
      token: adminToken,
    });
    assert.equal(withdrawn.status, 200);
    assert.equal(withdrawn.body.data.status, 'withdrawn');

    // Soft-deactivate/cancel department, program, course, term, offering
    assert.equal((await api('DELETE', `/api/v1/academics/course-offerings/${offeringId}`, { token: adminToken })).body.data.status, 'cancelled');
    assert.equal((await api('DELETE', `/api/v1/academics/courses/${courseId}`, { token: adminToken })).body.data.status, 'inactive');
    assert.equal((await api('DELETE', `/api/v1/academics/academic-terms/${termId}`, { token: adminToken })).body.data.status, 'cancelled');
    assert.equal((await api('DELETE', `/api/v1/academics/programs/${programId}`, { token: adminToken })).body.data.status, 'inactive');
    assert.equal((await api('DELETE', `/api/v1/academics/departments/${deptId}`, { token: adminToken })).body.data.status, 'inactive');
  });

  it('verifies academic mutations wrote immutable audit_logs entries', async () => {
    const res = await pool.query(
      `SELECT action FROM audit_logs WHERE actor_user_id = $1 AND action LIKE 'academic.%'`,
      [adminUser.id]
    );
    const actions = new Set(res.rows.map((r) => r.action));
    assert.ok(actions.has('academic.department_created'));
    assert.ok(actions.has('academic.program_created'));
    assert.ok(actions.has('academic.term_created'));
    assert.ok(actions.has('academic.course_created'));
    assert.ok(actions.has('academic.program_course_linked'));
    assert.ok(actions.has('academic.section_created'));
    assert.ok(actions.has('academic.student_profile_created'));
    assert.ok(actions.has('academic.instructor_profile_created'));
    assert.ok(actions.has('academic.course_offering_created'));
    assert.ok(actions.has('academic.offering_instructor_assigned'));
    assert.ok(actions.has('academic.enrollment_created'));
    assert.ok(actions.has('academic.enrollment_withdrawn'));
  });
});
