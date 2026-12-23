const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  calculateGrade,
  round2,
  validateUpsertMarkBody,
  validateBulkMarksBody,
  validateResultModerationBody,
  validateCreateGraceRequestBody,
  validateGraceDecisionBody,
  validateCreateRecheckingBody,
  validateCompleteRecheckingBody,
} = require('../utils/gradingValidators');

const UUID = '550e8400-e29b-41d4-a716-446655440000';

describe('ExamGuard Grading & Results Validators', () => {
  it('calculates grades and rounding according to policy', () => {
    assert.equal(round2(12.345), 12.35);
    assert.deepEqual(calculateGrade(92, 100), { percentage: 92, grade: 'A+', passed: true });
    assert.deepEqual(calculateGrade(75, 100), { percentage: 75, grade: 'B+', passed: true });
    assert.deepEqual(calculateGrade(10, 20), { percentage: 50, grade: 'D', passed: true });
    assert.deepEqual(calculateGrade(9.9, 20), { percentage: 49.5, grade: 'F', passed: false });
  });

  it('validates marks entry and bulk marks payloads', () => {
    assert.equal(
      validateUpsertMarkBody({ enrollmentId: UUID, paperQuestionId: UUID, marksAwarded: 7.5 }).errors.length,
      0
    );
    assert.ok(
      validateUpsertMarkBody({ enrollmentId: UUID, paperQuestionId: UUID, marksAwarded: -1 }).errors.length > 0
    );
    assert.ok(
      validateUpsertMarkBody({ enrollmentId: UUID, paperQuestionId: UUID, marksAwarded: 5.123 }).errors.length > 0
    );
    assert.ok(validateBulkMarksBody({ marks: [] }).errors.length > 0);
  });

  it('accepts marks with up to two decimal places and refuses more', () => {
    const markErrors = (marksAwarded) =>
      validateUpsertMarkBody({ enrollmentId: UUID, paperQuestionId: UUID, marksAwarded }).errors.length;
    for (const marks of [0, 1.1, 2.2, 4.4, 1.15, 999999.99, '2.2']) {
      assert.equal(markErrors(marks), 0, `${marks} should be accepted`);
    }
    for (const marks of [1.111, 0.001, 2.555]) {
      assert.ok(markErrors(marks) > 0, `${marks} should be refused`);
    }

    const adjustmentErrors = (marksAdjustment) =>
      validateResultModerationBody({
        decision: 'approved',
        adjustmentType: 'correction',
        marksAdjustment,
        comments: 'Recounted',
      }).errors.length;
    assert.equal(adjustmentErrors(-1.1), 0);
    assert.ok(adjustmentErrors(-1.111) > 0);
  });

  it('validates moderation reviews, grace marks, and rechecking payloads', () => {
    assert.equal(validateResultModerationBody({ decision: 'approved' }).errors.length, 0);
    assert.ok(
      validateResultModerationBody({
        decision: 'approved',
        adjustmentType: 'correction',
        marksAdjustment: 0,
        comments: 'No delta',
      }).errors.length > 0
    );
    assert.equal(
      validateResultModerationBody({
        decision: 'approved',
        adjustmentType: 'correction',
        marksAdjustment: 2,
        comments: 'Rounding correction',
      }).errors.length,
      0
    );
    assert.ok(
      validateCreateGraceRequestBody({ resultId: UUID, requestedAdjustment: 0, reason: 'Zero' }).errors.length > 0
    );
    assert.ok(validateGraceDecisionBody({ decision: 'rejected' }).errors.length > 0);
    assert.equal(
      validateCreateRecheckingBody({ resultId: UUID, reason: 'Please recount Q2' }).errors.length,
      0
    );
    assert.equal(
      validateCompleteRecheckingBody({
        resolution: 'Adjusted Q2 after review',
        markUpdates: [{ paperQuestionId: UUID, marksAwarded: 8, reason: 'Missed step' }],
      }).errors.length,
      0
    );
  });
});
