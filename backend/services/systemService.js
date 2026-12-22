const pool = require('../config/db');
const AppError = require('../utils/AppError');
const { ROLES } = require('../config/constants');
const systemModel = require('../models/systemModel');
const auditLogModel = require('../models/auditLogModel');

const hasAnyRole = (user, roles) =>
  Boolean(user && Array.isArray(user.roles) && user.roles.some((r) => roles.includes(r)));

const isAdmin = (user) => hasAnyRole(user, [ROLES.ADMINISTRATOR]);
const isCoordinator = (user) => hasAnyRole(user, [ROLES.EXAM_COORDINATOR]);
const isInstructor = (user) => hasAnyRole(user, [ROLES.INSTRUCTOR]);
const isModerator = (user) => hasAnyRole(user, [ROLES.MODERATOR]);
const isInvigilator = (user) => hasAnyRole(user, [ROLES.INVIGILATOR]);

// Safe CSV serializer with formula-injection protection (=, +, -, @, tab, CR)
const escapeCsvCell = (value) => {
  if (value === null || value === undefined) return '';
  let str = value instanceof Date ? value.toISOString() : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const toCsv = (rows, columns) => {
  const header = columns.map((c) => escapeCsvCell(c.label)).join(',');
  const lines = rows.map((row) => columns.map((c) => escapeCsvCell(row[c.key])).join(','));
  return [header, ...lines].join('\r\n');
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
    throw err;
  } finally {
    client.release();
  }
};

// ===========================================================================
// Notifications
// ===========================================================================
const listMyNotifications = (user, query) => systemModel.listUserNotifications(user.id, query);

const getMyUnreadCount = (user) => systemModel.getUnreadCount(user.id);

const markNotificationRead = async (user, notificationId) => {
  const updated = await systemModel.markNotificationRead(notificationId, user.id);
  if (!updated) {
    throw new AppError(404, 'Notification not found', { code: 'NOTIFICATION_NOT_FOUND' });
  }
  return updated;
};

const markAllNotificationsRead = (user) => systemModel.markAllNotificationsRead(user.id);

const sendNotification = (actor, payload, context = {}) =>
  withTransaction(async (client) => {
    const exists = await systemModel.userExists(payload.recipientUserId, client);
    if (!exists) {
      throw new AppError(404, 'Recipient user not found', { code: 'USER_NOT_FOUND' });
    }
    const { created, notification } = await systemModel.createNotificationIdempotent(payload, client);
    if (created) {
      await auditLogModel.createAuditLog(
        {
          actorUserId: actor.id,
          action: 'system.notification_sent',
          entityType: 'notification',
          entityId: notification.id,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata: {
            recipientUserId: payload.recipientUserId,
            notificationType: payload.notificationType,
          },
        },
        client
      );
    }
    return { created, deduplicated: !created, notification };
  });

const sendBulkNotifications = (actor, payload, context = {}) =>
  withTransaction(async (client) => {
    let createdCount = 0;
    let deduplicatedCount = 0;
    const notifications = [];

    for (const recipientUserId of payload.recipientUserIds) {
      const exists = await systemModel.userExists(recipientUserId, client);
      if (!exists) {
        throw new AppError(404, `Recipient user ${recipientUserId} not found`, {
          code: 'USER_NOT_FOUND',
        });
      }
      const res = await systemModel.createNotificationIdempotent(
        {
          recipientUserId,
          notificationType: payload.notificationType,
          title: payload.title,
          message: payload.message,
          referenceType: payload.referenceType,
          referenceId: payload.referenceId,
          deduplicationKey: payload.deduplicationKey,
        },
        client
      );
      if (res.created) createdCount += 1;
      else deduplicatedCount += 1;
      if (res.notification) notifications.push(res.notification);
    }

    await auditLogModel.createAuditLog(
      {
        actorUserId: actor.id,
        action: 'system.notifications_bulk_sent',
        entityType: 'notification',
        entityId: null,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {
          notificationType: payload.notificationType,
          recipientCount: payload.recipientUserIds.length,
          createdCount,
          deduplicatedCount,
        },
      },
      client
    );

    return {
      totalRecipients: payload.recipientUserIds.length,
      createdCount,
      deduplicatedCount,
      notifications,
    };
  });

// ===========================================================================
// Audit Logs
// ===========================================================================
const listAuditLogs = (query) => systemModel.listAuditLogs(query);

const getAuditLogById = async (id) => {
  const entry = await systemModel.findAuditLogById(id);
  if (!entry) {
    throw new AppError(404, 'Audit log entry not found', { code: 'AUDIT_LOG_NOT_FOUND' });
  }
  return entry;
};

// ===========================================================================
// Reports (JSON + CSV export)
// ===========================================================================
const getExamScheduleReport = async (actor, query, context = {}) => {
  const rows = await systemModel.getExamScheduleSeatingAttendanceReport(query);
  await auditLogModel.createAuditLog({
    actorUserId: actor.id,
    action: 'report.exam_schedule_exported',
    entityType: 'report',
    entityId: query.examSessionId || null,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    metadata: { format: query.format, rowCount: rows.length },
  });

  if (query.format === 'csv') {
    const csv = toCsv(rows, [
      { key: 'termCode', label: 'Term' },
      { key: 'courseCode', label: 'Course Code' },
      { key: 'sectionCode', label: 'Section' },
      { key: 'sessionTitle', label: 'Session Title' },
      { key: 'startsAt', label: 'Starts At' },
      { key: 'endsAt', label: 'Ends At' },
      { key: 'sessionStatus', label: 'Status' },
      { key: 'rooms', label: 'Rooms' },
      { key: 'enrolledCount', label: 'Enrolled' },
      { key: 'seatedCount', label: 'Seated' },
      { key: 'presentCount', label: 'Present' },
      { key: 'lateCount', label: 'Late' },
      { key: 'absentCount', label: 'Absent' },
      { key: 'excusedCount', label: 'Excused' },
    ]);
    return { format: 'csv', filename: 'exam-schedule-attendance-report.csv', csv };
  }
  return { format: 'json', rows };
};

const getAwardListReport = async (actor, query, context = {}) => {
  const scopeInstructorUserId =
    isAdmin(actor) || isCoordinator(actor) || isModerator(actor) ? null : actor.id;
  const report = await systemModel.getAwardListReport(query.examSessionId, {
    scopeInstructorUserId,
  });
  if (!report) {
    throw new AppError(404, 'Exam session not found', { code: 'SESSION_NOT_FOUND' });
  }
  if (report.forbidden) {
    throw new AppError(403, 'You are not assigned to this exam session', { code: 'FORBIDDEN' });
  }

  await auditLogModel.createAuditLog({
    actorUserId: actor.id,
    action: 'report.award_list_exported',
    entityType: 'exam_session',
    entityId: query.examSessionId,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    metadata: { format: query.format, rowCount: report.rows.length },
  });

  if (query.format === 'csv') {
    const csv = toCsv(report.rows, [
      { key: 'studentNumber', label: 'Student Number' },
      { key: 'studentName', label: 'Student Name' },
      { key: 'totalMarks', label: 'Total Marks' },
      { key: 'grade', label: 'Grade' },
      { key: 'resultStatus', label: 'Result Status' },
      { key: 'attendanceStatus', label: 'Attendance' },
      { key: 'publishedAt', label: 'Published At' },
    ]);
    return { format: 'csv', filename: 'award-list-report.csv', csv };
  }
  return { format: 'json', ...report };
};

const getModerationIncidentReport = async (actor, query, context = {}) => {
  const data = await systemModel.getModerationAndIncidentReport(query);
  await auditLogModel.createAuditLog({
    actorUserId: actor.id,
    action: 'report.moderation_incident_exported',
    entityType: 'report',
    entityId: query.examSessionId || null,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    metadata: {
      format: query.format,
      incidentCount: data.incidents.length,
      moderationCount: data.paperModerations.length,
    },
  });

  if (query.format === 'csv') {
    const combined = [
      ...data.incidents.map((i) => ({
        recordType: 'incident',
        courseCode: i.courseCode,
        subject: i.sessionTitle,
        statusOrDecision: i.status,
        detail: `${i.category}: ${i.description}`,
        actor: i.reportedByName,
        timestamp: i.reportedAt,
      })),
      ...data.paperModerations.map((m) => ({
        recordType: 'paper_moderation',
        courseCode: m.courseCode,
        subject: `${m.paperTitle} v${m.versionNumber}`,
        statusOrDecision: m.decision,
        detail: m.comments || '',
        actor: m.moderatorName,
        timestamp: m.reviewedAt,
      })),
    ];
    const csv = toCsv(combined, [
      { key: 'recordType', label: 'Type' },
      { key: 'courseCode', label: 'Course Code' },
      { key: 'subject', label: 'Subject' },
      { key: 'statusOrDecision', label: 'Status / Decision' },
      { key: 'detail', label: 'Details' },
      { key: 'actor', label: 'Actor' },
      { key: 'timestamp', label: 'Timestamp' },
    ]);
    return { format: 'csv', filename: 'moderation-incident-report.csv', csv };
  }
  return { format: 'json', ...data };
};

const getInvigilatorDutyReport = async (actor, query, context = {}) => {
  const rows = await systemModel.getInvigilatorDutyReport(query);
  await auditLogModel.createAuditLog({
    actorUserId: actor.id,
    action: 'report.invigilator_duty_exported',
    entityType: 'report',
    entityId: query.examSessionId || null,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    metadata: { format: query.format, rowCount: rows.length },
  });

  if (query.format === 'csv') {
    const csv = toCsv(rows, [
      { key: 'sessionTitle', label: 'Session Title' },
      { key: 'courseCode', label: 'Course Code' },
      { key: 'startsAt', label: 'Starts At' },
      { key: 'endsAt', label: 'Ends At' },
      { key: 'roomCode', label: 'Room' },
      { key: 'building', label: 'Building' },
      { key: 'invigilatorName', label: 'Invigilator' },
      { key: 'invigilatorEmail', label: 'Email' },
      { key: 'assignmentStatus', label: 'Status' },
    ]);
    return { format: 'csv', filename: 'invigilator-duty-report.csv', csv };
  }
  return { format: 'json', rows };
};

// ===========================================================================
// Role-scoped Dashboards
// ===========================================================================
const getMyDashboard = async (user) => {
  const unread = await systemModel.getUnreadCount(user.id);
  let dashboard;

  if (isAdmin(user)) {
    dashboard = await systemModel.getAdminDashboard();
  } else if (isCoordinator(user)) {
    dashboard = await systemModel.getCoordinatorDashboard();
  } else if (isModerator(user)) {
    dashboard = await systemModel.getModeratorDashboard();
  } else if (isInstructor(user)) {
    dashboard = await systemModel.getInstructorDashboard(user.id);
  } else if (isInvigilator(user)) {
    dashboard = await systemModel.getInvigilatorDashboard(user.id);
  } else {
    dashboard = await systemModel.getStudentDashboard(user.id);
  }

  return {
    ...dashboard,
    unreadNotifications: unread.unreadCount,
  };
};

module.exports = {
  escapeCsvCell,
  toCsv,
  listMyNotifications,
  getMyUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
  sendNotification,
  sendBulkNotifications,
  listAuditLogs,
  getAuditLogById,
  getExamScheduleReport,
  getAwardListReport,
  getModerationIncidentReport,
  getInvigilatorDutyReport,
  getMyDashboard,
};
