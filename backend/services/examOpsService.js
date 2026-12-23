const pool = require('../config/db');
const AppError = require('../utils/AppError');
const { ROLES } = require('../config/constants');
const examModel = require('../models/examOpsModel');
const auditLogModel = require('../models/auditLogModel');
const userModel = require('../models/userModel');
const { notifyUsers, notifySession } = require('./notificationEvents');

const hasAnyRole = (user, roles) =>
  Boolean(user && Array.isArray(user.roles) && user.roles.some((r) => roles.includes(r)));

const isAdmin = (user) => hasAnyRole(user, [ROLES.ADMINISTRATOR]);
const isCoordinator = (user) => hasAnyRole(user, [ROLES.EXAM_COORDINATOR]);
const isAdminOrCoordinator = (user) => hasAnyRole(user, [ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR]);
const isInvigilator = (user) => hasAnyRole(user, [ROLES.INVIGILATOR]);
const isInstructor = (user) => hasAnyRole(user, [ROLES.INSTRUCTOR]);
const isStudent = (user) => hasAnyRole(user, [ROLES.STUDENT]);

const SESSION_TRANSITIONS = Object.freeze({
  scheduled: ['in_progress', 'completed', 'cancelled'],
  in_progress: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
});

const INCIDENT_TRANSITIONS = Object.freeze({
  open: ['under_review', 'resolved', 'dismissed'],
  under_review: ['resolved', 'dismissed'],
  resolved: [],
  dismissed: [],
});

const mapDbError = (err, { deleteContext = false } = {}) => {
  if (!err || !err.code) throw err;
  if (err.code === '55000') {
    throw new AppError(409, err.message, { code: 'WORKFLOW_STATE_ERROR' });
  }
  if (err.code === '23001') {
    throw new AppError(409, 'Resource cannot be deleted because it is referenced by other records', {
      code: 'RESOURCE_IN_USE',
    });
  }
  if (err.code === '23505') {
    const msgs = {
      rooms_room_code_key: 'A room with this room code already exists',
      seats_room_id_seat_code_key: 'A seat with this code already exists in this room',
      session_rooms_pkey: 'This room is already assigned to the exam session',
      seat_allocations_exam_session_id_enrollment_id_key: 'Student already has a seat allocated for this exam session',
      seat_allocations_exam_session_id_seat_id_key: 'This seat is already allocated for this exam session',
      invigilator_assignments_exam_session_id_room_id_invigilator_u_key:
        'Invigilator is already assigned to this room for this session',
    };
    throw new AppError(409, msgs[err.constraint] || 'Duplicate record violates a unique constraint', {
      code: 'CONFLICT',
    });
  }
  if (err.code === '23503') {
    if (deleteContext) {
      throw new AppError(409, 'Resource cannot be deleted because it is referenced by other records', {
        code: 'RESOURCE_IN_USE',
      });
    }
    throw new AppError(400, err.message || 'Referenced resource does not exist or does not match', {
      code: 'REFERENCE_ERROR',
    });
  }
  if (err.code === '23514') {
    const isCapacity = err.message && err.message.toLowerCase().includes('capacity');
    throw new AppError(isCapacity ? 409 : 400, err.message || 'Operation violates a data integrity constraint', {
      code: isCapacity ? 'ROOM_CAPACITY_EXCEEDED' : 'CONSTRAINT_VIOLATION',
    });
  }
  throw err;
};

const withTransaction = async (fn, options = {}) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    if (err instanceof AppError) throw err;
    mapDbError(err, options);
  } finally {
    client.release();
  }
};

const assertSessionOpen = (session, action) => {
  if (['cancelled', 'completed'].includes(session.status)) {
    throw new AppError(409, `Cannot ${action} a ${session.status} exam session`, {
      code: 'WORKFLOW_STATE_ERROR',
    });
  }
};

const lockOpenSession = async (sessionId, action, client) => {
  const session = await examModel.lockSessionById(sessionId, client);
  if (!session) throw new AppError(404, 'Exam session not found', { code: 'SESSION_NOT_FOUND' });
  assertSessionOpen(session, action);
  return session;
};

const notifySeat = (user, session, allocation, title, client) =>
  notifyUsers(
    {
      actorUserId: user.id,
      recipientUserIds: [allocation.studentUserId],
      notificationType: 'seating',
      title,
      message: `${session.title}: room ${allocation.roomCode}, seat ${allocation.seatCode}.`,
      referenceType: 'exam_session',
      referenceId: session.id,
    },
    client
  );

const notifyDuty = (user, assignment, title, client) =>
  notifyUsers(
    {
      actorUserId: user.id,
      recipientUserIds: [assignment.invigilatorUserId],
      notificationType: 'assignment',
      title,
      message: `${assignment.sessionTitle}, room ${assignment.roomCode}.`,
      referenceType: 'exam_session',
      referenceId: assignment.examSessionId,
    },
    client
  );

const assertCanAccessSession = async (user, sessionId, client = pool) => {
  if (isAdminOrCoordinator(user)) return;
  if (isInvigilator(user)) {
    const assigned = await examModel.isInvigilatorAssignedToSession(sessionId, user.id, null, client);
    if (assigned) return;
  }
  if (isInstructor(user)) {
    const assigned = await examModel.isInstructorAssignedToSession(sessionId, user.id, client);
    if (assigned) return;
  }
  if (isStudent(user)) {
    const enrolled = await examModel.isStudentEnrolledInSession(sessionId, user.id, client);
    if (enrolled) return;
  }
  throw new AppError(403, 'You do not have permission to access this exam session', { code: 'FORBIDDEN' });
};

// ===========================================================================
// Rooms & Seats
// ===========================================================================
const listRooms = (query) => examModel.listRooms(query);

const getRoomById = async (id) => {
  const room = await examModel.findRoomById(id);
  if (!room) throw new AppError(404, 'Room not found', { code: 'ROOM_NOT_FOUND' });
  return room;
};

const createRoom = (user, payload, context = {}) =>
  withTransaction(async (client) => {
    const room = await examModel.createRoom(payload, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'exam.room_created',
        entityType: 'room',
        entityId: room.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { roomCode: room.roomCode, capacity: room.capacity },
      },
      client
    );
    return room;
  });

const updateRoom = (user, id, updates, context = {}) =>
  withTransaction(async (client) => {
    const existing = await examModel.lockRoom(id, client);
    if (!existing) throw new AppError(404, 'Room not found', { code: 'ROOM_NOT_FOUND' });
    const room = await examModel.updateRoom(id, updates, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'exam.room_updated',
        entityType: 'room',
        entityId: id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { updatedFields: Object.keys(updates) },
      },
      client
    );
    return room;
  });

const deactivateRoom = (user, id, context = {}) =>
  updateRoom(user, id, { status: 'inactive' }, context);

const listRoomSeats = async (roomId) => {
  await getRoomById(roomId);
  return examModel.listRoomSeats(roomId);
};

const createSeat = (user, roomId, payload, context = {}) =>
  withTransaction(async (client) => {
    const room = await examModel.findRoomById(roomId, client);
    if (!room) throw new AppError(404, 'Room not found', { code: 'ROOM_NOT_FOUND' });
    const seat = await examModel.createSeat(roomId, payload, client);
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'exam.seat_created',
        entityType: 'seat',
        entityId: seat.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { roomId, seatCode: seat.seatCode },
      },
      client
    );
    return seat;
  });

const bulkCreateSeats = (user, roomId, seats, context = {}) =>
  withTransaction(async (client) => {
    const room = await examModel.lockRoom(roomId, client);
    if (!room) throw new AppError(404, 'Room not found', { code: 'ROOM_NOT_FOUND' });
    const created = [];
    for (const seat of seats) {
      created.push(await examModel.createSeat(roomId, seat, client));
    }
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'exam.seats_bulk_created',
        entityType: 'room',
        entityId: roomId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { count: created.length },
      },
      client
    );
    return created;
  });

const updateSeat = (user, roomId, seatId, updates) =>
  withTransaction(async (client) => {
    const seat = await examModel.updateSeat(roomId, seatId, updates, client);
    if (!seat) throw new AppError(404, 'Seat not found in this room', { code: 'SEAT_NOT_FOUND' });
    return seat;
  });

const deleteSeat = (user, roomId, seatId) =>
  withTransaction(
    async (client) => {
      const removed = await examModel.deleteSeat(roomId, seatId, client);
      if (!removed) throw new AppError(404, 'Seat not found in this room', { code: 'SEAT_NOT_FOUND' });
      return { deleted: true, id: seatId };
    },
    { deleteContext: true }
  );

// ===========================================================================
// Exam Sessions & History
// ===========================================================================
const listSessions = (user, query) => {
  if (isAdminOrCoordinator(user)) {
    return examModel.listSessions(query);
  }
  if (isInvigilator(user)) {
    return examModel.listSessions(query, { scopeInvigilatorUserId: user.id });
  }
  if (isInstructor(user)) {
    return examModel.listSessions(query, { scopeInstructorUserId: user.id });
  }
  return examModel.listSessions(query, { scopeStudentUserId: user.id });
};

const getSessionById = async (user, id) => {
  const session = await examModel.findSessionById(id);
  if (!session) throw new AppError(404, 'Exam session not found', { code: 'SESSION_NOT_FOUND' });
  await assertCanAccessSession(user, id);
  return session;
};

const createSession = (user, payload, context = {}) =>
  withTransaction(async (client) => {
    const offering = await examModel.lockCourseOffering(payload.courseOfferingId, client);
    if (!offering) {
      throw new AppError(404, 'Referenced course offering not found', { code: 'COURSE_OFFERING_NOT_FOUND' });
    }
    if (offering.status === 'cancelled') {
      throw new AppError(409, 'Cannot schedule an exam session for a cancelled course offering', {
        code: 'OFFERING_CANCELLED',
      });
    }

    // Lock section to serialize concurrent schedule conflict checks for the same student cohort
    await examModel.lockSection(offering.section_id, client);

    const conflict = await examModel.findOverlappingOfferingOrSectionSessions(
      {
        courseOfferingId: offering.id,
        sectionId: offering.section_id,
        startsAt: payload.startsAt,
        endsAt: payload.endsAt,
      },
      client
    );
    if (conflict) {
      throw new AppError(
        409,
        `Schedule conflict with existing exam session "${conflict.title}" (${new Date(conflict.starts_at).toISOString()} – ${new Date(conflict.ends_at).toISOString()})`,
        { code: 'SCHEDULE_CONFLICT' }
      );
    }

    const session = await examModel.createSession(
      {
        courseOfferingId: offering.id,
        courseId: offering.course_id,
        paperVersionId: payload.paperVersionId,
        title: payload.title,
        startsAt: payload.startsAt,
        endsAt: payload.endsAt,
        createdBy: user.id,
      },
      client
    );

    await examModel.createSessionHistory(
      {
        examSessionId: session.id,
        eventType: 'created',
        details: {
          title: session.title,
          startsAt: session.startsAt,
          endsAt: session.endsAt,
          paperVersionId: session.paperVersionId,
        },
        reason: payload.reason || 'Exam session scheduled',
        changedBy: user.id,
      },
      client
    );

    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'exam.session_created',
        entityType: 'exam_session',
        entityId: session.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {
          courseOfferingId: session.courseOfferingId,
          startsAt: session.startsAt,
          endsAt: session.endsAt,
        },
      },
      client
    );

    await notifySession(
      {
        actorUserId: user.id,
        sessionId: session.id,
        audiences: ['students', 'instructors'],
        notificationType: 'exam_schedule',
        title: 'Exam scheduled',
        message: `${session.title} has been scheduled. Open the exam to see its date and time.`,
      },
      client
    );

    return session;
  });

const updateSession = (user, id, updates, context = {}) =>
  withTransaction(async (client) => {
    const existing = await examModel.lockSessionById(id, client);
    if (!existing) throw new AppError(404, 'Exam session not found', { code: 'SESSION_NOT_FOUND' });

    const offering = await examModel.lockCourseOffering(existing.course_offering_id, client);
    await examModel.lockSection(offering.section_id, client);

    const nextStartsAt = updates.startsAt || new Date(existing.starts_at).toISOString();
    const nextEndsAt = updates.endsAt || new Date(existing.ends_at).toISOString();
    if (new Date(nextEndsAt) <= new Date(nextStartsAt)) {
      throw new AppError(400, 'endsAt must be after startsAt', { code: 'INVALID_TIME_RANGE' });
    }

    const scheduleChanged =
      nextStartsAt !== new Date(existing.starts_at).toISOString() ||
      nextEndsAt !== new Date(existing.ends_at).toISOString();

    if (updates.status && updates.status !== existing.status) {
      const allowedNext = SESSION_TRANSITIONS[existing.status] || [];
      if (!allowedNext.includes(updates.status)) {
        throw new AppError(
          409,
          `Invalid exam session status transition from "${existing.status}" to "${updates.status}"`,
          { code: 'INVALID_STATUS_TRANSITION' }
        );
      }
    }

    if (scheduleChanged || updates.title !== undefined || updates.paperVersionId !== undefined) {
      assertSessionOpen(existing, 'change');
    }

    if (scheduleChanged) {
      // 1. Check course offering / section conflict
      const cohortConflict = await examModel.findOverlappingOfferingOrSectionSessions(
        {
          courseOfferingId: existing.course_offering_id,
          sectionId: offering.section_id,
          startsAt: nextStartsAt,
          endsAt: nextEndsAt,
          excludeSessionId: id,
        },
        client
      );
      if (cohortConflict) {
        throw new AppError(
          409,
          `Schedule conflict with existing exam session "${cohortConflict.title}"`,
          { code: 'SCHEDULE_CONFLICT' }
        );
      }

      // 2. Lock assigned rooms in sorted order and check room conflicts
      const roomIds = await examModel.listSessionRoomIdsForLock(id, client);
      for (const roomId of roomIds) {
        await examModel.lockRoom(roomId, client);
        const roomConflict = await examModel.findOverlappingRoomSessions(
          { roomId, startsAt: nextStartsAt, endsAt: nextEndsAt, excludeSessionId: id },
          client
        );
        if (roomConflict) {
          throw new AppError(
            409,
            `Room "${roomConflict.room_code}" conflicts with session "${roomConflict.title}" at the new time`,
            { code: 'ROOM_CONFLICT' }
          );
        }
      }

      // 3. Lock active invigilators in sorted order and check duty conflicts
      const invigilatorIds = await examModel.listSessionActiveInvigilatorIdsForLock(id, client);
      for (const invUserId of invigilatorIds) {
        await examModel.lockUserWithRoles(invUserId, client);
        const dutyConflict = await examModel.findOverlappingInvigilatorAssignments(
          {
            invigilatorUserId: invUserId,
            startsAt: nextStartsAt,
            endsAt: nextEndsAt,
            excludeSessionId: id,
          },
          client
        );
        if (dutyConflict) {
          throw new AppError(
            409,
            `Assigned invigilator has a conflicting exam session "${dutyConflict.title}" at the new time`,
            { code: 'INVIGILATOR_CONFLICT' }
          );
        }
      }
    }

    const patch = {};
    if (updates.title !== undefined) patch.title = updates.title;
    if (updates.paperVersionId !== undefined) patch.paperVersionId = updates.paperVersionId;
    if (scheduleChanged) {
      patch.startsAt = nextStartsAt;
      patch.endsAt = nextEndsAt;
    }
    if (updates.status !== undefined && updates.status !== existing.status) {
      patch.status = updates.status;
    }

    const updated =
      Object.keys(patch).length > 0
        ? await examModel.updateSession(id, patch, client)
        : await examModel.findSessionById(id, client);

    if (scheduleChanged) {
      await examModel.createSessionHistory(
        {
          examSessionId: id,
          eventType: 'schedule_changed',
          details: {
            previousStartsAt: existing.starts_at,
            previousEndsAt: existing.ends_at,
            newStartsAt: nextStartsAt,
            newEndsAt: nextEndsAt,
          },
          reason: updates.reason || 'Exam session rescheduled',
          changedBy: user.id,
        },
        client
      );
    }

    if (updates.status !== undefined && updates.status !== existing.status) {
      await examModel.createSessionHistory(
        {
          examSessionId: id,
          eventType: 'status_changed',
          details: { previousStatus: existing.status, newStatus: updates.status },
          reason: updates.reason || `Status changed to ${updates.status}`,
          changedBy: user.id,
        },
        client
      );
    }

    if (
      !scheduleChanged &&
      (updates.status === undefined || updates.status === existing.status) &&
      (updates.title !== undefined || updates.paperVersionId !== undefined)
    ) {
      await examModel.createSessionHistory(
        {
          examSessionId: id,
          eventType: 'other',
          details: { updatedFields: Object.keys(patch) },
          reason: updates.reason || 'Exam session updated',
          changedBy: user.id,
        },
        client
      );
    }

    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'exam.session_updated',
        entityType: 'exam_session',
        entityId: id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { updatedFields: Object.keys(patch) },
      },
      client
    );

    const isCancelled = patch.status === 'cancelled';
    if (isCancelled || scheduleChanged) {
      await notifySession(
        {
          actorUserId: user.id,
          sessionId: id,
          audiences: ['students', 'instructors', 'invigilators'],
          notificationType: 'exam_schedule',
          title: isCancelled ? 'Exam cancelled' : 'Exam rescheduled',
          message: isCancelled
            ? `${updated.title} has been cancelled.`
            : `The date or time of ${updated.title} has changed. Open the exam to see it.`,
        },
        client
      );
    }

    return updated;
  });

const cancelSession = (user, id, reason = null, context = {}) =>
  updateSession(user, id, { status: 'cancelled', reason: reason || 'Cancelled by coordinator/admin' }, context);

const listSessionHistory = async (user, sessionId) => {
  await getSessionById(user, sessionId);
  return examModel.listSessionHistory(sessionId);
};

// ===========================================================================
// Session Rooms (with transactional room-conflict prevention)
// ===========================================================================
const listSessionRooms = async (user, sessionId) => {
  await getSessionById(user, sessionId);
  return examModel.listSessionRooms(sessionId);
};

const assignSessionRoom = (user, sessionId, { roomId, reason }, context = {}) =>
  withTransaction(async (client) => {
    const session = await examModel.lockSessionById(sessionId, client);
    if (!session) throw new AppError(404, 'Exam session not found', { code: 'SESSION_NOT_FOUND' });
    if (['cancelled', 'completed'].includes(session.status)) {
      throw new AppError(409, `Cannot assign rooms to a ${session.status} exam session`, {
        code: 'WORKFLOW_STATE_ERROR',
      });
    }

    const room = await examModel.lockRoom(roomId, client);
    if (!room) throw new AppError(404, 'Room not found', { code: 'ROOM_NOT_FOUND' });
    if (room.status !== 'active') {
      throw new AppError(409, 'Only active rooms can be assigned to an exam session', {
        code: 'ROOM_INACTIVE',
      });
    }

    const conflict = await examModel.findOverlappingRoomSessions(
      {
        roomId,
        startsAt: new Date(session.starts_at).toISOString(),
        endsAt: new Date(session.ends_at).toISOString(),
        excludeSessionId: sessionId,
      },
      client
    );
    if (conflict) {
      throw new AppError(
        409,
        `Room "${room.room_code}" is already booked for overlapping exam session "${conflict.title}"`,
        { code: 'ROOM_CONFLICT' }
      );
    }

    const assigned = await examModel.assignSessionRoom(sessionId, roomId, user.id, client);
    await examModel.createSessionHistory(
      {
        examSessionId: sessionId,
        eventType: 'room_changed',
        details: { action: 'assigned', roomId, roomCode: room.room_code },
        reason: reason || `Assigned room ${room.room_code}`,
        changedBy: user.id,
      },
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'exam.session_room_assigned',
        entityType: 'exam_session',
        entityId: sessionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { roomId, roomCode: room.room_code },
      },
      client
    );
    await notifySession(
      {
        actorUserId: user.id,
        sessionId,
        audiences: ['students', 'instructors'],
        notificationType: 'room_change',
        title: 'Exam room added',
        message: `${session.title} now uses room ${room.room_code}.`,
      },
      client
    );
    return assigned;
  });

const removeSessionRoom = (user, sessionId, roomId, context = {}) =>
  withTransaction(
    async (client) => {
      const session = await lockOpenSession(sessionId, 'remove rooms from', client);
      const removed = await examModel.removeSessionRoom(sessionId, roomId, client);
      if (!removed) {
        throw new AppError(404, 'Room is not assigned to this exam session', {
          code: 'SESSION_ROOM_NOT_FOUND',
        });
      }
      await examModel.createSessionHistory(
        {
          examSessionId: sessionId,
          eventType: 'room_changed',
          details: { action: 'removed', roomId },
          reason: 'Room removed from exam session',
          changedBy: user.id,
        },
        client
      );
      await auditLogModel.createAuditLog(
        {
          actorUserId: user.id,
          action: 'exam.session_room_removed',
          entityType: 'exam_session',
          entityId: sessionId,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata: { roomId },
        },
        client
      );
      await notifySession(
        {
          actorUserId: user.id,
          sessionId,
          audiences: ['students', 'instructors'],
          notificationType: 'room_change',
          title: 'Exam room removed',
          message: `${session.title} no longer uses one of its rooms. Open the exam to see its rooms.`,
        },
        client
      );
      return { removed: true, examSessionId: sessionId, roomId };
    },
    { deleteContext: true }
  );

// ===========================================================================
// Seat Allocations
// ===========================================================================
const listSeatAllocations = async (user, sessionId, { roomId }) => {
  await getSessionById(user, sessionId);
  const scopeStudentUserId =
    isStudent(user) && !isAdminOrCoordinator(user) && !isInvigilator(user) && !isInstructor(user)
      ? user.id
      : null;
  return examModel.listSeatAllocations(sessionId, { roomId, scopeStudentUserId });
};

const createSeatAllocation = (user, sessionId, { enrollmentId, roomId, seatId }, context = {}) =>
  withTransaction(async (client) => {
    const session = await examModel.lockSessionById(sessionId, client);
    if (!session) throw new AppError(404, 'Exam session not found', { code: 'SESSION_NOT_FOUND' });
    if (['cancelled', 'completed'].includes(session.status)) {
      throw new AppError(409, `Cannot allocate seats for a ${session.status} exam session`, {
        code: 'WORKFLOW_STATE_ERROR',
      });
    }

    const enrollment = await examModel.findEnrollmentForSessionCheck(enrollmentId, client);
    if (!enrollment) {
      throw new AppError(404, 'Enrollment not found', { code: 'ENROLLMENT_NOT_FOUND' });
    }
    if (enrollment.course_offering_id !== session.course_offering_id) {
      throw new AppError(400, 'Enrollment does not belong to this exam session course offering', {
        code: 'ENROLLMENT_MISMATCH',
      });
    }
    if (enrollment.status !== 'enrolled') {
      throw new AppError(409, 'Only actively enrolled students can be allocated exam seats', {
        code: 'ENROLLMENT_NOT_ACTIVE',
      });
    }

    const allocation = await examModel.createSeatAllocation(
      {
        examSessionId: sessionId,
        courseOfferingId: session.course_offering_id,
        enrollmentId,
        roomId,
        seatId,
        assignedBy: user.id,
      },
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'exam.seat_allocated',
        entityType: 'seat_allocation',
        entityId: allocation.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { examSessionId: sessionId, roomId, seatId, enrollmentId },
      },
      client
    );
    await notifySeat(user, session, allocation, 'Exam seat allocated', client);
    return allocation;
  });

const bulkCreateSeatAllocations = (user, sessionId, allocations, context = {}) =>
  withTransaction(async (client) => {
    const session = await examModel.lockSessionById(sessionId, client);
    if (!session) throw new AppError(404, 'Exam session not found', { code: 'SESSION_NOT_FOUND' });
    if (['cancelled', 'completed'].includes(session.status)) {
      throw new AppError(409, `Cannot allocate seats for a ${session.status} exam session`, {
        code: 'WORKFLOW_STATE_ERROR',
      });
    }

    const created = [];
    for (const item of allocations) {
      const enrollment = await examModel.findEnrollmentForSessionCheck(item.enrollmentId, client);
      if (!enrollment || enrollment.course_offering_id !== session.course_offering_id) {
        throw new AppError(400, `Enrollment ${item.enrollmentId} does not belong to this session`, {
          code: 'ENROLLMENT_MISMATCH',
        });
      }
      if (enrollment.status !== 'enrolled') {
        throw new AppError(409, `Enrollment ${item.enrollmentId} is not active`, {
          code: 'ENROLLMENT_NOT_ACTIVE',
        });
      }
      created.push(
        await examModel.createSeatAllocation(
          {
            examSessionId: sessionId,
            courseOfferingId: session.course_offering_id,
            enrollmentId: item.enrollmentId,
            roomId: item.roomId,
            seatId: item.seatId,
            assignedBy: user.id,
          },
          client
        )
      );
    }

    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'exam.seats_bulk_allocated',
        entityType: 'exam_session',
        entityId: sessionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { count: created.length },
      },
      client
    );
    for (const allocation of created) {
      await notifySeat(user, session, allocation, 'Exam seat allocated', client);
    }
    return created;
  });

const updateSeatAllocation = (user, sessionId, allocationId, { roomId, seatId }, context = {}) =>
  withTransaction(async (client) => {
    const session = await lockOpenSession(sessionId, 'change seats of', client);
    const updated = await examModel.updateSeatAllocation(allocationId, sessionId, { roomId, seatId }, client);
    if (!updated) throw new AppError(404, 'Seat allocation not found', { code: 'ALLOCATION_NOT_FOUND' });
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'exam.seat_allocation_updated',
        entityType: 'seat_allocation',
        entityId: allocationId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { examSessionId: sessionId, roomId, seatId },
      },
      client
    );
    await notifySeat(user, session, updated, 'Exam seat changed', client);
    return updated;
  });

const deleteSeatAllocation = (user, sessionId, allocationId, context = {}) =>
  withTransaction(
    async (client) => {
      const session = await lockOpenSession(sessionId, 'change seats of', client);
      const allocation = await examModel.findSeatAllocationById(allocationId, client);
      const removed = await examModel.deleteSeatAllocation(allocationId, sessionId, client);
      if (!removed) throw new AppError(404, 'Seat allocation not found', { code: 'ALLOCATION_NOT_FOUND' });
      await auditLogModel.createAuditLog(
        {
          actorUserId: user.id,
          action: 'exam.seat_allocation_deleted',
          entityType: 'seat_allocation',
          entityId: allocationId,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata: { examSessionId: sessionId },
        },
        client
      );
      await notifyUsers(
        {
          actorUserId: user.id,
          recipientUserIds: [allocation.studentUserId],
          notificationType: 'seating',
          title: 'Exam seat removed',
          message: `Your seat for ${session.title} was removed. You will be told when you have a new one.`,
          referenceType: 'exam_session',
          referenceId: sessionId,
        },
        client
      );
      return { deleted: true, id: allocationId };
    },
    { deleteContext: true }
  );

// ===========================================================================
// Invigilator Assignments (with transactional conflict prevention)
// ===========================================================================
const listSessionInvigilators = async (user, sessionId) => {
  await getSessionById(user, sessionId);
  return examModel.listSessionInvigilators(sessionId);
};

/** Who can be assigned. Coordinators may not list users, so they get names and emails only. */
const listAvailableInvigilators = async ({ page, limit, search }) => {
  const { items, meta } = await userModel.listUsers({
    page,
    limit,
    search,
    role: ROLES.INVIGILATOR,
    status: 'active',
    sortBy: 'familyName',
    sortOrder: 'asc',
  });
  return {
    items: items.map(({ id, givenName, familyName, email }) => ({ id, givenName, familyName, email })),
    meta,
  };
};

const listMyInvigilatorAssignments = (user, query) =>
  examModel.listMyInvigilatorAssignments(user.id, query);

const assignInvigilator = (user, sessionId, payload, context = {}) =>
  withTransaction(async (client) => {
    const session = await examModel.lockSessionById(sessionId, client);
    if (!session) throw new AppError(404, 'Exam session not found', { code: 'SESSION_NOT_FOUND' });
    if (['cancelled', 'completed'].includes(session.status)) {
      throw new AppError(409, `Cannot assign invigilators to a ${session.status} exam session`, {
        code: 'WORKFLOW_STATE_ERROR',
      });
    }

    const sessionRoom = await examModel.findSessionRoom(sessionId, payload.roomId, client);
    if (!sessionRoom) {
      throw new AppError(400, 'Room must be assigned to this exam session before assigning invigilators', {
        code: 'SESSION_ROOM_REQUIRED',
      });
    }

    const targetUser = await examModel.lockUserWithRoles(payload.invigilatorUserId, client);
    if (!targetUser) {
      throw new AppError(404, 'Invigilator user not found', { code: 'USER_NOT_FOUND' });
    }
    if (targetUser.account_status !== 'active') {
      throw new AppError(409, 'Invigilator account must be active', { code: 'ACCOUNT_NOT_ACTIVE' });
    }
    if (!targetUser.roles.includes(ROLES.INVIGILATOR)) {
      throw new AppError(400, 'Assigned user must hold the invigilator role', {
        code: 'ROLE_REQUIRED',
      });
    }

    if (payload.assignmentStatus !== 'cancelled') {
      const conflict = await examModel.findOverlappingInvigilatorAssignments(
        {
          invigilatorUserId: payload.invigilatorUserId,
          startsAt: new Date(session.starts_at).toISOString(),
          endsAt: new Date(session.ends_at).toISOString(),
        },
        client
      );
      if (conflict) {
        throw new AppError(
          409,
          `Invigilator is already assigned to overlapping exam session "${conflict.title}" in room "${conflict.room_code}"`,
          { code: 'INVIGILATOR_CONFLICT' }
        );
      }
    }

    const assignment = await examModel.createInvigilatorAssignment(
      {
        examSessionId: sessionId,
        roomId: payload.roomId,
        invigilatorUserId: payload.invigilatorUserId,
        assignmentStatus: payload.assignmentStatus,
        assignedBy: user.id,
      },
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'exam.invigilator_assigned',
        entityType: 'invigilator_assignment',
        entityId: assignment.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {
          examSessionId: sessionId,
          roomId: payload.roomId,
          invigilatorUserId: payload.invigilatorUserId,
        },
      },
      client
    );
    if (assignment.assignmentStatus !== 'cancelled') {
      await notifyDuty(user, assignment, 'Invigilation duty assigned', client);
    }
    return assignment;
  });

const updateInvigilatorAssignment = (user, assignmentId, assignmentStatus, context = {}) =>
  withTransaction(async (client) => {
    const existing = await examModel.findInvigilatorAssignmentById(assignmentId, client);
    if (!existing) {
      throw new AppError(404, 'Invigilator assignment not found', { code: 'ASSIGNMENT_NOT_FOUND' });
    }

    if (!isAdminOrCoordinator(user)) {
      // Invigilators may only confirm their own assignment
      if (
        !isInvigilator(user) ||
        existing.invigilatorUserId !== user.id ||
        assignmentStatus !== 'confirmed'
      ) {
        throw new AppError(403, 'You may only confirm your own invigilator assignment', {
          code: 'FORBIDDEN',
        });
      }
      if (existing.assignmentStatus !== 'assigned') {
        throw new AppError(409, `A duty that is ${existing.assignmentStatus} cannot be confirmed`, {
          code: 'INVALID_STATUS_TRANSITION',
        });
      }
    }

    // Re-check conflicts if reactivating a cancelled assignment
    if (existing.assignmentStatus === 'cancelled' && assignmentStatus !== 'cancelled') {
      await examModel.lockUserWithRoles(existing.invigilatorUserId, client);
      const conflict = await examModel.findOverlappingInvigilatorAssignments(
        {
          invigilatorUserId: existing.invigilatorUserId,
          startsAt: new Date(existing.startsAt).toISOString(),
          endsAt: new Date(existing.endsAt).toISOString(),
          excludeAssignmentId: assignmentId,
        },
        client
      );
      if (conflict) {
        throw new AppError(
          409,
          `Cannot reactivate assignment due to conflict with "${conflict.title}" in room "${conflict.room_code}"`,
          { code: 'INVIGILATOR_CONFLICT' }
        );
      }
    }

    const updated = await examModel.updateInvigilatorAssignmentStatus(
      assignmentId,
      assignmentStatus,
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'exam.invigilator_assignment_updated',
        entityType: 'invigilator_assignment',
        entityId: assignmentId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { previousStatus: existing.assignmentStatus, newStatus: assignmentStatus },
      },
      client
    );
    const wasCancelled = existing.assignmentStatus === 'cancelled';
    if (!wasCancelled && assignmentStatus === 'cancelled') {
      await notifyDuty(user, updated, 'Invigilation duty cancelled', client);
    } else if (wasCancelled && assignmentStatus !== 'cancelled') {
      await notifyDuty(user, updated, 'Invigilation duty assigned', client);
    }
    return updated;
  });

// ===========================================================================
// Attendance
// ===========================================================================
const assertCanManageAttendance = async (user, sessionId, client = pool) => {
  if (isAdminOrCoordinator(user)) return;
  if (isInvigilator(user)) {
    const assigned = await examModel.isInvigilatorAssignedToSession(sessionId, user.id, null, client);
    if (assigned) return;
  }
  throw new AppError(403, 'You are not assigned to mark attendance for this exam session', {
    code: 'FORBIDDEN',
  });
};

const listSessionAttendance = async (user, sessionId, query) => {
  await getSessionById(user, sessionId);
  const scopeStudentUserId =
    isStudent(user) && !isAdminOrCoordinator(user) && !isInvigilator(user) && !isInstructor(user)
      ? user.id
      : null;
  return examModel.listSessionAttendance(sessionId, query, { scopeStudentUserId });
};

const recordAttendance = (user, sessionId, payload, context = {}) =>
  withTransaction(async (client) => {
    const session = await examModel.findSessionById(sessionId, client);
    if (!session) throw new AppError(404, 'Exam session not found', { code: 'SESSION_NOT_FOUND' });
    await assertCanManageAttendance(user, sessionId, client);
    if (session.status === 'cancelled') {
      throw new AppError(409, 'Cannot record attendance for a cancelled exam session', {
        code: 'WORKFLOW_STATE_ERROR',
      });
    }

    const enrollment = await examModel.findEnrollmentForSessionCheck(payload.enrollmentId, client);
    if (!enrollment || enrollment.course_offering_id !== session.courseOfferingId) {
      throw new AppError(400, 'Enrollment does not belong to this exam session course offering', {
        code: 'ENROLLMENT_MISMATCH',
      });
    }

    const record = await examModel.upsertAttendance(
      {
        examSessionId: sessionId,
        courseOfferingId: session.courseOfferingId,
        enrollmentId: payload.enrollmentId,
        attendanceStatus: payload.attendanceStatus,
        markedBy: user.id,
        notes: payload.notes,
      },
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'exam.attendance_marked',
        entityType: 'attendance',
        entityId: record.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: {
          examSessionId: sessionId,
          enrollmentId: payload.enrollmentId,
          attendanceStatus: payload.attendanceStatus,
        },
      },
      client
    );
    return record;
  });

const bulkRecordAttendance = (user, sessionId, records, context = {}) =>
  withTransaction(async (client) => {
    const session = await examModel.findSessionById(sessionId, client);
    if (!session) throw new AppError(404, 'Exam session not found', { code: 'SESSION_NOT_FOUND' });
    await assertCanManageAttendance(user, sessionId, client);
    if (session.status === 'cancelled') {
      throw new AppError(409, 'Cannot record attendance for a cancelled exam session', {
        code: 'WORKFLOW_STATE_ERROR',
      });
    }

    const saved = [];
    for (const item of records) {
      const enrollment = await examModel.findEnrollmentForSessionCheck(item.enrollmentId, client);
      if (!enrollment || enrollment.course_offering_id !== session.courseOfferingId) {
        throw new AppError(400, `Enrollment ${item.enrollmentId} does not belong to this session`, {
          code: 'ENROLLMENT_MISMATCH',
        });
      }
      saved.push(
        await examModel.upsertAttendance(
          {
            examSessionId: sessionId,
            courseOfferingId: session.courseOfferingId,
            enrollmentId: item.enrollmentId,
            attendanceStatus: item.attendanceStatus,
            markedBy: user.id,
            notes: item.notes,
          },
          client
        )
      );
    }

    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'exam.attendance_bulk_marked',
        entityType: 'exam_session',
        entityId: sessionId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { count: saved.length },
      },
      client
    );
    return saved;
  });

// ===========================================================================
// Incidents
// ===========================================================================
const listIncidents = (user, query) => {
  const scopeInvigilatorUserId = isAdminOrCoordinator(user) ? null : user.id;
  return examModel.listIncidents(query, { scopeInvigilatorUserId });
};

const getIncidentById = async (user, id) => {
  const incident = await examModel.findIncidentById(id);
  if (!incident) throw new AppError(404, 'Incident not found', { code: 'INCIDENT_NOT_FOUND' });
  if (!isAdminOrCoordinator(user)) {
    const assigned = await examModel.isInvigilatorAssignedToSession(incident.examSessionId, user.id);
    if (!assigned) {
      throw new AppError(403, 'You do not have permission to access this incident', { code: 'FORBIDDEN' });
    }
  }
  return incident;
};

const createIncident = (user, payload, context = {}) =>
  withTransaction(async (client) => {
    const session = await examModel.findSessionById(payload.examSessionId, client);
    if (!session) throw new AppError(404, 'Exam session not found', { code: 'SESSION_NOT_FOUND' });

    if (!isAdminOrCoordinator(user)) {
      const assigned = await examModel.isInvigilatorAssignedToSession(
        payload.examSessionId,
        user.id,
        payload.roomId || null,
        client
      );
      if (!assigned) {
        throw new AppError(
          403,
          'You may only report incidents for exam sessions and rooms assigned to you',
          { code: 'FORBIDDEN' }
        );
      }
    }

    if (payload.enrollmentId) {
      const enrollment = await examModel.findEnrollmentForSessionCheck(payload.enrollmentId, client);
      if (!enrollment || enrollment.course_offering_id !== session.courseOfferingId) {
        throw new AppError(400, 'Enrollment does not belong to this exam session course offering', {
          code: 'ENROLLMENT_MISMATCH',
        });
      }
    }

    const incident = await examModel.createIncident(
      {
        examSessionId: payload.examSessionId,
        courseOfferingId: session.courseOfferingId,
        enrollmentId: payload.enrollmentId,
        roomId: payload.roomId,
        category: payload.category,
        description: payload.description,
        reportedBy: user.id,
      },
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'exam.incident_reported',
        entityType: 'incident',
        entityId: incident.id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { examSessionId: payload.examSessionId, category: payload.category },
      },
      client
    );
    return incident;
  });

const updateIncidentStatus = (user, id, { status, resolutionNotes }, context = {}) =>
  withTransaction(async (client) => {
    const existing = await examModel.findIncidentById(id, client);
    if (!existing) throw new AppError(404, 'Incident not found', { code: 'INCIDENT_NOT_FOUND' });

    if (existing.status === status) {
      throw new AppError(400, `Incident is already in "${status}" status`, {
        code: 'INVALID_STATUS_TRANSITION',
      });
    }
    const allowedNext = INCIDENT_TRANSITIONS[existing.status] || [];
    if (!allowedNext.includes(status)) {
      throw new AppError(
        409,
        `Invalid incident status transition from "${existing.status}" to "${status}"`,
        { code: 'INVALID_STATUS_TRANSITION' }
      );
    }

    const updated = await examModel.updateIncidentStatus(
      id,
      { status, resolvedBy: user.id, resolutionNotes },
      client
    );
    await auditLogModel.createAuditLog(
      {
        actorUserId: user.id,
        action: 'exam.incident_status_updated',
        entityType: 'incident',
        entityId: id,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { previousStatus: existing.status, newStatus: status },
      },
      client
    );
    return updated;
  });

module.exports = {
  SESSION_TRANSITIONS,
  INCIDENT_TRANSITIONS,
  // Rooms & seats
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
  // Sessions & history
  listSessions,
  getSessionById,
  createSession,
  updateSession,
  cancelSession,
  listSessionHistory,
  // Session rooms
  listSessionRooms,
  assignSessionRoom,
  removeSessionRoom,
  // Seat allocations
  listSeatAllocations,
  createSeatAllocation,
  bulkCreateSeatAllocations,
  updateSeatAllocation,
  deleteSeatAllocation,
  // Invigilator assignments
  listSessionInvigilators,
  listAvailableInvigilators,
  listMyInvigilatorAssignments,
  assignInvigilator,
  updateInvigilatorAssignment,
  // Attendance
  listSessionAttendance,
  recordAttendance,
  bulkRecordAttendance,
  // Incidents
  listIncidents,
  getIncidentById,
  createIncident,
  updateIncidentStatus,
};
