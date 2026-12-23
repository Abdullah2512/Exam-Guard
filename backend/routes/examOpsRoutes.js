const express = require('express');
const examController = require('../controllers/examOpsController');
const authenticate = require('../middleware/authenticate');
const { authorize } = require('../middleware/authorize');
const { validateBody, validateParams, validateQuery } = require('../middleware/validate');
const { noStore } = require('../middleware/securityHeaders');
const { ROLES } = require('../config/constants');
const {
  validateUuidParam,
  validateCreateRoomBody,
  validateUpdateRoomBody,
  validateListRoomsQuery,
  validateCreateSeatBody,
  validateBulkCreateSeatsBody,
  validateUpdateSeatBody,
  validateCreateSessionBody,
  validateUpdateSessionBody,
  validateListSessionsQuery,
  validateAssignSessionRoomBody,
  validateCreateSeatAllocationBody,
  validateBulkSeatAllocationsBody,
  validateUpdateSeatAllocationBody,
  validateListSeatAllocationsQuery,
  validateCreateInvigilatorAssignmentBody,
  validateUpdateInvigilatorAssignmentBody,
  validateListInvigilatorsQuery,
  validateListMyAssignmentsQuery,
  validateUpsertAttendanceBody,
  validateBulkAttendanceBody,
  validateListAttendanceQuery,
  validateCreateIncidentBody,
  validateUpdateIncidentBody,
  validateListIncidentsQuery,
} = require('../utils/examOpsValidators');

const OPS_MANAGERS = [ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR];
const ROOM_READERS = [ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR, ROLES.INVIGILATOR];
const SESSION_READERS = [
  ROLES.ADMINISTRATOR,
  ROLES.EXAM_COORDINATOR,
  ROLES.INVIGILATOR,
  ROLES.INSTRUCTOR,
  ROLES.STUDENT,
];
const DUTY_STAFF = [ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR, ROLES.INVIGILATOR];

const idParam = validateParams(validateUuidParam('id'));
const roomIdParam = validateParams(validateUuidParam('roomId'));
const seatIdParam = validateParams(validateUuidParam('seatId'));
const allocationIdParam = validateParams(validateUuidParam('allocationId'));
const assignmentIdParam = validateParams(validateUuidParam('assignmentId'));

// ===========================================================================
// Rooms Router (/api/v1/rooms)
// ===========================================================================
const roomRouter = express.Router();
roomRouter.use(authenticate, noStore);

roomRouter.get('/', authorize(...ROOM_READERS), validateQuery(validateListRoomsQuery), examController.listRooms);
roomRouter.post('/', authorize(...OPS_MANAGERS), validateBody(validateCreateRoomBody), examController.createRoom);
roomRouter.get('/:id', authorize(...ROOM_READERS), idParam, examController.getRoomById);
roomRouter.patch('/:id', authorize(...OPS_MANAGERS), idParam, validateBody(validateUpdateRoomBody), examController.updateRoom);
roomRouter.delete('/:id', authorize(...OPS_MANAGERS), idParam, examController.deactivateRoom);

roomRouter.get('/:roomId/seats', authorize(...ROOM_READERS), roomIdParam, examController.listRoomSeats);
roomRouter.post('/:roomId/seats', authorize(...OPS_MANAGERS), roomIdParam, validateBody(validateCreateSeatBody), examController.createSeat);
roomRouter.post('/:roomId/seats/bulk', authorize(...OPS_MANAGERS), roomIdParam, validateBody(validateBulkCreateSeatsBody), examController.bulkCreateSeats);
roomRouter.patch('/:roomId/seats/:seatId', authorize(...OPS_MANAGERS), roomIdParam, seatIdParam, validateBody(validateUpdateSeatBody), examController.updateSeat);
roomRouter.delete('/:roomId/seats/:seatId', authorize(...OPS_MANAGERS), roomIdParam, seatIdParam, examController.deleteSeat);

// ===========================================================================
// Exam Sessions Router (/api/v1/exam-sessions)
// ===========================================================================
const examSessionRouter = express.Router();
examSessionRouter.use(authenticate, noStore);

// Literal routes before /:id
examSessionRouter.get('/invigilators', authorize(...OPS_MANAGERS), validateQuery(validateListInvigilatorsQuery), examController.listAvailableInvigilators);
examSessionRouter.get('/my-assignments', authorize(ROLES.INVIGILATOR), validateQuery(validateListMyAssignmentsQuery), examController.listMyInvigilatorAssignments);
examSessionRouter.patch(
  '/invigilator-assignments/:assignmentId',
  authorize(...DUTY_STAFF),
  assignmentIdParam,
  validateBody(validateUpdateInvigilatorAssignmentBody),
  examController.updateInvigilatorAssignment
);

// Sessions CRUD & History
examSessionRouter.get('/', authorize(...SESSION_READERS), validateQuery(validateListSessionsQuery), examController.listSessions);
examSessionRouter.post('/', authorize(...OPS_MANAGERS), validateBody(validateCreateSessionBody), examController.createSession);
examSessionRouter.get('/:id', authorize(...SESSION_READERS), idParam, examController.getSessionById);
examSessionRouter.patch('/:id', authorize(...OPS_MANAGERS), idParam, validateBody(validateUpdateSessionBody), examController.updateSession);
examSessionRouter.delete('/:id', authorize(...OPS_MANAGERS), idParam, examController.cancelSession);
examSessionRouter.get('/:id/history', authorize(...OPS_MANAGERS), idParam, examController.listSessionHistory);

// Session Rooms
examSessionRouter.get('/:id/rooms', authorize(...SESSION_READERS), idParam, examController.listSessionRooms);
examSessionRouter.post('/:id/rooms', authorize(...OPS_MANAGERS), idParam, validateBody(validateAssignSessionRoomBody), examController.assignSessionRoom);
examSessionRouter.delete('/:id/rooms/:roomId', authorize(...OPS_MANAGERS), idParam, roomIdParam, examController.removeSessionRoom);

// Seat Allocations
examSessionRouter.get('/:id/seat-allocations', authorize(...SESSION_READERS), idParam, validateQuery(validateListSeatAllocationsQuery), examController.listSeatAllocations);
examSessionRouter.post('/:id/seat-allocations', authorize(...OPS_MANAGERS), idParam, validateBody(validateCreateSeatAllocationBody), examController.createSeatAllocation);
examSessionRouter.post('/:id/seat-allocations/bulk', authorize(...OPS_MANAGERS), idParam, validateBody(validateBulkSeatAllocationsBody), examController.bulkCreateSeatAllocations);
examSessionRouter.patch('/:id/seat-allocations/:allocationId', authorize(...OPS_MANAGERS), idParam, allocationIdParam, validateBody(validateUpdateSeatAllocationBody), examController.updateSeatAllocation);
examSessionRouter.delete('/:id/seat-allocations/:allocationId', authorize(...OPS_MANAGERS), idParam, allocationIdParam, examController.deleteSeatAllocation);

// Invigilator Assignments
examSessionRouter.get('/:id/invigilators', authorize(...DUTY_STAFF), idParam, examController.listSessionInvigilators);
examSessionRouter.post('/:id/invigilators', authorize(...OPS_MANAGERS), idParam, validateBody(validateCreateInvigilatorAssignmentBody), examController.assignInvigilator);

// Attendance
examSessionRouter.get('/:id/attendance', authorize(...SESSION_READERS), idParam, validateQuery(validateListAttendanceQuery), examController.listSessionAttendance);
examSessionRouter.put('/:id/attendance', authorize(...DUTY_STAFF), idParam, validateBody(validateUpsertAttendanceBody), examController.recordAttendance);
examSessionRouter.post('/:id/attendance/bulk', authorize(...DUTY_STAFF), idParam, validateBody(validateBulkAttendanceBody), examController.bulkRecordAttendance);

// ===========================================================================
// Incidents Router (/api/v1/incidents)
// ===========================================================================
const incidentRouter = express.Router();
incidentRouter.use(authenticate, noStore);

incidentRouter.get('/', authorize(...DUTY_STAFF), validateQuery(validateListIncidentsQuery), examController.listIncidents);
incidentRouter.post('/', authorize(...DUTY_STAFF), validateBody(validateCreateIncidentBody), examController.createIncident);
incidentRouter.get('/:id', authorize(...DUTY_STAFF), idParam, examController.getIncidentById);
incidentRouter.patch('/:id/status', authorize(...OPS_MANAGERS), idParam, validateBody(validateUpdateIncidentBody), examController.updateIncidentStatus);

module.exports = {
  roomRouter,
  examSessionRouter,
  incidentRouter,
};
