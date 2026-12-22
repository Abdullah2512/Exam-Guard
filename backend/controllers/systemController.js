const systemService = require('../services/systemService');
const { sendSuccess } = require('../utils/response');

const ctx = (req) => ({
  ipAddress: req.ip || null,
  userAgent: req.get('user-agent') || null,
});

const sendReport = (res, message, result) => {
  if (result.format === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    return res.status(200).send(result.csv);
  }
  const { format, ...data } = result;
  return sendSuccess(res, 200, message, data);
};

// Notifications
const listMyNotifications = async (req, res, next) => {
  try {
    const { items, meta } = await systemService.listMyNotifications(req.user, req.validated.query);
    return sendSuccess(res, 200, 'Notifications retrieved successfully', items, meta);
  } catch (err) {
    return next(err);
  }
};
const getMyUnreadCount = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Unread count retrieved successfully', await systemService.getMyUnreadCount(req.user));
  } catch (err) {
    return next(err);
  }
};
const markNotificationRead = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Notification marked as read', await systemService.markNotificationRead(req.user, req.validated.params.id));
  } catch (err) {
    return next(err);
  }
};
const markAllNotificationsRead = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'All notifications marked as read', await systemService.markAllNotificationsRead(req.user));
  } catch (err) {
    return next(err);
  }
};
const sendNotification = async (req, res, next) => {
  try {
    const result = await systemService.sendNotification(req.user, req.validated.body, ctx(req));
    return sendSuccess(
      res,
      result.created ? 201 : 200,
      result.created ? 'Notification sent successfully' : 'Duplicate notification skipped (deduplicated)',
      result
    );
  } catch (err) {
    return next(err);
  }
};
const sendBulkNotifications = async (req, res, next) => {
  try {
    const result = await systemService.sendBulkNotifications(req.user, req.validated.body, ctx(req));
    return sendSuccess(res, 201, 'Bulk notifications processed successfully', result);
  } catch (err) {
    return next(err);
  }
};

// Audit Logs
const listAuditLogs = async (req, res, next) => {
  try {
    const { items, meta } = await systemService.listAuditLogs(req.validated.query);
    return sendSuccess(res, 200, 'Audit logs retrieved successfully', items, meta);
  } catch (err) {
    return next(err);
  }
};
const getAuditLogById = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Audit log retrieved successfully', await systemService.getAuditLogById(req.validated.params.id));
  } catch (err) {
    return next(err);
  }
};

// Reports
const getExamScheduleReport = async (req, res, next) => {
  try {
    const result = await systemService.getExamScheduleReport(req.user, req.validated.query, ctx(req));
    return sendReport(res, 'Exam schedule and attendance report generated', result);
  } catch (err) {
    return next(err);
  }
};
const getAwardListReport = async (req, res, next) => {
  try {
    const result = await systemService.getAwardListReport(req.user, req.validated.query, ctx(req));
    return sendReport(res, 'Award list report generated', result);
  } catch (err) {
    return next(err);
  }
};
const getModerationIncidentReport = async (req, res, next) => {
  try {
    const result = await systemService.getModerationIncidentReport(req.user, req.validated.query, ctx(req));
    return sendReport(res, 'Moderation and incident report generated', result);
  } catch (err) {
    return next(err);
  }
};
const getInvigilatorDutyReport = async (req, res, next) => {
  try {
    const result = await systemService.getInvigilatorDutyReport(req.user, req.validated.query, ctx(req));
    return sendReport(res, 'Invigilator duty report generated', result);
  } catch (err) {
    return next(err);
  }
};

// Dashboards
const getMyDashboard = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Dashboard retrieved successfully', await systemService.getMyDashboard(req.user));
  } catch (err) {
    return next(err);
  }
};

module.exports = {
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
