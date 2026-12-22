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

// ===========================================================================
// Mappers
// ===========================================================================
const mapRoom = (r) => ({
  id: r.id,
  roomCode: r.room_code,
  building: r.building,
  name: r.name,
  capacity: r.capacity,
  status: r.status,
  ...(r.seat_count !== undefined ? { seatCount: Number(r.seat_count) } : {}),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapSeat = (r) => ({
  id: r.id,
  roomId: r.room_id,
  seatCode: r.seat_code,
  rowLabel: r.row_label,
  seatNumber: r.seat_number,
  createdAt: r.created_at,
});

const mapSession = (r) => ({
  id: r.id,
  courseOfferingId: r.course_offering_id,
  courseId: r.course_id,
  courseCode: r.course_code || null,
  courseTitle: r.course_title || null,
  sectionId: r.section_id || null,
  sectionCode: r.section_code || null,
  academicTermId: r.academic_term_id || null,
  termCode: r.term_code || null,
  paperVersionId: r.paper_version_id,
  paperId: r.paper_id || null,
  paperTitle: r.paper_title || null,
  paperVersionNumber: r.paper_version_number || null,
  title: r.title,
  startsAt: r.starts_at,
  endsAt: r.ends_at,
  status: r.status,
  createdBy: r.created_by,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapSessionHistory = (r) => ({
  id: r.id,
  examSessionId: r.exam_session_id,
  eventType: r.event_type,
  details: r.details,
  reason: r.reason,
  changedBy: r.changed_by,
  changedByName: r.changed_by_name || null,
  changedAt: r.changed_at,
});

const mapSessionRoom = (r) => ({
  examSessionId: r.exam_session_id,
  roomId: r.room_id,
  roomCode: r.room_code,
  building: r.building,
  name: r.name,
  capacity: r.capacity,
  roomStatus: r.room_status,
  allocatedSeats: r.allocated_seats !== undefined ? Number(r.allocated_seats) : undefined,
  assignedBy: r.assigned_by,
  assignedAt: r.assigned_at,
});

const mapSeatAllocation = (r) => ({
  id: r.id,
  examSessionId: r.exam_session_id,
  courseOfferingId: r.course_offering_id,
  enrollmentId: r.enrollment_id,
  studentUserId: r.student_user_id || null,
  studentNumber: r.student_number || null,
  studentName: r.student_name || null,
  roomId: r.room_id,
  roomCode: r.room_code || null,
  building: r.building || null,
  seatId: r.seat_id,
  seatCode: r.seat_code || null,
  rowLabel: r.row_label || null,
  seatNumber: r.seat_number || null,
  assignedBy: r.assigned_by,
  assignedAt: r.assigned_at,
});

const mapInvigilatorAssignment = (r) => ({
  id: r.id,
  examSessionId: r.exam_session_id,
  sessionTitle: r.session_title || null,
  startsAt: r.starts_at || null,
  endsAt: r.ends_at || null,
  sessionStatus: r.session_status || null,
  roomId: r.room_id,
  roomCode: r.room_code || null,
  building: r.building || null,
  invigilatorUserId: r.invigilator_user_id,
  invigilatorName: r.invigilator_name || null,
  invigilatorEmail: r.invigilator_email || null,
  assignmentStatus: r.assignment_status,
  assignedBy: r.assigned_by,
  assignedAt: r.assigned_at,
});

const mapAttendance = (r) => ({
  id: r.id,
  examSessionId: r.exam_session_id,
  courseOfferingId: r.course_offering_id,
  enrollmentId: r.enrollment_id,
  studentUserId: r.student_user_id || null,
  studentNumber: r.student_number || null,
  studentName: r.student_name || null,
  attendanceStatus: r.attendance_status,
  markedBy: r.marked_by,
  markedByName: r.marked_by_name || null,
  markedAt: r.marked_at,
  notes: r.notes,
});

const mapIncident = (r) => ({
  id: r.id,
  examSessionId: r.exam_session_id,
  sessionTitle: r.session_title || null,
  courseOfferingId: r.course_offering_id,
  enrollmentId: r.enrollment_id,
  studentNumber: r.student_number || null,
  roomId: r.room_id,
  roomCode: r.room_code || null,
  category: r.category,
  description: r.description,
  status: r.status,
  reportedBy: r.reported_by,
  reportedByName: r.reported_by_name || null,
  reportedAt: r.reported_at,
  resolvedBy: r.resolved_by,
  resolvedByName: r.resolved_by_name || null,
  resolvedAt: r.resolved_at,
  resolutionNotes: r.resolution_notes,
});

// ===========================================================================
// Locking & Conflict Queries
// ===========================================================================
const lockCourseOffering = async (offeringId, client) => {
  const res = await client.query(
    `SELECT co.id, co.course_id, co.section_id, co.academic_term_id, co.status
       FROM course_offerings co
      WHERE co.id = $1
      FOR UPDATE`,
    [offeringId]
  );
  return res.rows[0] || null;
};

const lockSection = async (sectionId, client) => {
  const res = await client.query(`SELECT id FROM sections WHERE id = $1 FOR UPDATE`, [sectionId]);
  return res.rows[0] || null;
};

const lockRoom = async (roomId, client) => {
  const res = await client.query(
    `SELECT id, room_code, capacity, status FROM rooms WHERE id = $1 FOR UPDATE`,
    [roomId]
  );
  return res.rows[0] || null;
};

const lockUserWithRoles = async (userId, client) => {
  const res = await client.query(
    `SELECT u.id, u.email, u.account_status
       FROM users u
      WHERE u.id = $1
      FOR UPDATE`,
    [userId]
  );
  if (!res.rows[0]) return null;
  const rolesRes = await client.query(
    `SELECT r.role_key
       FROM user_roles ur
       JOIN roles r ON r.id = ur.role_id
      WHERE ur.user_id = $1`,
    [userId]
  );
  return {
    ...res.rows[0],
    roles: rolesRes.rows.map((r) => r.role_key),
  };
};

// Serialize overlapping exam checks per room/section/user using sorted locks
const findOverlappingOfferingOrSectionSessions = async (
  { courseOfferingId, sectionId, startsAt, endsAt, excludeSessionId = null },
  client
) => {
  const params = [courseOfferingId, sectionId, startsAt, endsAt];
  let excludeSql = '';
  if (excludeSessionId) {
    params.push(excludeSessionId);
    excludeSql = `AND es.id <> $5`;
  }
  const res = await client.query(
    `SELECT es.id, es.title, es.course_offering_id, co.section_id, es.starts_at, es.ends_at
       FROM exam_sessions es
       JOIN course_offerings co ON co.id = es.course_offering_id
      WHERE es.status <> 'cancelled'
        AND es.starts_at < $4::timestamptz
        AND es.ends_at > $3::timestamptz
        AND (es.course_offering_id = $1 OR co.section_id = $2)
        ${excludeSql}
      LIMIT 1`,
    params
  );
  return res.rows[0] || null;
};

const findOverlappingRoomSessions = async ({ roomId, startsAt, endsAt, excludeSessionId = null }, client) => {
  const params = [roomId, startsAt, endsAt];
  let excludeSql = '';
  if (excludeSessionId) {
    params.push(excludeSessionId);
    excludeSql = `AND es.id <> $4`;
  }
  const res = await client.query(
    `SELECT es.id, es.title, es.starts_at, es.ends_at, r.room_code
       FROM session_rooms sr
       JOIN exam_sessions es ON es.id = sr.exam_session_id
       JOIN rooms r ON r.id = sr.room_id
      WHERE sr.room_id = $1
        AND es.status <> 'cancelled'
        AND es.starts_at < $3::timestamptz
        AND es.ends_at > $2::timestamptz
        ${excludeSql}
      LIMIT 1`,
    params
  );
  return res.rows[0] || null;
};

const findOverlappingInvigilatorAssignments = async (
  { invigilatorUserId, startsAt, endsAt, excludeAssignmentId = null, excludeSessionId = null },
  client
) => {
  const params = [invigilatorUserId, startsAt, endsAt];
  let idx = 4;
  let excludeSql = '';
  if (excludeAssignmentId) {
    params.push(excludeAssignmentId);
    excludeSql += ` AND ia.id <> $${idx++}`;
  }
  if (excludeSessionId) {
    params.push(excludeSessionId);
    excludeSql += ` AND ia.exam_session_id <> $${idx++}`;
  }
  const res = await client.query(
    `SELECT ia.id, ia.exam_session_id, ia.room_id, es.title, es.starts_at, es.ends_at, r.room_code
       FROM invigilator_assignments ia
       JOIN exam_sessions es ON es.id = ia.exam_session_id
       JOIN rooms r ON r.id = ia.room_id
      WHERE ia.invigilator_user_id = $1
        AND ia.assignment_status <> 'cancelled'
        AND es.status <> 'cancelled'
        AND es.starts_at < $3::timestamptz
        AND es.ends_at > $2::timestamptz
        ${excludeSql}
      LIMIT 1`,
    params
  );
  return res.rows[0] || null;
};

const isInvigilatorAssignedToSession = async (examSessionId, userId, roomId = null, client = pool) => {
  const params = [examSessionId, userId];
  let roomSql = '';
  if (roomId) {
    params.push(roomId);
    roomSql = `AND room_id = $3`;
  }
  const res = await client.query(
    `SELECT 1 FROM invigilator_assignments
      WHERE exam_session_id = $1
        AND invigilator_user_id = $2
        AND assignment_status <> 'cancelled'
        ${roomSql}
      LIMIT 1`,
    params
  );
  return res.rowCount > 0;
};

const isStudentEnrolledInSession = async (examSessionId, studentUserId, client = pool) => {
  const res = await client.query(
    `SELECT 1
       FROM exam_sessions es
       JOIN enrollments e ON e.course_offering_id = es.course_offering_id
      WHERE es.id = $1
        AND e.student_user_id = $2
        AND e.status IN ('enrolled', 'completed')
      LIMIT 1`,
    [examSessionId, studentUserId]
  );
  return res.rowCount > 0;
};

const isInstructorAssignedToSession = async (examSessionId, instructorUserId, client = pool) => {
  const res = await client.query(
    `SELECT 1
       FROM exam_sessions es
       JOIN course_offering_instructors coi ON coi.course_offering_id = es.course_offering_id
      WHERE es.id = $1
        AND coi.instructor_user_id = $2
      LIMIT 1`,
    [examSessionId, instructorUserId]
  );
  return res.rowCount > 0;
};

// ===========================================================================
// Rooms & Seats
// ===========================================================================
const listRooms = async ({ page, limit, search, status, building }, client = pool) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (search) {
    params.push(`%${search}%`);
    where.push(`(r.room_code ILIKE $${idx} OR r.name ILIKE $${idx} OR COALESCE(r.building, '') ILIKE $${idx})`);
    idx += 1;
  }
  if (status) {
    params.push(status);
    where.push(`r.status = $${idx++}`);
  }
  if (building) {
    params.push(building);
    where.push(`lower(btrim(r.building)) = lower(btrim($${idx++}))`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const count = await client.query(`SELECT COUNT(*)::int AS total FROM rooms r ${whereSql}`, params);
  const rows = await client.query(
    `SELECT r.*, (SELECT COUNT(*)::int FROM seats s WHERE s.room_id = r.id) AS seat_count
       FROM rooms r
     ${whereSql}
      ORDER BY r.room_code ASC
      LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapRoom), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findRoomById = async (id, client = pool) => {
  const res = await client.query(
    `SELECT r.*, (SELECT COUNT(*)::int FROM seats s WHERE s.room_id = r.id) AS seat_count
       FROM rooms r
      WHERE r.id = $1`,
    [id]
  );
  return res.rows[0] ? mapRoom(res.rows[0]) : null;
};

const createRoom = async ({ roomCode, building, name, capacity, status }, client = pool) => {
  const res = await client.query(
    `INSERT INTO rooms (room_code, building, name, capacity, status)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [roomCode, building, name, capacity, status]
  );
  return findRoomById(res.rows[0].id, client);
};

const updateRoom = async (id, fields, client = pool) => {
  const { setClauses, params, nextIdx } = buildUpdateSet(fields, {
    roomCode: 'room_code',
    building: 'building',
    name: 'name',
    capacity: 'capacity',
    status: 'status',
  });
  if (!setClauses.length) return null;
  const res = await client.query(
    `UPDATE rooms SET ${setClauses.join(', ')} WHERE id = $${nextIdx} RETURNING id`,
    [...params, id]
  );
  return res.rows[0] ? findRoomById(res.rows[0].id, client) : null;
};

const listRoomSeats = async (roomId, client = pool) => {
  const res = await client.query(
    `SELECT * FROM seats WHERE room_id = $1 ORDER BY row_label ASC NULLS LAST, seat_number ASC NULLS LAST, seat_code ASC`,
    [roomId]
  );
  return res.rows.map(mapSeat);
};

const createSeat = async (roomId, { seatCode, rowLabel, seatNumber }, client = pool) => {
  const res = await client.query(
    `INSERT INTO seats (room_id, seat_code, row_label, seat_number)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [roomId, seatCode, rowLabel, seatNumber]
  );
  return mapSeat(res.rows[0]);
};

const updateSeat = async (roomId, seatId, fields, client = pool) => {
  const { setClauses, params, nextIdx } = buildUpdateSet(fields, {
    seatCode: 'seat_code',
    rowLabel: 'row_label',
    seatNumber: 'seat_number',
  });
  if (!setClauses.length) return null;
  const res = await client.query(
    `UPDATE seats SET ${setClauses.join(', ')} WHERE id = $${nextIdx} AND room_id = $${nextIdx + 1} RETURNING *`,
    [...params, seatId, roomId]
  );
  return res.rows[0] ? mapSeat(res.rows[0]) : null;
};

const deleteSeat = async (roomId, seatId, client = pool) => {
  const res = await client.query(
    `DELETE FROM seats WHERE id = $1 AND room_id = $2 RETURNING id`,
    [seatId, roomId]
  );
  return res.rowCount > 0;
};

// ===========================================================================
// Exam Sessions & History
// ===========================================================================
const SESSION_SELECT = `
  SELECT es.*,
         c.course_code, c.title AS course_title,
         co.section_id, co.academic_term_id,
         sec.section_code,
         at.term_code,
         pv.paper_id, pv.version_number AS paper_version_number,
         p.title AS paper_title
    FROM exam_sessions es
    JOIN course_offerings co ON co.id = es.course_offering_id
    JOIN courses c ON c.id = es.course_id
    JOIN sections sec ON sec.id = co.section_id
    JOIN academic_terms at ON at.id = co.academic_term_id
    JOIN paper_versions pv ON pv.id = es.paper_version_id
    JOIN papers p ON p.id = pv.paper_id
`;

const listSessions = async (
  { page, limit, search, courseOfferingId, courseId, academicTermId, status, from, to },
  { scopeInvigilatorUserId = null, scopeInstructorUserId = null, scopeStudentUserId = null } = {},
  client = pool
) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (search) {
    params.push(`%${search}%`);
    where.push(`(es.title ILIKE $${idx} OR c.course_code ILIKE $${idx} OR c.title ILIKE $${idx})`);
    idx += 1;
  }
  if (courseOfferingId) {
    params.push(courseOfferingId);
    where.push(`es.course_offering_id = $${idx++}`);
  }
  if (courseId) {
    params.push(courseId);
    where.push(`es.course_id = $${idx++}`);
  }
  if (academicTermId) {
    params.push(academicTermId);
    where.push(`co.academic_term_id = $${idx++}`);
  }
  if (status) {
    params.push(status);
    where.push(`es.status = $${idx++}`);
  }
  if (from) {
    params.push(from);
    where.push(`es.ends_at >= $${idx++}::timestamptz`);
  }
  if (to) {
    params.push(to);
    where.push(`es.starts_at <= $${idx++}::timestamptz`);
  }
  if (scopeInvigilatorUserId) {
    params.push(scopeInvigilatorUserId);
    where.push(
      `EXISTS (
         SELECT 1 FROM invigilator_assignments ia
          WHERE ia.exam_session_id = es.id
            AND ia.invigilator_user_id = $${idx++}
            AND ia.assignment_status <> 'cancelled'
       )`
    );
  } else if (scopeInstructorUserId) {
    params.push(scopeInstructorUserId);
    where.push(
      `EXISTS (
         SELECT 1 FROM course_offering_instructors coi
          WHERE coi.course_offering_id = es.course_offering_id
            AND coi.instructor_user_id = $${idx++}
       )`
    );
  } else if (scopeStudentUserId) {
    params.push(scopeStudentUserId);
    where.push(
      `EXISTS (
         SELECT 1 FROM enrollments e
          WHERE e.course_offering_id = es.course_offering_id
            AND e.student_user_id = $${idx++}
            AND e.status IN ('enrolled', 'completed')
       )`
    );
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const count = await client.query(
    `SELECT COUNT(*)::int AS total
       FROM exam_sessions es
       JOIN course_offerings co ON co.id = es.course_offering_id
       JOIN courses c ON c.id = es.course_id
     ${whereSql}`,
    params
  );
  const rows = await client.query(
    `${SESSION_SELECT} ${whereSql} ORDER BY es.starts_at ASC, es.id ASC LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapSession), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findSessionById = async (id, client = pool) => {
  const res = await client.query(`${SESSION_SELECT} WHERE es.id = $1`, [id]);
  return res.rows[0] ? mapSession(res.rows[0]) : null;
};

const lockSessionById = async (id, client) => {
  const res = await client.query(`SELECT * FROM exam_sessions WHERE id = $1 FOR UPDATE`, [id]);
  return res.rows[0] || null;
};

const createSession = async (
  { courseOfferingId, courseId, paperVersionId, title, startsAt, endsAt, createdBy },
  client = pool
) => {
  const res = await client.query(
    `INSERT INTO exam_sessions (
        course_offering_id, course_id, paper_version_id, title, starts_at, ends_at, status, created_by
     )
     VALUES ($1, $2, $3, $4, $5::timestamptz, $6::timestamptz, 'scheduled', $7)
     RETURNING id`,
    [courseOfferingId, courseId, paperVersionId, title, startsAt, endsAt, createdBy]
  );
  return findSessionById(res.rows[0].id, client);
};

const updateSession = async (id, fields, client = pool) => {
  const { setClauses, params, nextIdx } = buildUpdateSet(fields, {
    title: 'title',
    paperVersionId: 'paper_version_id',
    startsAt: 'starts_at',
    endsAt: 'ends_at',
    status: 'status',
  });
  if (!setClauses.length) return null;
  const res = await client.query(
    `UPDATE exam_sessions SET ${setClauses.join(', ')} WHERE id = $${nextIdx} RETURNING id`,
    [...params, id]
  );
  return res.rows[0] ? findSessionById(res.rows[0].id, client) : null;
};

const createSessionHistory = async ({ examSessionId, eventType, details = {}, reason = null, changedBy }, client = pool) => {
  const res = await client.query(
    `INSERT INTO exam_session_history (exam_session_id, event_type, details, reason, changed_by)
     VALUES ($1, $2, $3::jsonb, $4, $5)
     RETURNING *`,
    [examSessionId, eventType, JSON.stringify(details), reason, changedBy]
  );
  return mapSessionHistory(res.rows[0]);
};

const listSessionHistory = async (examSessionId, client = pool) => {
  const res = await client.query(
    `SELECT h.*, (u.given_name || ' ' || u.family_name) AS changed_by_name
       FROM exam_session_history h
       LEFT JOIN users u ON u.id = h.changed_by
      WHERE h.exam_session_id = $1
      ORDER BY h.changed_at DESC, h.id DESC`,
    [examSessionId]
  );
  return res.rows.map(mapSessionHistory);
};

// ===========================================================================
// Session Rooms
// ===========================================================================
const listSessionRooms = async (examSessionId, client = pool) => {
  const res = await client.query(
    `SELECT sr.*, r.room_code, r.building, r.name, r.capacity, r.status AS room_status,
            (SELECT COUNT(*)::int FROM seat_allocations sa
              WHERE sa.exam_session_id = sr.exam_session_id AND sa.room_id = sr.room_id) AS allocated_seats
       FROM session_rooms sr
       JOIN rooms r ON r.id = sr.room_id
      WHERE sr.exam_session_id = $1
      ORDER BY r.room_code ASC`,
    [examSessionId]
  );
  return res.rows.map(mapSessionRoom);
};

const findSessionRoom = async (examSessionId, roomId, client = pool) => {
  const res = await client.query(
    `SELECT sr.*, r.room_code, r.building, r.name, r.capacity, r.status AS room_status
       FROM session_rooms sr
       JOIN rooms r ON r.id = sr.room_id
      WHERE sr.exam_session_id = $1 AND sr.room_id = $2`,
    [examSessionId, roomId]
  );
  return res.rows[0] ? mapSessionRoom(res.rows[0]) : null;
};

const assignSessionRoom = async (examSessionId, roomId, assignedBy, client = pool) => {
  await client.query(
    `INSERT INTO session_rooms (exam_session_id, room_id, assigned_by) VALUES ($1, $2, $3)`,
    [examSessionId, roomId, assignedBy]
  );
  return findSessionRoom(examSessionId, roomId, client);
};

const removeSessionRoom = async (examSessionId, roomId, client = pool) => {
  const res = await client.query(
    `DELETE FROM session_rooms WHERE exam_session_id = $1 AND room_id = $2 RETURNING room_id`,
    [examSessionId, roomId]
  );
  return res.rowCount > 0;
};

// ===========================================================================
// Seat Allocations
// ===========================================================================
const ALLOCATION_SELECT = `
  SELECT sa.*,
         sp.student_number,
         (u.given_name || ' ' || u.family_name) AS student_name,
         e.student_user_id,
         r.room_code, r.building,
         s.seat_code, s.row_label, s.seat_number
    FROM seat_allocations sa
    JOIN enrollments e ON e.id = sa.enrollment_id
    JOIN student_profiles sp ON sp.user_id = e.student_user_id
    JOIN users u ON u.id = sp.user_id
    JOIN rooms r ON r.id = sa.room_id
    JOIN seats s ON s.id = sa.seat_id
`;

const listSeatAllocations = async (examSessionId, { roomId = null, scopeStudentUserId = null } = {}, client = pool) => {
  const where = ['sa.exam_session_id = $1'];
  const params = [examSessionId];
  let idx = 2;
  if (roomId) {
    params.push(roomId);
    where.push(`sa.room_id = $${idx++}`);
  }
  if (scopeStudentUserId) {
    params.push(scopeStudentUserId);
    where.push(`e.student_user_id = $${idx++}`);
  }
  const res = await client.query(
    `${ALLOCATION_SELECT} WHERE ${where.join(' AND ')} ORDER BY r.room_code ASC, s.seat_code ASC`,
    params
  );
  return res.rows.map(mapSeatAllocation);
};

const findSeatAllocationById = async (id, client = pool) => {
  const res = await client.query(`${ALLOCATION_SELECT} WHERE sa.id = $1`, [id]);
  return res.rows[0] ? mapSeatAllocation(res.rows[0]) : null;
};

const findEnrollmentForSessionCheck = async (enrollmentId, client = pool) => {
  const res = await client.query(
    `SELECT id, course_offering_id, student_user_id, status FROM enrollments WHERE id = $1`,
    [enrollmentId]
  );
  return res.rows[0] || null;
};

const createSeatAllocation = async (
  { examSessionId, courseOfferingId, enrollmentId, roomId, seatId, assignedBy },
  client = pool
) => {
  const res = await client.query(
    `INSERT INTO seat_allocations (
        exam_session_id, course_offering_id, enrollment_id, room_id, seat_id, assigned_by
     )
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [examSessionId, courseOfferingId, enrollmentId, roomId, seatId, assignedBy]
  );
  return findSeatAllocationById(res.rows[0].id, client);
};

const updateSeatAllocation = async (id, examSessionId, { roomId, seatId }, client = pool) => {
  const res = await client.query(
    `UPDATE seat_allocations SET room_id = $1, seat_id = $2
      WHERE id = $3 AND exam_session_id = $4
      RETURNING id`,
    [roomId, seatId, id, examSessionId]
  );
  return res.rows[0] ? findSeatAllocationById(res.rows[0].id, client) : null;
};

const deleteSeatAllocation = async (id, examSessionId, client = pool) => {
  const res = await client.query(
    `DELETE FROM seat_allocations WHERE id = $1 AND exam_session_id = $2 RETURNING id`,
    [id, examSessionId]
  );
  return res.rowCount > 0;
};

// ===========================================================================
// Invigilator Assignments
// ===========================================================================
const ASSIGNMENT_SELECT = `
  SELECT ia.*,
         es.title AS session_title, es.starts_at, es.ends_at, es.status AS session_status,
         r.room_code, r.building,
         (u.given_name || ' ' || u.family_name) AS invigilator_name,
         u.email AS invigilator_email
    FROM invigilator_assignments ia
    JOIN exam_sessions es ON es.id = ia.exam_session_id
    JOIN rooms r ON r.id = ia.room_id
    JOIN users u ON u.id = ia.invigilator_user_id
`;

const listSessionInvigilators = async (examSessionId, client = pool) => {
  const res = await client.query(
    `${ASSIGNMENT_SELECT} WHERE ia.exam_session_id = $1 ORDER BY r.room_code ASC, u.family_name ASC`,
    [examSessionId]
  );
  return res.rows.map(mapInvigilatorAssignment);
};

const listMyInvigilatorAssignments = async (userId, { page, limit, assignmentStatus }, client = pool) => {
  const where = ['ia.invigilator_user_id = $1'];
  const params = [userId];
  let idx = 2;
  if (assignmentStatus) {
    params.push(assignmentStatus);
    where.push(`ia.assignment_status = $${idx++}`);
  }
  const whereSql = `WHERE ${where.join(' AND ')}`;
  const count = await client.query(
    `SELECT COUNT(*)::int AS total FROM invigilator_assignments ia ${whereSql}`,
    params
  );
  const rows = await client.query(
    `${ASSIGNMENT_SELECT} ${whereSql} ORDER BY es.starts_at ASC LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapInvigilatorAssignment), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findInvigilatorAssignmentById = async (id, client = pool) => {
  const res = await client.query(`${ASSIGNMENT_SELECT} WHERE ia.id = $1`, [id]);
  return res.rows[0] ? mapInvigilatorAssignment(res.rows[0]) : null;
};

const createInvigilatorAssignment = async (
  { examSessionId, roomId, invigilatorUserId, assignmentStatus, assignedBy },
  client = pool
) => {
  const res = await client.query(
    `INSERT INTO invigilator_assignments (
        exam_session_id, room_id, invigilator_user_id, assignment_status, assigned_by
     )
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [examSessionId, roomId, invigilatorUserId, assignmentStatus, assignedBy]
  );
  return findInvigilatorAssignmentById(res.rows[0].id, client);
};

const updateInvigilatorAssignmentStatus = async (id, assignmentStatus, client = pool) => {
  const res = await client.query(
    `UPDATE invigilator_assignments SET assignment_status = $1 WHERE id = $2 RETURNING id`,
    [assignmentStatus, id]
  );
  return res.rows[0] ? findInvigilatorAssignmentById(res.rows[0].id, client) : null;
};

const listSessionRoomIdsForLock = async (examSessionId, client) => {
  const res = await client.query(
    `SELECT room_id FROM session_rooms WHERE exam_session_id = $1 ORDER BY room_id ASC`,
    [examSessionId]
  );
  return res.rows.map((r) => r.room_id);
};

const listSessionActiveInvigilatorIdsForLock = async (examSessionId, client) => {
  const res = await client.query(
    `SELECT DISTINCT invigilator_user_id
       FROM invigilator_assignments
      WHERE exam_session_id = $1 AND assignment_status <> 'cancelled'
      ORDER BY invigilator_user_id ASC`,
    [examSessionId]
  );
  return res.rows.map((r) => r.invigilator_user_id);
};

// ===========================================================================
// Attendance
// ===========================================================================
const ATTENDANCE_SELECT = `
  SELECT a.*,
         e.student_user_id,
         sp.student_number,
         (su.given_name || ' ' || su.family_name) AS student_name,
         (mu.given_name || ' ' || mu.family_name) AS marked_by_name
    FROM attendance a
    JOIN enrollments e ON e.id = a.enrollment_id
    JOIN student_profiles sp ON sp.user_id = e.student_user_id
    JOIN users su ON su.id = sp.user_id
    JOIN users mu ON mu.id = a.marked_by
`;

const listSessionAttendance = async (
  examSessionId,
  { page, limit, status },
  { scopeStudentUserId = null } = {},
  client = pool
) => {
  const where = ['a.exam_session_id = $1'];
  const params = [examSessionId];
  let idx = 2;
  if (status) {
    params.push(status);
    where.push(`a.attendance_status = $${idx++}`);
  }
  if (scopeStudentUserId) {
    params.push(scopeStudentUserId);
    where.push(`e.student_user_id = $${idx++}`);
  }
  const whereSql = `WHERE ${where.join(' AND ')}`;
  const count = await client.query(
    `SELECT COUNT(*)::int AS total
       FROM attendance a
       JOIN enrollments e ON e.id = a.enrollment_id
     ${whereSql}`,
    params
  );
  const rows = await client.query(
    `${ATTENDANCE_SELECT} ${whereSql} ORDER BY sp.student_number ASC LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapAttendance), meta: buildMeta(page, limit, count.rows[0].total) };
};

const upsertAttendance = async (
  { examSessionId, courseOfferingId, enrollmentId, attendanceStatus, markedBy, notes = null },
  client = pool
) => {
  const res = await client.query(
    `INSERT INTO attendance (
        exam_session_id, course_offering_id, enrollment_id, attendance_status, marked_by, marked_at, notes
     )
     VALUES ($1, $2, $3, $4, $5, now(), $6)
     ON CONFLICT (exam_session_id, enrollment_id) DO UPDATE
       SET attendance_status = EXCLUDED.attendance_status,
           marked_by = EXCLUDED.marked_by,
           marked_at = now(),
           notes = EXCLUDED.notes
     RETURNING id`,
    [examSessionId, courseOfferingId, enrollmentId, attendanceStatus, markedBy, notes]
  );
  const full = await client.query(`${ATTENDANCE_SELECT} WHERE a.id = $1`, [res.rows[0].id]);
  return mapAttendance(full.rows[0]);
};

// ===========================================================================
// Incidents
// ===========================================================================
const INCIDENT_SELECT = `
  SELECT i.*,
         es.title AS session_title,
         sp.student_number,
         r.room_code,
         (ru.given_name || ' ' || ru.family_name) AS reported_by_name,
         (res_u.given_name || ' ' || res_u.family_name) AS resolved_by_name
    FROM incidents i
    JOIN exam_sessions es ON es.id = i.exam_session_id
    LEFT JOIN enrollments e ON e.id = i.enrollment_id
    LEFT JOIN student_profiles sp ON sp.user_id = e.student_user_id
    LEFT JOIN rooms r ON r.id = i.room_id
    JOIN users ru ON ru.id = i.reported_by
    LEFT JOIN users res_u ON res_u.id = i.resolved_by
`;

const listIncidents = async (
  { page, limit, examSessionId, roomId, category, status },
  { scopeInvigilatorUserId = null } = {},
  client = pool
) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (examSessionId) {
    params.push(examSessionId);
    where.push(`i.exam_session_id = $${idx++}`);
  }
  if (roomId) {
    params.push(roomId);
    where.push(`i.room_id = $${idx++}`);
  }
  if (category) {
    params.push(category);
    where.push(`i.category = $${idx++}`);
  }
  if (status) {
    params.push(status);
    where.push(`i.status = $${idx++}`);
  }
  if (scopeInvigilatorUserId) {
    params.push(scopeInvigilatorUserId);
    where.push(
      `EXISTS (
         SELECT 1 FROM invigilator_assignments ia
          WHERE ia.exam_session_id = i.exam_session_id
            AND ia.invigilator_user_id = $${idx++}
            AND ia.assignment_status <> 'cancelled'
       )`
    );
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const count = await client.query(`SELECT COUNT(*)::int AS total FROM incidents i ${whereSql}`, params);
  const rows = await client.query(
    `${INCIDENT_SELECT} ${whereSql} ORDER BY i.reported_at DESC, i.id ASC LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapIncident), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findIncidentById = async (id, client = pool) => {
  const res = await client.query(`${INCIDENT_SELECT} WHERE i.id = $1`, [id]);
  return res.rows[0] ? mapIncident(res.rows[0]) : null;
};

const createIncident = async (
  { examSessionId, courseOfferingId, enrollmentId, roomId, category, description, reportedBy },
  client = pool
) => {
  const res = await client.query(
    `INSERT INTO incidents (
        exam_session_id, course_offering_id, enrollment_id, room_id,
        category, description, status, reported_by
     )
     VALUES ($1, $2, $3, $4, $5, $6, 'open', $7)
     RETURNING id`,
    [examSessionId, courseOfferingId, enrollmentId, roomId, category, description, reportedBy]
  );
  return findIncidentById(res.rows[0].id, client);
};

const updateIncidentStatus = async (id, { status, resolvedBy, resolutionNotes }, client = pool) => {
  const isFinal = status === 'resolved' || status === 'dismissed';
  const res = await client.query(
    `UPDATE incidents
        SET status = $1,
            resolved_by = $2,
            resolved_at = $3,
            resolution_notes = $4
      WHERE id = $5
      RETURNING id`,
    [status, isFinal ? resolvedBy : null, isFinal ? new Date().toISOString() : null, resolutionNotes || null, id]
  );
  return res.rows[0] ? findIncidentById(res.rows[0].id, client) : null;
};

module.exports = {
  // Locks & conflict checks
  lockCourseOffering,
  lockSection,
  lockRoom,
  lockUserWithRoles,
  findOverlappingOfferingOrSectionSessions,
  findOverlappingRoomSessions,
  findOverlappingInvigilatorAssignments,
  isInvigilatorAssignedToSession,
  isStudentEnrolledInSession,
  isInstructorAssignedToSession,
  listSessionRoomIdsForLock,
  listSessionActiveInvigilatorIdsForLock,
  // Rooms & seats
  listRooms,
  findRoomById,
  createRoom,
  updateRoom,
  listRoomSeats,
  createSeat,
  updateSeat,
  deleteSeat,
  // Sessions & history
  listSessions,
  findSessionById,
  lockSessionById,
  createSession,
  updateSession,
  createSessionHistory,
  listSessionHistory,
  // Session rooms
  listSessionRooms,
  findSessionRoom,
  assignSessionRoom,
  removeSessionRoom,
  // Seat allocations
  listSeatAllocations,
  findSeatAllocationById,
  findEnrollmentForSessionCheck,
  createSeatAllocation,
  updateSeatAllocation,
  deleteSeatAllocation,
  // Invigilator assignments
  listSessionInvigilators,
  listMyInvigilatorAssignments,
  findInvigilatorAssignmentById,
  createInvigilatorAssignment,
  updateInvigilatorAssignmentStatus,
  // Attendance
  listSessionAttendance,
  upsertAttendance,
  // Incidents
  listIncidents,
  findIncidentById,
  createIncident,
  updateIncidentStatus,
};
