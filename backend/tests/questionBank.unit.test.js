const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  validateCreateTopicBody,
  validateCreateOutcomeBody,
  validateCreateQuestionBody,
  validateUpdateQuestionVersionBody,
  validateQuestionVersionStatusBody,
  validateCreatePaperBody,
  validateAddPaperQuestionBody,
  validateModerationReviewBody,
} = require('../utils/questionBankValidators');
const { QUESTION_TRANSITIONS } = require('../services/questionBankService');

const UUID = '550e8400-e29b-41d4-a716-446655440000';

describe('ExamGuard Question Bank & Paper Validators', () => {
  it('validates topics and course learning outcomes', () => {
    assert.equal(validateCreateTopicBody({ courseId: UUID, name: 'Graphs' }).errors.length, 0);
    assert.ok(validateCreateTopicBody({ courseId: 'bad', name: '' }).errors.length > 0);
    const out = validateCreateOutcomeBody({
      courseId: UUID,
      outcomeCode: 'clo-1',
      description: 'Analyze algorithm complexity',
    });
    assert.equal(out.errors.length, 0);
    assert.equal(out.value.outcomeCode, 'CLO-1');
  });

  it('validates questions, versions, options, and marks', () => {
    const q = validateCreateQuestionBody({
      courseId: UUID,
      questionType: 'mcq',
      difficulty: 'medium',
      prompt: 'What is the time complexity of binary search?',
      answerKey: 'O(log n)',
      defaultMarks: 2.5,
      options: [
        { optionLabel: 'A', optionText: 'O(n)', isCorrect: false },
        { optionLabel: 'B', optionText: 'O(log n)', isCorrect: true },
      ],
      topicIds: [UUID, UUID],
      outcomeIds: [UUID],
    });
    assert.equal(q.errors.length, 0);
    assert.equal(q.value.topicIds.length, 1);

    assert.ok(validateUpdateQuestionVersionBody({}).errors.length > 0);
    assert.ok(validateQuestionVersionStatusBody({ status: 'published' }).errors.length > 0);
  });

  it('validates papers, paper questions, and moderation reviews', () => {
    assert.equal(validateCreatePaperBody({ courseId: UUID, title: 'Midterm' }).value.createInitialVersion, true);
    assert.equal(
      validateAddPaperQuestionBody({ questionVersionId: UUID, displayOrder: 1, maxMarks: 10 }).errors.length,
      0
    );
    assert.ok(validateModerationReviewBody({ decision: 'revision_required' }).errors.length > 0);
    assert.equal(
      validateModerationReviewBody({ decision: 'revision_required', comments: 'Clarify Q1 wording' }).errors.length,
      0
    );
    assert.equal(validateModerationReviewBody({ decision: 'approved' }).errors.length, 0);
  });

  it('accepts marks with up to two decimal places and refuses more', () => {
    const marksErrors = (maxMarks) =>
      validateAddPaperQuestionBody({ questionVersionId: UUID, displayOrder: 1, maxMarks }).errors.length;
    for (const marks of [1.1, 2.2, 4.4, 1.15, 0.01, 10, 999999.99, '2.2']) {
      assert.equal(marksErrors(marks), 0, `${marks} should be accepted`);
    }
    for (const marks of [1.111, 0.001, 2.555, 0, -1, 1000000]) {
      assert.ok(marksErrors(marks) > 0, `${marks} should be refused`);
    }
  });

  it('defines strict question version transition rules', () => {
    assert.deepEqual(QUESTION_TRANSITIONS.draft.submitted, ['instructor', 'administrator']);
    assert.deepEqual(QUESTION_TRANSITIONS.submitted.approved, ['moderator', 'administrator']);
    assert.equal(QUESTION_TRANSITIONS.draft.approved, undefined);
    assert.deepEqual(QUESTION_TRANSITIONS.archived, {});
  });
});
