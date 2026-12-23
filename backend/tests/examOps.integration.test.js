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

let adminUser, coordUser, invig1User, invig2User, stu1User, stu2User, instructorUser;
let adminToken, coordToken, invig1Token, invig2Token, stu1Token, stu2Token, instructorToken;

let deptId, progId, termId, course1Id, course2Id, sec1Id, sec2Id;
let off1Id, off2Id, off3Id;
let enroll1Id, enroll2Id;
let approvedPv1Id, approvedPv2Id, approvedPv3Id, draftPvId;
let room1Id, seat1Id, seat2Id;
let session1Id, session2Id, session3Id;
let assignment1Id, alloc1Id, incidentId;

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
  const email = `eo-${label}-${tag.toLowerCase()}@examguard.test`;
  createdEmails.push(email);
  const hash = await bcrypt.hash('TestPass!123', 10);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const roleRes = await client.query(`SELECT id FROM roles WHERE role_key = $1`, [roleKey]);
    const uRes = await client.query(
      `INSERT INTO users (email, password_hash, given_name, family_name, account_status)
       VALUES ($1, $2, $3, 'EOTest', 'active') RETURNING id, email`,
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

const seedApprovedPaperVersion = async (client, courseId, creatorId, label, status = 'approved') => {
  const qId = (
    await client.query(
      `INSERT INTO questions (course_id, created_by) VALUES ($1, $2) RETURNING id`,
      [courseId, creatorId]
    )
  ).rows[0].id;
  const qvId = (
    await client.query(
      `INSERT INTO question_versions (question_id, course_id, version_number, question_type, difficulty, prompt, default_marks, status, created_by)
       VALUES ($1, $2, 1, 'short_answer', 'easy', $3, 10, 'approved', $4) RETURNING id`,
      [qId, courseId, `Prompt ${label} ${tag}`, creatorId]
    )
  ).rows[0].id;
  const paperId = (
    await client.query(
      `INSERT INTO papers (course_id, title, created_by) VALUES ($1, $2, $3) RETURNING id`,
      [courseId, `Paper ${label} ${tag}`, creatorId]
    )
  ).rows[0].id;
  const pvId = (
    await client.query(
      `INSERT INTO paper_versions (paper_id, course_id, version_number, status, created_by)
       VALUES ($1, $2, 1, 'draft', $3) RETURNING id`,
      [paperId, courseId, creatorId]
    )
  ).rows[0].id;
  await client.query(
    `INSERT INTO paper_questions (paper_version_id, course_id, question_version_id, display_order, max_marks)
     VALUES ($1, $2, $3, 1, 10)`,
    [pvId, courseId, qvId]
  );
  if (status !== 'draft') {
    await client.query(`UPDATE paper_versions SET status = $1 WHERE id = $2`, [status, pvId]);
  }
  return pvId;
};

before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  adminUser = await seedUser('administrator', 'admin');
  coordUser = await seedUser('exam_coordinator', 'coord');
  invig1User = await seedUser('invigilator', 'inv1');
  invig2User = await seedUser('invigilator', 'inv2');
  stu1User = await seedUser('student', 'stu1');
  stu2User = await seedUser('student', 'stu2');
  instructorUser = await seedUser('instructor', 'inst');

  adminToken = signAccessToken(adminUser).accessToken;
  coordToken = signAccessToken(coordUser).accessToken;
  invig1Token = signAccessToken(invig1User).accessToken;
  invig2Token = signAccessToken(invig2User).accessToken;
  stu1Token = signAccessToken(stu1User).accessToken;
  stu2Token = signAccessToken(stu2User).accessToken;
  instructorToken = signAccessToken(instructorUser).accessToken;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    deptId = (
      await client.query(`INSERT INTO departments (department_code, name) VALUES ($1, $2) RETURNING id`, [
        `ED${tag}`,
        `EO Dept ${tag}`,
      ])
    ).rows[0].id;
    progId = (
      await client.query(
        `INSERT INTO programs (department_id, program_code, name) VALUES ($1, $2, $3) RETURNING id`,
        [deptId, `EP${tag}`, `EO Prog ${tag}`]
      )
    ).rows[0].id;
    termId = (
      await client.query(
        `INSERT INTO academic_terms (term_code, name, starts_on, ends_on, status)
         VALUES ($1, $2, '2026-09-01', '2026-12-31', 'active') RETURNING id`,
        [`ET${tag}`, `EO Term ${tag}`]
      )
    ).rows[0].id;
    course1Id = (
      await client.query(
        `INSERT INTO courses (department_id, course_code, title, credits) VALUES ($1, $2, $3, 3.0) RETURNING id`,
        [deptId, `EC1${tag}`, `EO Course 1 ${tag}`]
      )
    ).rows[0].id;
    course2Id = (
      await client.query(
        `INSERT INTO courses (department_id, course_code, title, credits) VALUES ($1, $2, $3, 3.0) RETURNING id`,
        [deptId, `EC2${tag}`, `EO Course 2 ${tag}`]
      )
    ).rows[0].id;
    await client.query(`INSERT INTO program_courses (program_id, course_id) VALUES ($1, $2), ($1, $3)`, [
      progId,
      course1Id,
      course2Id,
    ]);
    sec1Id = (
      await client.query(
        `INSERT INTO sections (program_id, academic_term_id, section_code, name) VALUES ($1, $2, $3, $4) RETURNING id`,
        [progId, termId, `S1${tag}`, `Sec 1 ${tag}`]
      )
    ).rows[0].id;
    sec2Id = (
      await client.query(
        `INSERT INTO sections (program_id, academic_term_id, section_code, name) VALUES ($1, $2, $3, $4) RETURNING id`,
        [progId, termId, `S2${tag}`, `Sec 2 ${tag}`]
      )
    ).rows[0].id;

    // off1: course1, sec1 | off2: course2, sec1 (same cohort!) | off3: course2, sec2 (different cohort)
    off1Id = (
      await client.query(
        `INSERT INTO course_offerings (course_id, program_id, academic_term_id, section_id, status)
         VALUES ($1, $2, $3, $4, 'open') RETURNING id`,
        [course1Id, progId, termId, sec1Id]
      )
    ).rows[0].id;
    off2Id = (
      await client.query(
        `INSERT INTO course_offerings (course_id, program_id, academic_term_id, section_id, status)
         VALUES ($1, $2, $3, $4, 'open') RETURNING id`,
        [course2Id, progId, termId, sec1Id]
      )
    ).rows[0].id;
    off3Id = (
      await client.query(
        `INSERT INTO course_offerings (course_id, program_id, academic_term_id, section_id, status)
         VALUES ($1, $2, $3, $4, 'open') RETURNING id`,
        [course2Id, progId, termId, sec2Id]
      )
    ).rows[0].id;

    await client.query(
      `INSERT INTO student_profiles (user_id, student_number, program_id) VALUES ($1, $2, $3), ($4, $5, $3)`,
      [stu1User.id, `ES1-${tag}`, progId, stu2User.id, `ES2-${tag}`]
    );
    await client.query(
      `INSERT INTO instructor_profiles (user_id, employee_number, department_id) VALUES ($1, $2, $3)`,
      [instructorUser.id, `EEMP-${tag}`, deptId]
    );
    await client.query(
      `INSERT INTO course_offering_instructors (course_offering_id, instructor_user_id, assigned_by)
       VALUES ($1, $2, $3)`,
      [off1Id, instructorUser.id, adminUser.id]
    );

    enroll1Id = (
      await client.query(
        `INSERT INTO enrollments (course_offering_id, student_user_id, status) VALUES ($1, $2, 'enrolled') RETURNING id`,
        [off1Id, stu1User.id]
      )
    ).rows[0].id;
    enroll2Id = (
      await client.query(
        `INSERT INTO enrollments (course_offering_id, student_user_id, status) VALUES ($1, $2, 'enrolled') RETURNING id`,
        [off1Id, stu2User.id]
      )
    ).rows[0].id;

    approvedPv1Id = await seedApprovedPaperVersion(client, course1Id, adminUser.id, 'P1', 'released');
    approvedPv2Id = await seedApprovedPaperVersion(client, course2Id, adminUser.id, 'P2', 'approved');
    approvedPv3Id = await seedApprovedPaperVersion(client, course2Id, adminUser.id, 'P3', 'approved');
    draftPvId = await seedApprovedPaperVersion(client, course1Id, adminUser.id, 'PD', 'draft');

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

describe('ExamGuard Exam Operations (Live Neon DB)', () => {
  it('manages rooms and bulk seats with capacity enforcement', async () => {
    // Student cannot manage rooms
    assert.equal((await api('GET', '/api/v1/rooms', { token: stu1Token })).status, 403);

    const room = await api('POST', '/api/v1/rooms', {
      token: coordToken,
      body: { roomCode: `ER${tag}`, building: 'Main', name: `Exam Hall ${tag}`, capacity: 1 },
    });
    assert.equal(room.status, 201);
    room1Id = room.body.data.id;

    const seats = await api('POST', `/api/v1/rooms/${room1Id}/seats/bulk`, {
      token: coordToken,
      body: {
        seats: [
          { seatCode: 'A1', rowLabel: 'A', seatNumber: 1 },
          { seatCode: 'A2', rowLabel: 'A', seatNumber: 2 },
        ],
      },
    });
    assert.equal(seats.status, 201);
    assert.equal(seats.body.data.length, 2);
    seat1Id = seats.body.data[0].id;
    seat2Id = seats.body.data[1].id;
  });

  it('schedules exam sessions, blocks draft papers and cohort conflicts', async () => {
    // Draft paper blocked by DB trigger
    const draftRes = await api('POST', '/api/v1/exam-sessions', {
      token: coordToken,
      body: {
        courseOfferingId: off1Id,
        paperVersionId: draftPvId,
        title: `Draft Fail ${tag}`,
        startsAt: '2026-12-28T09:00:00Z',
        endsAt: '2026-12-28T11:00:00Z',
      },
    });
    assert.equal(draftRes.status, 400);

    // Schedule session 1 (off1, sec1): 09:00 - 11:00
    const s1 = await api('POST', '/api/v1/exam-sessions', {
      token: coordToken,
      body: {
        courseOfferingId: off1Id,
        paperVersionId: approvedPv1Id,
        title: `Session 1 ${tag}`,
        startsAt: '2026-12-28T09:00:00Z',
        endsAt: '2026-12-28T11:00:00Z',
      },
    });
    assert.equal(s1.status, 201);
    session1Id = s1.body.data.id;

    // Overlapping session for SAME SECTION (off2, sec1): 10:00 - 12:00 -> 409 SCHEDULE_CONFLICT
    const secConflict = await api('POST', '/api/v1/exam-sessions', {
      token: coordToken,
      body: {
        courseOfferingId: off2Id,
        paperVersionId: approvedPv2Id,
        title: `Cohort Conflict ${tag}`,
        startsAt: '2026-12-28T10:00:00Z',
        endsAt: '2026-12-28T12:00:00Z',
      },
    });
    assert.equal(secConflict.status, 409);
    assert.equal(secConflict.body.code, 'SCHEDULE_CONFLICT');

    // Overlapping session for DIFFERENT SECTION (off3, sec2): 10:00 - 12:00 -> allowed!
    const s2 = await api('POST', '/api/v1/exam-sessions', {
      token: coordToken,
      body: {
        courseOfferingId: off3Id,
        paperVersionId: approvedPv2Id,
        title: `Session 2 ${tag}`,
        startsAt: '2026-12-28T10:00:00Z',
        endsAt: '2026-12-28T12:00:00Z',
      },
    });
    assert.equal(s2.status, 201);
    session2Id = s2.body.data.id;

    // Non-overlapping session 3 for off3 (sec2): 13:00 - 15:00
    const s3 = await api('POST', '/api/v1/exam-sessions', {
      token: coordToken,
      body: {
        courseOfferingId: off3Id,
        paperVersionId: approvedPv3Id,
        title: `Session 3 ${tag}`,
        startsAt: '2026-12-28T13:00:00Z',
        endsAt: '2026-12-28T15:00:00Z',
      },
    });
    assert.equal(s3.status, 201);
    session3Id = s3.body.data.id;
  });

  it('prevents room double-booking, invigilator double-booking, and conflicting reschedules', async () => {
    // Assign room1 to session1 (09-11) and session3 (13-15)
    assert.equal(
      (await api('POST', `/api/v1/exam-sessions/${session1Id}/rooms`, { token: coordToken, body: { roomId: room1Id } })).status,
      201
    );
    assert.equal(
      (await api('POST', `/api/v1/exam-sessions/${session3Id}/rooms`, { token: coordToken, body: { roomId: room1Id } })).status,
      201
    );

    // Assigning room1 to overlapping session2 (10-12) -> 409 ROOM_CONFLICT
    const roomConflict = await api('POST', `/api/v1/exam-sessions/${session2Id}/rooms`, {
      token: coordToken,
      body: { roomId: room1Id },
    });
    assert.equal(roomConflict.status, 409);
    assert.equal(roomConflict.body.code, 'ROOM_CONFLICT');

    // Rescheduling session3 (13-15, sec2) into 09:00-10:00 (free for sec2, but overlaps session1 holding room1!) -> 409 ROOM_CONFLICT
    const badResched = await api('PATCH', `/api/v1/exam-sessions/${session3Id}`, {
      token: coordToken,
      body: { startsAt: '2026-12-28T09:00:00Z', endsAt: '2026-12-28T10:00:00Z' },
    });
    assert.equal(badResched.status, 409);
    assert.equal(badResched.body.code, 'ROOM_CONFLICT');

    // Assign invig1 to session1/room1 (09-11)
    const invAssign = await api('POST', `/api/v1/exam-sessions/${session1Id}/invigilators`, {
      token: coordToken,
      body: { roomId: room1Id, invigilatorUserId: invig1User.id },
    });
    assert.equal(invAssign.status, 201);
    assignment1Id = invAssign.body.data.id;

    // Assign non-invigilator -> 400
    const badRole = await api('POST', `/api/v1/exam-sessions/${session3Id}/invigilators`, {
      token: coordToken,
      body: { roomId: room1Id, invigilatorUserId: stu1User.id },
    });
    assert.equal(badRole.status, 400);

    // Reschedule session3? Assign a new room for session2 to test direct invigilator conflict!
    const room2 = await api('POST', '/api/v1/rooms', {
      token: coordToken,
      body: { roomCode: `ER2${tag}`, building: 'Main', name: `Exam Hall 2 ${tag}`, capacity: 10 },
    });
    assert.equal(room2.status, 201);
    const room2Id = room2.body.data.id;
    assert.equal(
      (await api('POST', `/api/v1/exam-sessions/${session2Id}/rooms`, { token: coordToken, body: { roomId: room2Id } })).status,
      201
    );

    // Assigning invig1 to overlapping session2/room2 (10-12) -> 409 INVIGILATOR_CONFLICT
    const invConflict = await api('POST', `/api/v1/exam-sessions/${session2Id}/invigilators`, {
      token: coordToken,
      body: { roomId: room2Id, invigilatorUserId: invig1User.id },
    });
    assert.equal(invConflict.status, 409);
    assert.equal(invConflict.body.code, 'INVIGILATOR_CONFLICT');

    // Invig1 can view own assignments and self-confirm
    const myAss = await api('GET', '/api/v1/exam-sessions/my-assignments', { token: invig1Token });
    assert.equal(myAss.status, 200);
    assert.equal(myAss.body.data.length, 1);

    const confirm = await api('PATCH', `/api/v1/exam-sessions/invigilator-assignments/${assignment1Id}`, {
      token: invig1Token,
      body: { assignmentStatus: 'confirmed' },
    });
    assert.equal(confirm.status, 200);
    assert.equal(confirm.body.data.assignmentStatus, 'confirmed');

    // Invig1 cannot cancel own assignment
    assert.equal(
      (
        await api('PATCH', `/api/v1/exam-sessions/invigilator-assignments/${assignment1Id}`, {
          token: invig1Token,
          body: { assignmentStatus: 'cancelled' },
        })
      ).status,
      403
    );
  });

  it('enforces room capacity on seat allocations and scopes student seating view', async () => {
    // Allocate seat1 to stu1 (room1 capacity is 1)
    const a1 = await api('POST', `/api/v1/exam-sessions/${session1Id}/seat-allocations`, {
      token: coordToken,
      body: { enrollmentId: enroll1Id, roomId: room1Id, seatId: seat1Id },
    });
    assert.equal(a1.status, 201);
    alloc1Id = a1.body.data.id;

    // Second allocation in room1 hits DB capacity trigger -> 409 ROOM_CAPACITY_EXCEEDED
    const capErr = await api('POST', `/api/v1/exam-sessions/${session1Id}/seat-allocations`, {
      token: coordToken,
      body: { enrollmentId: enroll2Id, roomId: room1Id, seatId: seat2Id },
    });
    assert.equal(capErr.status, 409);
    assert.equal(capErr.body.code, 'ROOM_CAPACITY_EXCEEDED');

    // Student1 sees only own seat allocation
    const stuSeats = await api('GET', `/api/v1/exam-sessions/${session1Id}/seat-allocations`, {
      token: stu1Token,
    });
    assert.equal(stuSeats.status, 200);
    assert.equal(stuSeats.body.data.length, 1);
    assert.equal(stuSeats.body.data[0].studentUserId, stu1User.id);
  });

  it('manages attendance and incidents with invigilator duty scoping and history audit', async () => {
    // Unassigned invig2 denied attendance & incident reporting for session1
    assert.equal(
      (
        await api('PUT', `/api/v1/exam-sessions/${session1Id}/attendance`, {
          token: invig2Token,
          body: { enrollmentId: enroll1Id, attendanceStatus: 'present' },
        })
      ).status,
      403
    );
    assert.equal(
      (
        await api('POST', '/api/v1/incidents', {
          token: invig2Token,
          body: { examSessionId: session1Id, roomId: room1Id, category: 'disruption', description: 'Noise' },
        })
      ).status,
      403
    );

    // Assigned invig1 marks bulk attendance
    const att = await api('POST', `/api/v1/exam-sessions/${session1Id}/attendance/bulk`, {
      token: invig1Token,
      body: {
        records: [
          { enrollmentId: enroll1Id, attendanceStatus: 'present' },
          { enrollmentId: enroll2Id, attendanceStatus: 'late', notes: 'Arrived 10 min late' },
        ],
      },
    });
    assert.equal(att.status, 200);
    assert.equal(att.body.data.length, 2);

    // Student1 sees only own attendance
    const stuAtt = await api('GET', `/api/v1/exam-sessions/${session1Id}/attendance`, {
      token: stu1Token,
    });
    assert.equal(stuAtt.status, 200);
    assert.equal(stuAtt.body.data.length, 1);
    assert.equal(stuAtt.body.data[0].attendanceStatus, 'present');

    // Assigned invig1 reports incident
    const inc = await api('POST', '/api/v1/incidents', {
      token: invig1Token,
      body: {
        examSessionId: session1Id,
        enrollmentId: enroll2Id,
        roomId: room1Id,
        category: 'late_arrival',
        description: 'Student arrived 10 minutes after start',
      },
    });
    assert.equal(inc.status, 201);
    incidentId = inc.body.data.id;
    assert.equal(inc.body.data.status, 'open');

    // Invig1 cannot resolve incidents (coordinator/admin only)
    assert.equal(
      (
        await api('PATCH', `/api/v1/incidents/${incidentId}/status`, {
          token: invig1Token,
          body: { status: 'resolved', resolutionNotes: 'Not allowed' },
        })
      ).status,
      403
    );

    // Coordinator moves open -> under_review -> resolved
    const rev = await api('PATCH', `/api/v1/incidents/${incidentId}/status`, {
      token: coordToken,
      body: { status: 'under_review' },
    });
    assert.equal(rev.status, 200);
    assert.equal(rev.body.data.resolvedBy, null);

    const resolved = await api('PATCH', `/api/v1/incidents/${incidentId}/status`, {
      token: coordToken,
      body: { status: 'resolved', resolutionNotes: 'Warning issued and documented' },
    });
    assert.equal(resolved.status, 200);
    assert.equal(resolved.body.data.status, 'resolved');
    assert.equal(resolved.body.data.resolvedBy, coordUser.id);
    assert.ok(resolved.body.data.resolvedAt);

    // Verify exam_session_history recorded creation and room assignment
    const hist = await api('GET', `/api/v1/exam-sessions/${session1Id}/history`, { token: coordToken });
    assert.equal(hist.status, 200);
    assert.ok(hist.body.data.some((h) => h.eventType === 'created'));
    assert.ok(hist.body.data.some((h) => h.eventType === 'room_changed'));

    // Those concerned were told without anyone sending a message
    const notes = await api('GET', '/api/v1/notifications', { token: invig1Token });
    assert.ok(notes.body.data.some((n) => n.notificationType === 'assignment' && n.referenceId === session1Id));

    // Coordinators can look up invigilators; others cannot
    const people = await api('GET', '/api/v1/exam-sessions/invigilators', { token: coordToken });
    assert.equal(people.status, 200);
    assert.deepEqual(Object.keys(people.body.data[0]).sort(), ['email', 'familyName', 'givenName', 'id']);
    assert.equal((await api('GET', '/api/v1/exam-sessions/invigilators', { token: invig1Token })).status, 403);

    // A cancelled duty cannot be confirmed by the invigilator
    const [duty] = (await api('GET', `/api/v1/exam-sessions/${session1Id}/invigilators`, { token: coordToken })).body.data;
    const dutyPath = `/api/v1/exam-sessions/invigilator-assignments/${duty.id}`;
    await api('PATCH', dutyPath, { token: coordToken, body: { assignmentStatus: 'cancelled' } });
    assert.equal((await api('PATCH', dutyPath, { token: invig1Token, body: { assignmentStatus: 'confirmed' } })).status, 409);
    await api('PATCH', dutyPath, { token: coordToken, body: { assignmentStatus: 'assigned' } });

    // A finished exam keeps its details, rooms and seats
    assert.equal((await api('PATCH', `/api/v1/exam-sessions/${session1Id}`, { token: coordToken, body: { status: 'completed' } })).status, 200);
    assert.equal((await api('PATCH', `/api/v1/exam-sessions/${session1Id}`, { token: coordToken, body: { title: 'Changed' } })).status, 409);
    assert.equal((await api('DELETE', `/api/v1/exam-sessions/${session1Id}/rooms/${room1Id}`, { token: coordToken })).status, 409);
    const seats = await api('GET', `/api/v1/exam-sessions/${session1Id}/seat-allocations`, { token: coordToken });
    assert.equal(
      (await api('DELETE', `/api/v1/exam-sessions/${session1Id}/seat-allocations/${seats.body.data[0].id}`, { token: coordToken })).status,
      409
    );

    // Instructor assigned to off1 can read session1
    assert.equal(
      (await api('GET', `/api/v1/exam-sessions/${session1Id}`, { token: instructorToken })).status,
      200
    );
  });
});
