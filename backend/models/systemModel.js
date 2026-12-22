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
const mapNotification = (r) => ({
  id: r.id,
  recipientUserId: r.recipient_user_id,
  notificationType: r.notification_type,
  title: r.title,
  message: r.message,
  referenceType: r.reference_type,
  referenceId: r.reference_id,
  deduplicationKey: r.deduplication_key,
  createdAt: r.created_at,
  readAt: r.read_at,
  isRead: r.read_at !== null,
});

const mapAuditLog = (r) => ({
  id: r.id,
  actorUserId: r.actor_user_id,
  actorEmail: r.actor_email || null,
  actorName: r.actor_name || null,
  action: r.action,
  entityType: r.entity_type,
  entityId: r.entity_id,
  eventAt: r.event_at,
  ipAddress: r.ip_address,
  userAgent: r.user_agent,
  metadata: r.metadata,
});

// ===========================================================================
// Notifications
// ===========================================================================
const listUserNotifications = async (userId, { page, limit, notificationType, unreadOnly }, client = pool) => {
  const where = ['n.recipient_user_id = $1'];
  const params = [userId];
  let idx = 2;

  if (notificationType) {
    params.push(notificationType);
    where.push(`n.notification_type = $${idx++}`);
  }
  if (unreadOnly === true) {
    where.push('n.read_at IS NULL');
  } else if (unreadOnly === false) {
    where.push('n.read_at IS NOT NULL');
  }

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const count = await client.query(`SELECT COUNT(*)::int AS total FROM notifications n ${whereSql}`, params);
  const unreadRes = await client.query(
    `SELECT COUNT(*)::int AS unread FROM notifications WHERE recipient_user_id = $1 AND read_at IS NULL`,
    [userId]
  );
  const rows = await client.query(
    `SELECT n.*
       FROM notifications n
     ${whereSql}
      ORDER BY n.created_at DESC, n.id DESC
      LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );

  return {
    items: rows.rows.map(mapNotification),
    meta: {
      ...buildMeta(page, limit, count.rows[0].total),
      unreadCount: unreadRes.rows[0].unread,
    },
  };
};

const getUnreadCount = async (userId, client = pool) => {
  const res = await client.query(
    `SELECT COUNT(*)::int AS unread_count FROM notifications WHERE recipient_user_id = $1 AND read_at IS NULL`,
    [userId]
  );
  return { unreadCount: res.rows[0].unread_count };
};

const findNotificationById = async (id, client = pool) => {
  const res = await client.query(`SELECT * FROM notifications WHERE id = $1`, [id]);
  return res.rows[0] ? mapNotification(res.rows[0]) : null;
};

const createNotificationIdempotent = async (
  { recipientUserId, notificationType, title, message, referenceType = null, referenceId = null, deduplicationKey = null },
  client = pool
) => {
  const res = await client.query(
    `INSERT INTO notifications (
        recipient_user_id, notification_type, title, message,
        reference_type, reference_id, deduplication_key
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (recipient_user_id, deduplication_key) DO NOTHING
     RETURNING *`,
    [recipientUserId, notificationType, title, message, referenceType, referenceId, deduplicationKey]
  );
  if (res.rows[0]) {
    return { created: true, notification: mapNotification(res.rows[0]) };
  }
  // Deduplicated: fetch the existing row so callers have a consistent object
  if (deduplicationKey) {
    const existing = await client.query(
      `SELECT * FROM notifications WHERE recipient_user_id = $1 AND deduplication_key = $2`,
      [recipientUserId, deduplicationKey]
    );
    if (existing.rows[0]) {
      return { created: false, notification: mapNotification(existing.rows[0]) };
    }
  }
  return { created: false, notification: null };
};

const markNotificationRead = async (id, recipientUserId, client = pool) => {
  const res = await client.query(
    `UPDATE notifications
        SET read_at = COALESCE(read_at, now())
      WHERE id = $1 AND recipient_user_id = $2
      RETURNING *`,
    [id, recipientUserId]
  );
  return res.rows[0] ? mapNotification(res.rows[0]) : null;
};

const markAllNotificationsRead = async (recipientUserId, client = pool) => {
  const res = await client.query(
    `UPDATE notifications
        SET read_at = now()
      WHERE recipient_user_id = $1 AND read_at IS NULL`,
    [recipientUserId]
  );
  return { markedCount: res.rowCount };
};

const userExists = async (userId, client = pool) => {
  const res = await client.query(`SELECT 1 FROM users WHERE id = $1`, [userId]);
  return res.rowCount > 0;
};

// ===========================================================================
// Audit Logs (Read-only; writes reuse models/auditLogModel.js)
// ===========================================================================
const AUDIT_SELECT = `
  SELECT a.*,
         u.email AS actor_email,
         CASE WHEN u.id IS NOT NULL THEN (u.given_name || ' ' || u.family_name) ELSE NULL END AS actor_name
    FROM audit_logs a
    LEFT JOIN users u ON u.id = a.actor_user_id
`;

const listAuditLogs = async ({ page, limit, actorUserId, action, entityType, entityId, from, to }, client = pool) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (actorUserId) {
    params.push(actorUserId);
    where.push(`a.actor_user_id = $${idx++}`);
  }
  if (action) {
    params.push(`%${action}%`);
    where.push(`a.action ILIKE $${idx++}`);
  }
  if (entityType) {
    params.push(entityType);
    where.push(`a.entity_type = $${idx++}`);
  }
  if (entityId) {
    params.push(entityId);
    where.push(`a.entity_id = $${idx++}`);
  }
  if (from) {
    params.push(from);
    where.push(`a.event_at >= $${idx++}::timestamptz`);
  }
  if (to) {
    params.push(to);
    where.push(`a.event_at <= $${idx++}::timestamptz`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const count = await client.query(`SELECT COUNT(*)::int AS total FROM audit_logs a ${whereSql}`, params);
  const rows = await client.query(
    `${AUDIT_SELECT} ${whereSql} ORDER BY a.event_at DESC, a.id DESC LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, (page - 1) * limit]
  );
  return { items: rows.rows.map(mapAuditLog), meta: buildMeta(page, limit, count.rows[0].total) };
};

const findAuditLogById = async (id, client = pool) => {
  const res = await client.query(`${AUDIT_SELECT} WHERE a.id = $1`, [id]);
  return res.rows[0] ? mapAuditLog(res.rows[0]) : null;
};

// ===========================================================================
// Reports
// ===========================================================================
const getExamScheduleSeatingAttendanceReport = async ({ academicTermId, examSessionId, from, to }, client = pool) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (academicTermId) {
    params.push(academicTermId);
    where.push(`co.academic_term_id = $${idx++}`);
  }
  if (examSessionId) {
    params.push(examSessionId);
    where.push(`es.id = $${idx++}`);
  }
  if (from) {
    params.push(from);
    where.push(`es.ends_at >= $${idx++}::timestamptz`);
  }
  if (to) {
    params.push(to);
    where.push(`es.starts_at <= $${idx++}::timestamptz`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const res = await client.query(
    `SELECT es.id AS exam_session_id,
            es.title AS session_title,
            es.starts_at,
            es.ends_at,
            es.status AS session_status,
            at.term_code,
            c.course_code,
            c.title AS course_title,
            sec.section_code,
            (SELECT COALESCE(string_agg(r.room_code, ', ' ORDER BY r.room_code), '')
               FROM session_rooms sr JOIN rooms r ON r.id = sr.room_id
              WHERE sr.exam_session_id = es.id) AS rooms,
            (SELECT COUNT(*)::int FROM enrollments e
              WHERE e.course_offering_id = es.course_offering_id AND e.status IN ('enrolled', 'completed')) AS enrolled_count,
            (SELECT COUNT(*)::int FROM seat_allocations sa
              WHERE sa.exam_session_id = es.id) AS seated_count,
            (SELECT COUNT(*)::int FROM attendance a
              WHERE a.exam_session_id = es.id AND a.attendance_status = 'present') AS present_count,
            (SELECT COUNT(*)::int FROM attendance a
              WHERE a.exam_session_id = es.id AND a.attendance_status = 'late') AS late_count,
            (SELECT COUNT(*)::int FROM attendance a
              WHERE a.exam_session_id = es.id AND a.attendance_status = 'absent') AS absent_count,
            (SELECT COUNT(*)::int FROM attendance a
              WHERE a.exam_session_id = es.id AND a.attendance_status = 'excused') AS excused_count
       FROM exam_sessions es
       JOIN course_offerings co ON co.id = es.course_offering_id
       JOIN academic_terms at ON at.id = co.academic_term_id
       JOIN courses c ON c.id = es.course_id
       JOIN sections sec ON sec.id = co.section_id
     ${whereSql}
      ORDER BY es.starts_at ASC, c.course_code ASC`,
    params
  );

  return res.rows.map((r) => ({
    examSessionId: r.exam_session_id,
    sessionTitle: r.session_title,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    sessionStatus: r.session_status,
    termCode: r.term_code,
    courseCode: r.course_code,
    courseTitle: r.course_title,
    sectionCode: r.section_code,
    rooms: r.rooms,
    enrolledCount: r.enrolled_count,
    seatedCount: r.seated_count,
    presentCount: r.present_count,
    lateCount: r.late_count,
    absentCount: r.absent_count,
    excusedCount: r.excused_count,
  }));
};

const getAwardListReport = async (examSessionId, { scopeInstructorUserId = null } = {}, client = pool) => {
  const sessionRes = await client.query(
    `SELECT es.id, es.title, es.course_offering_id, es.paper_version_id, es.starts_at, es.status,
            c.course_code, c.title AS course_title, sec.section_code, at.term_code,
            (SELECT COALESCE(SUM(pq.max_marks), 0) FROM paper_questions pq WHERE pq.paper_version_id = es.paper_version_id) AS paper_max_marks
       FROM exam_sessions es
       JOIN course_offerings co ON co.id = es.course_offering_id
       JOIN courses c ON c.id = es.course_id
       JOIN sections sec ON sec.id = co.section_id
       JOIN academic_terms at ON at.id = co.academic_term_id
      WHERE es.id = $1`,
    [examSessionId]
  );
  if (!sessionRes.rows[0]) return null;

  if (scopeInstructorUserId) {
    const chk = await client.query(
      `SELECT 1 FROM course_offering_instructors WHERE course_offering_id = $1 AND instructor_user_id = $2`,
      [sessionRes.rows[0].course_offering_id, scopeInstructorUserId]
    );
    if (chk.rowCount === 0) return { forbidden: true };
  }

  const rowsRes = await client.query(
    `SELECT sp.student_number,
            (u.given_name || ' ' || u.family_name) AS student_name,
            r.total_marks,
            r.grade,
            r.status AS result_status,
            r.published_at,
            COALESCE((SELECT a.attendance_status FROM attendance a WHERE a.exam_session_id = r.exam_session_id AND a.enrollment_id = r.enrollment_id), 'unmarked') AS attendance_status
       FROM results r
       JOIN student_profiles sp ON sp.user_id = r.student_user_id
       JOIN users u ON u.id = sp.user_id
      WHERE r.exam_session_id = $1
      ORDER BY sp.student_number ASC`,
    [examSessionId]
  );

  const s = sessionRes.rows[0];
  return {
    session: {
      examSessionId: s.id,
      title: s.title,
      courseCode: s.course_code,
      courseTitle: s.course_title,
      sectionCode: s.section_code,
      termCode: s.term_code,
      startsAt: s.starts_at,
      status: s.status,
      paperMaxMarks: Number(s.paper_max_marks),
    },
    rows: rowsRes.rows.map((r) => ({
      studentNumber: r.student_number,
      studentName: r.student_name,
      totalMarks: Number(r.total_marks),
      grade: r.grade,
      resultStatus: r.result_status,
      attendanceStatus: r.attendance_status,
      publishedAt: r.published_at,
    })),
  };
};

const getModerationAndIncidentReport = async ({ examSessionId, from, to }, client = pool) => {
  const incWhere = [];
  const incParams = [];
  let idx = 1;
  if (examSessionId) {
    incParams.push(examSessionId);
    incWhere.push(`i.exam_session_id = $${idx++}`);
  }
  if (from) {
    incParams.push(from);
    incWhere.push(`i.reported_at >= $${idx++}::timestamptz`);
  }
  if (to) {
    incParams.push(to);
    incWhere.push(`i.reported_at <= $${idx++}::timestamptz`);
  }
  const incSql = incWhere.length ? `WHERE ${incWhere.join(' AND ')}` : '';

  const incidentsRes = await client.query(
    `SELECT i.id, es.title AS session_title, c.course_code, r.room_code,
            i.category, i.status, i.description, i.reported_at, i.resolved_at, i.resolution_notes,
            (rep.given_name || ' ' || rep.family_name) AS reported_by_name
       FROM incidents i
       JOIN exam_sessions es ON es.id = i.exam_session_id
       JOIN courses c ON c.id = es.course_id
       LEFT JOIN rooms r ON r.id = i.room_id
       JOIN users rep ON rep.id = i.reported_by
     ${incSql}
      ORDER BY i.reported_at DESC`,
    incParams
  );

  const modWhere = [];
  const modParams = [];
  let mIdx = 1;
  if (from) {
    modParams.push(from);
    modWhere.push(`pmr.reviewed_at >= $${mIdx++}::timestamptz`);
  }
  if (to) {
    modParams.push(to);
    modWhere.push(`pmr.reviewed_at <= $${mIdx++}::timestamptz`);
  }
  if (examSessionId) {
    modParams.push(examSessionId);
    modWhere.push(
      `EXISTS (SELECT 1 FROM exam_sessions es WHERE es.id = $${mIdx++} AND es.paper_version_id = pmr.paper_version_id)`
    );
  }
  const modSql = modWhere.length ? `WHERE ${modWhere.join(' AND ')}` : '';

  const paperModsRes = await client.query(
    `SELECT pmr.id, p.title AS paper_title, pv.version_number, c.course_code,
            pmr.decision, pmr.comments, pmr.reviewed_at,
            (mu.given_name || ' ' || mu.family_name) AS moderator_name
       FROM paper_moderation_reviews pmr
       JOIN paper_versions pv ON pv.id = pmr.paper_version_id
       JOIN papers p ON p.id = pv.paper_id
       JOIN courses c ON c.id = p.course_id
       JOIN users mu ON mu.id = pmr.moderator_user_id
     ${modSql}
      ORDER BY pmr.reviewed_at DESC`,
    modParams
  );

  return {
    incidents: incidentsRes.rows.map((r) => ({
      id: r.id,
      sessionTitle: r.session_title,
      courseCode: r.course_code,
      roomCode: r.room_code,
      category: r.category,
      status: r.status,
      description: r.description,
      reportedByName: r.reported_by_name,
      reportedAt: r.reported_at,
      resolvedAt: r.resolved_at,
      resolutionNotes: r.resolution_notes,
    })),
    paperModerations: paperModsRes.rows.map((r) => ({
      id: r.id,
      paperTitle: r.paper_title,
      versionNumber: r.version_number,
      courseCode: r.course_code,
      decision: r.decision,
      comments: r.comments,
      moderatorName: r.moderator_name,
      reviewedAt: r.reviewed_at,
    })),
  };
};

const getInvigilatorDutyReport = async ({ academicTermId, examSessionId }, client = pool) => {
  const where = [];
  const params = [];
  let idx = 1;
  if (academicTermId) {
    params.push(academicTermId);
    where.push(`co.academic_term_id = $${idx++}`);
  }
  if (examSessionId) {
    params.push(examSessionId);
    where.push(`es.id = $${idx++}`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const res = await client.query(
    `SELECT ia.id, es.title AS session_title, c.course_code, es.starts_at, es.ends_at,
            r.room_code, r.building,
            (u.given_name || ' ' || u.family_name) AS invigilator_name,
            u.email AS invigilator_email,
            ia.assignment_status
       FROM invigilator_assignments ia
       JOIN exam_sessions es ON es.id = ia.exam_session_id
       JOIN course_offerings co ON co.id = es.course_offering_id
       JOIN courses c ON c.id = es.course_id
       JOIN rooms r ON r.id = ia.room_id
       JOIN users u ON u.id = ia.invigilator_user_id
     ${whereSql}
      ORDER BY es.starts_at ASC, r.room_code ASC, u.family_name ASC`,
    params
  );

  return res.rows.map((r) => ({
    id: r.id,
    sessionTitle: r.session_title,
    courseCode: r.course_code,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    roomCode: r.room_code,
    building: r.building,
    invigilatorName: r.invigilator_name,
    invigilatorEmail: r.invigilator_email,
    assignmentStatus: r.assignment_status,
  }));
};

// ===========================================================================
// Role-specific Dashboards (sequential queries to avoid pg@9 client warning)
// ===========================================================================
const getAdminDashboard = async (client = pool) => {
  const usersByStatus = await client.query(
    `SELECT account_status, COUNT(*)::int AS count FROM users GROUP BY account_status`
  );
  const academics = await client.query(
    `SELECT
       (SELECT COUNT(*)::int FROM departments WHERE status = 'active') AS departments,
       (SELECT COUNT(*)::int FROM programs WHERE status = 'active') AS programs,
       (SELECT COUNT(*)::int FROM courses WHERE status = 'active') AS courses,
       (SELECT COUNT(*)::int FROM exam_sessions WHERE status IN ('scheduled', 'in_progress')) AS active_sessions,
       (SELECT COUNT(*)::int FROM incidents WHERE status IN ('open', 'under_review')) AS open_incidents,
       (SELECT COUNT(*)::int FROM results WHERE status = 'published') AS published_results`
  );
  const recentAudit = await client.query(
    `SELECT action, entity_type, event_at FROM audit_logs ORDER BY event_at DESC LIMIT 10`
  );

  return {
    role: 'administrator',
    usersByStatus: Object.fromEntries(usersByStatus.rows.map((r) => [r.account_status, r.count])),
    kpis: academics.rows[0],
    recentActivity: recentAudit.rows.map((r) => ({
      action: r.action,
      entityType: r.entity_type,
      eventAt: r.event_at,
    })),
  };
};

const getCoordinatorDashboard = async (client = pool) => {
  const kpis = await client.query(
    `SELECT
       (SELECT COUNT(*)::int FROM exam_sessions WHERE status = 'scheduled') AS scheduled_sessions,
       (SELECT COUNT(*)::int FROM exam_sessions WHERE status = 'in_progress') AS in_progress_sessions,
       (SELECT COUNT(*)::int FROM rooms WHERE status = 'active') AS active_rooms,
       (SELECT COUNT(*)::int FROM paper_versions WHERE status = 'approved') AS papers_ready_to_release,
       (SELECT COUNT(*)::int FROM results WHERE status = 'approved') AS results_ready_to_publish,
       (SELECT COUNT(*)::int FROM incidents WHERE status IN ('open', 'under_review')) AS open_incidents`
  );
  const upcoming = await client.query(
    `SELECT es.id, es.title, c.course_code, es.starts_at, es.ends_at, es.status
       FROM exam_sessions es
       JOIN courses c ON c.id = es.course_id
      WHERE es.status IN ('scheduled', 'in_progress')
      ORDER BY es.starts_at ASC
      LIMIT 5`
  );
  return {
    role: 'exam_coordinator',
    kpis: kpis.rows[0],
    upcomingSessions: upcoming.rows,
  };
};

const getInstructorDashboard = async (userId, client = pool) => {
  const kpis = await client.query(
    `SELECT
       (SELECT COUNT(*)::int FROM course_offering_instructors WHERE instructor_user_id = $1) AS assigned_offerings,
       (SELECT COUNT(*)::int FROM questions WHERE created_by = $1 AND status = 'active') AS authored_questions,
       (SELECT COUNT(*)::int FROM paper_versions WHERE created_by = $1 AND status IN ('draft', 'revision_required')) AS editable_papers,
       (SELECT COUNT(*)::int FROM results r
          JOIN course_offering_instructors coi ON coi.course_offering_id = r.course_offering_id
         WHERE coi.instructor_user_id = $1 AND r.status IN ('draft', 'revision_required')) AS pending_results`,
    [userId]
  );
  return { role: 'instructor', kpis: kpis.rows[0] };
};

const getModeratorDashboard = async (client = pool) => {
  const kpis = await client.query(
    `SELECT
       (SELECT COUNT(*)::int FROM question_versions WHERE status = 'submitted') AS pending_questions,
       (SELECT COUNT(*)::int FROM paper_versions WHERE status IN ('submitted', 'under_moderation')) AS pending_papers,
       (SELECT COUNT(*)::int FROM results WHERE status IN ('submitted', 'under_moderation')) AS pending_results,
       (SELECT COUNT(*)::int FROM grace_mark_requests WHERE status IN ('requested', 'under_review')) AS pending_grace_requests,
       (SELECT COUNT(*)::int FROM rechecking_requests WHERE status IN ('requested', 'under_review')) AS pending_rechecking_requests`
  );
  return { role: 'moderator', kpis: kpis.rows[0] };
};

const getInvigilatorDashboard = async (userId, client = pool) => {
  const kpis = await client.query(
    `SELECT
       (SELECT COUNT(*)::int FROM invigilator_assignments WHERE invigilator_user_id = $1 AND assignment_status IN ('assigned', 'confirmed')) AS active_assignments,
       (SELECT COUNT(*)::int FROM invigilator_assignments WHERE invigilator_user_id = $1 AND assignment_status = 'assigned') AS unconfirmed_assignments,
       (SELECT COUNT(*)::int FROM incidents WHERE reported_by = $1) AS reported_incidents`,
    [userId]
  );
  const upcoming = await client.query(
    `SELECT ia.id AS assignment_id, ia.assignment_status, es.id AS exam_session_id, es.title, es.starts_at, es.ends_at, r.room_code
       FROM invigilator_assignments ia
       JOIN exam_sessions es ON es.id = ia.exam_session_id
       JOIN rooms r ON r.id = ia.room_id
      WHERE ia.invigilator_user_id = $1
        AND ia.assignment_status IN ('assigned', 'confirmed')
        AND es.status IN ('scheduled', 'in_progress')
      ORDER BY es.starts_at ASC
      LIMIT 5`,
    [userId]
  );
  return { role: 'invigilator', kpis: kpis.rows[0], upcomingDuties: upcoming.rows };
};

const getStudentDashboard = async (userId, client = pool) => {
  const kpis = await client.query(
    `SELECT
       (SELECT COUNT(*)::int FROM enrollments WHERE student_user_id = $1 AND status = 'enrolled') AS active_enrollments,
       (SELECT COUNT(*)::int FROM results WHERE student_user_id = $1 AND status = 'published') AS published_results,
       (SELECT COUNT(*)::int FROM rechecking_requests WHERE student_user_id = $1 AND status IN ('requested', 'under_review', 'approved')) AS open_rechecking_requests,
       (SELECT COUNT(*)::int FROM notifications WHERE recipient_user_id = $1 AND read_at IS NULL) AS unread_notifications`,
    [userId]
  );
  const upcoming = await client.query(
    `SELECT es.id AS exam_session_id, es.title, c.course_code, es.starts_at, es.ends_at,
            r.room_code, s.seat_code
       FROM enrollments e
       JOIN exam_sessions es ON es.course_offering_id = e.course_offering_id
       JOIN courses c ON c.id = es.course_id
       LEFT JOIN seat_allocations sa ON sa.exam_session_id = es.id AND sa.enrollment_id = e.id
       LEFT JOIN rooms r ON r.id = sa.room_id
       LEFT JOIN seats s ON s.id = sa.seat_id
      WHERE e.student_user_id = $1
        AND e.status = 'enrolled'
        AND es.status IN ('scheduled', 'in_progress')
      ORDER BY es.starts_at ASC
      LIMIT 5`,
    [userId]
  );
  return { role: 'student', kpis: kpis.rows[0], upcomingExams: upcoming.rows };
};

module.exports = {
  listUserNotifications,
  getUnreadCount,
  findNotificationById,
  createNotificationIdempotent,
  markNotificationRead,
  markAllNotificationsRead,
  userExists,
  listAuditLogs,
  findAuditLogById,
  getExamScheduleSeatingAttendanceReport,
  getAwardListReport,
  getModerationAndIncidentReport,
  getInvigilatorDutyReport,
  getAdminDashboard,
  getCoordinatorDashboard,
  getInstructorDashboard,
  getModeratorDashboard,
  getInvigilatorDashboard,
  getStudentDashboard,
};
