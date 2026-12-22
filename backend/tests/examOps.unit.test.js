const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  validateCreateRoomBody,
  validateBulkCreateSeatsBody,
  validateCreateSessionBody,
  validateUpdateSessionBody,
  validateCreateSeatAllocationBody,
  validateCreateInvigilatorAssignmentBody,
  validateUpsertAttendanceBody,
  validateCreateIncidentBody,
  validateUpdateIncidentBody,
} = require('../utils/examOpsValidators');
const { SESSION_TRANSITIONS, INCIDENT_TRANSITIONS } = require('../services/examOpsService');

const UUID = '550e8400-e29b-41d4-a716-446655440000';

describe('ExamGuard Exam Ops Validators & Transitions', () => {
  it('validates rooms and bulk seats', () => {
    const r = validateCreateRoomBody({ roomCode: 'h-101', building: 'Block A', name: 'Hall 101', capacity: 30 });
    assert.equal(r.errors.length, 0);
    assert.equal(r.value.roomCode, 'H-101');
    assert.ok(validateCreateRoomBody({ roomCode: 'H1', name: 'Hall', capacity: 0 }).errors.length > 0);
    assert.equal(
      validateBulkCreateSeatsBody({ seats: [{ seatCode: 'a1', rowLabel: 'a', seatNumber: 1 }] }).errors.length,
      0
    );
    assert.ok(validateBulkCreateSeatsBody({ seats: [] }).errors.length > 0);
  });

  it('validates ISO-8601 session timestamps with timezone and ordering', () => {
    const badTz = validateCreateSessionBody({
      courseOfferingId: UUID,
      paperVersionId: UUID,
      title: 'Midterm',
      startsAt: '2026-12-25T09:00:00',
      endsAt: '2026-12-25T11:00:00Z',
    });
    assert.ok(badTz.errors.length > 0);

    const badOrder = validateCreateSessionBody({
      courseOfferingId: UUID,
      paperVersionId: UUID,
      title: 'Midterm',
      startsAt: '2026-12-25T11:00:00Z',
      endsAt: '2026-12-25T09:00:00Z',
    });
    assert.ok(badOrder.errors.length > 0);

    const ok = validateCreateSessionBody({
      courseOfferingId: UUID,
      paperVersionId: UUID,
      title: 'Midterm',
      startsAt: '2026-12-25T09:00:00Z',
      endsAt: '2026-12-25T11:00:00Z',
    });
    assert.equal(ok.errors.length, 0);
    assert.ok(validateUpdateSessionBody({}).errors.length > 0);
  });

  it('validates allocations, assignments, attendance, and incidents', () => {
    assert.equal(
      validateCreateSeatAllocationBody({ enrollmentId: UUID, roomId: UUID, seatId: UUID }).errors.length,
      0
    );
    assert.equal(
      validateCreateInvigilatorAssignmentBody({ roomId: UUID, invigilatorUserId: UUID }).value.assignmentStatus,
      'assigned'
    );
    assert.equal(
      validateUpsertAttendanceBody({ enrollmentId: UUID, attendanceStatus: 'present' }).errors.length,
      0
    );
    assert.equal(
      validateCreateIncidentBody({
        examSessionId: UUID,
        category: 'unfair_means',
        description: 'Unauthorized notes found',
      }).errors.length,
      0
    );
    assert.ok(validateUpdateIncidentBody({ status: 'resolved' }).errors.length > 0);
    assert.equal(
      validateUpdateIncidentBody({ status: 'resolved', resolutionNotes: 'Reviewed and logged' }).errors.length,
      0
    );
  });

  it('enforces strict session and incident transition maps', () => {
    assert.deepEqual(SESSION_TRANSITIONS.completed, []);
    assert.deepEqual(SESSION_TRANSITIONS.cancelled, []);
    assert.ok(SESSION_TRANSITIONS.scheduled.includes('in_progress'));
    assert.deepEqual(INCIDENT_TRANSITIONS.resolved, []);
    assert.deepEqual(INCIDENT_TRANSITIONS.dismissed, []);
  });
});
