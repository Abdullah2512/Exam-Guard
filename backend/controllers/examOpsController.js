const examService = require('../services/examOpsService');
const { sendSuccess } = require('../utils/response');

const ctx = (req) => ({
  ipAddress: req.ip || null,
  userAgent: req.get('user-agent') || null,
});

// Rooms & Seats
const listRooms = async (req, res, next) => {
  try {
    const { items, meta } = await examService.listRooms(req.validated.query);
    return sendSuccess(res, 200, 'Rooms retrieved successfully', items, meta);
  } catch (err) {
    return next(err);
  }
};
const getRoomById = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Room retrieved successfully', await examService.getRoomById(req.validated.params.id));
  } catch (err) {
    return next(err);
  }
};
const createRoom = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Room created successfully', await examService.createRoom(req.user, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const updateRoom = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Room updated successfully', await examService.updateRoom(req.user, req.validated.params.id, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const deactivateRoom = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Room deactivated successfully', await examService.deactivateRoom(req.user, req.validated.params.id, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const listRoomSeats = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Seats retrieved successfully', await examService.listRoomSeats(req.validated.params.roomId));
  } catch (err) {
    return next(err);
  }
};
const createSeat = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Seat created successfully', await examService.createSeat(req.user, req.validated.params.roomId, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const bulkCreateSeats = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Seats created successfully', await examService.bulkCreateSeats(req.user, req.validated.params.roomId, req.validated.body.seats, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const updateSeat = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Seat updated successfully', await examService.updateSeat(req.user, req.validated.params.roomId, req.validated.params.seatId, req.validated.body));
  } catch (err) {
    return next(err);
  }
};
const deleteSeat = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Seat deleted successfully', await examService.deleteSeat(req.user, req.validated.params.roomId, req.validated.params.seatId));
  } catch (err) {
    return next(err);
  }
};

// Exam Sessions & History
const listSessions = async (req, res, next) => {
  try {
    const { items, meta } = await examService.listSessions(req.user, req.validated.query);
    return sendSuccess(res, 200, 'Exam sessions retrieved successfully', items, meta);
  } catch (err) {
    return next(err);
  }
};
const getSessionById = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Exam session retrieved successfully', await examService.getSessionById(req.user, req.validated.params.id));
  } catch (err) {
    return next(err);
  }
};
const createSession = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Exam session scheduled successfully', await examService.createSession(req.user, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const updateSession = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Exam session updated successfully', await examService.updateSession(req.user, req.validated.params.id, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const cancelSession = async (req, res, next) => {
  try {
    const reason = req.body && typeof req.body.reason === 'string' ? req.body.reason.trim().slice(0, 500) : null;
    return sendSuccess(res, 200, 'Exam session cancelled successfully', await examService.cancelSession(req.user, req.validated.params.id, reason, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const listSessionHistory = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Exam session history retrieved successfully', await examService.listSessionHistory(req.user, req.validated.params.id));
  } catch (err) {
    return next(err);
  }
};

// Session Rooms
const listSessionRooms = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Session rooms retrieved successfully', await examService.listSessionRooms(req.user, req.validated.params.id));
  } catch (err) {
    return next(err);
  }
};
const assignSessionRoom = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Room assigned to exam session successfully', await examService.assignSessionRoom(req.user, req.validated.params.id, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const removeSessionRoom = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Room removed from exam session successfully', await examService.removeSessionRoom(req.user, req.validated.params.id, req.validated.params.roomId, ctx(req)));
  } catch (err) {
    return next(err);
  }
};

// Seat Allocations
const listSeatAllocations = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Seat allocations retrieved successfully', await examService.listSeatAllocations(req.user, req.validated.params.id, req.validated.query));
  } catch (err) {
    return next(err);
  }
};
const createSeatAllocation = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Seat allocated successfully', await examService.createSeatAllocation(req.user, req.validated.params.id, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const bulkCreateSeatAllocations = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Seats allocated successfully', await examService.bulkCreateSeatAllocations(req.user, req.validated.params.id, req.validated.body.allocations, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const updateSeatAllocation = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Seat allocation updated successfully', await examService.updateSeatAllocation(req.user, req.validated.params.id, req.validated.params.allocationId, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const deleteSeatAllocation = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Seat allocation removed successfully', await examService.deleteSeatAllocation(req.user, req.validated.params.id, req.validated.params.allocationId, ctx(req)));
  } catch (err) {
    return next(err);
  }
};

// Invigilator Assignments
const listSessionInvigilators = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Invigilator assignments retrieved successfully', await examService.listSessionInvigilators(req.user, req.validated.params.id));
  } catch (err) {
    return next(err);
  }
};
const listAvailableInvigilators = async (req, res, next) => {
  try {
    const { items, meta } = await examService.listAvailableInvigilators(req.validated.query);
    return sendSuccess(res, 200, 'Invigilators retrieved successfully', items, meta);
  } catch (err) {
    return next(err);
  }
};
const listMyInvigilatorAssignments = async (req, res, next) => {
  try {
    const { items, meta } = await examService.listMyInvigilatorAssignments(req.user, req.validated.query);
    return sendSuccess(res, 200, 'Invigilator assignments retrieved successfully', items, meta);
  } catch (err) {
    return next(err);
  }
};
const assignInvigilator = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Invigilator assigned successfully', await examService.assignInvigilator(req.user, req.validated.params.id, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const updateInvigilatorAssignment = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Invigilator assignment updated successfully', await examService.updateInvigilatorAssignment(req.user, req.validated.params.assignmentId, req.validated.body.assignmentStatus, ctx(req)));
  } catch (err) {
    return next(err);
  }
};

// Attendance
const listSessionAttendance = async (req, res, next) => {
  try {
    const { items, meta } = await examService.listSessionAttendance(req.user, req.validated.params.id, req.validated.query);
    return sendSuccess(res, 200, 'Attendance retrieved successfully', items, meta);
  } catch (err) {
    return next(err);
  }
};
const recordAttendance = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Attendance recorded successfully', await examService.recordAttendance(req.user, req.validated.params.id, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const bulkRecordAttendance = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Attendance records saved successfully', await examService.bulkRecordAttendance(req.user, req.validated.params.id, req.validated.body.records, ctx(req)));
  } catch (err) {
    return next(err);
  }
};

// Incidents
const listIncidents = async (req, res, next) => {
  try {
    const { items, meta } = await examService.listIncidents(req.user, req.validated.query);
    return sendSuccess(res, 200, 'Incidents retrieved successfully', items, meta);
  } catch (err) {
    return next(err);
  }
};
const getIncidentById = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Incident retrieved successfully', await examService.getIncidentById(req.user, req.validated.params.id));
  } catch (err) {
    return next(err);
  }
};
const createIncident = async (req, res, next) => {
  try {
    return sendSuccess(res, 201, 'Incident reported successfully', await examService.createIncident(req.user, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};
const updateIncidentStatus = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, 'Incident status updated successfully', await examService.updateIncidentStatus(req.user, req.validated.params.id, req.validated.body, ctx(req)));
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  listRooms,
  getRoomById,
  createRoom,
  updateRoom,
  deactivateRoom,
  listRoomSeats,
  createSeat,
  bulkCreateSeats,
  updateSeat,
  deleteSeat,
  listSessions,
  getSessionById,
  createSession,
  updateSession,
  cancelSession,
  listSessionHistory,
  listSessionRooms,
  assignSessionRoom,
  removeSessionRoom,
  listSeatAllocations,
  createSeatAllocation,
  bulkCreateSeatAllocations,
  updateSeatAllocation,
  deleteSeatAllocation,
  listSessionInvigilators,
  listAvailableInvigilators,
  listMyInvigilatorAssignments,
  assignInvigilator,
  updateInvigilatorAssignment,
  listSessionAttendance,
  recordAttendance,
  bulkRecordAttendance,
  listIncidents,
  getIncidentById,
  createIncident,
  updateIncidentStatus,
};
