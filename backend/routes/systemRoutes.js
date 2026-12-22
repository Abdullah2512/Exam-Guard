const express = require('express');
const sc = require('../controllers/systemController');
const authenticate = require('../middleware/authenticate');
const { authorize } = require('../middleware/authorize');
const { validateBody, validateParams, validateQuery } = require('../middleware/validate');
const { noStore } = require('../middleware/securityHeaders');
const { ROLES } = require('../config/constants');
const {
  validateUuidParam,
  validateListNotificationsQuery,
  validateCreateNotificationBody,
  validateBulkNotificationBody,
  validateListAuditLogsQuery,
  validateExamScheduleReportQuery,
  validateAwardListReportQuery,
  validateModerationIncidentReportQuery,
  validateInvigilatorDutyReportQuery,
} = require('../utils/systemValidators');

const NOTIF_SENDERS = [ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR, ROLES.MODERATOR];
const OPS_REPORTERS = [ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR];
const AWARD_REPORTERS = [ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR, ROLES.MODERATOR, ROLES.INSTRUCTOR];
const MOD_REPORTERS = [ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR, ROLES.MODERATOR];

const idParam = validateParams(validateUuidParam('id'));

// ===========================================================================
// Notifications Router (/api/v1/notifications)
// ===========================================================================
const notificationRouter = express.Router();
notificationRouter.use(authenticate, noStore);

notificationRouter.get('/', validateQuery(validateListNotificationsQuery), sc.listMyNotifications);
notificationRouter.get('/unread-count', sc.getMyUnreadCount);
notificationRouter.patch('/read-all', sc.markAllNotificationsRead);
notificationRouter.patch('/:id/read', idParam, sc.markNotificationRead);
notificationRouter.post('/', authorize(...NOTIF_SENDERS), validateBody(validateCreateNotificationBody), sc.sendNotification);
notificationRouter.post('/bulk', authorize(...NOTIF_SENDERS), validateBody(validateBulkNotificationBody), sc.sendBulkNotifications);

// ===========================================================================
// Reports Router (/api/v1/reports)
// ===========================================================================
const reportRouter = express.Router();
reportRouter.use(authenticate, noStore);

reportRouter.get('/exam-schedule', authorize(...OPS_REPORTERS), validateQuery(validateExamScheduleReportQuery), sc.getExamScheduleReport);
reportRouter.get('/award-list', authorize(...AWARD_REPORTERS), validateQuery(validateAwardListReportQuery), sc.getAwardListReport);
reportRouter.get('/moderation-incidents', authorize(...MOD_REPORTERS), validateQuery(validateModerationIncidentReportQuery), sc.getModerationIncidentReport);
reportRouter.get('/invigilator-duties', authorize(...OPS_REPORTERS), validateQuery(validateInvigilatorDutyReportQuery), sc.getInvigilatorDutyReport);

// ===========================================================================
// Dashboards Router (/api/v1/dashboards)
// ===========================================================================
const dashboardRouter = express.Router();
dashboardRouter.use(authenticate, noStore);

dashboardRouter.get('/me', sc.getMyDashboard);

// ===========================================================================
// Audit Logs Router (/api/v1/audit-logs)
// ===========================================================================
const auditRouter = express.Router();
auditRouter.use(authenticate, noStore);

auditRouter.get('/', authorize(ROLES.ADMINISTRATOR), validateQuery(validateListAuditLogsQuery), sc.listAuditLogs);
auditRouter.get('/:id', authorize(ROLES.ADMINISTRATOR), idParam, sc.getAuditLogById);

module.exports = {
  notificationRouter,
  reportRouter,
  dashboardRouter,
  auditRouter,
};
