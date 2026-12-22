const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  validateCreateNotificationBody,
  validateBulkNotificationBody,
  validateListAuditLogsQuery,
  validateAwardListReportQuery,
  validateExamScheduleReportQuery,
} = require('../utils/systemValidators');
const { escapeCsvCell, toCsv } = require('../services/systemService');

const UUID = '550e8400-e29b-41d4-a716-446655440000';

describe('ExamGuard System Management Validators & CSV Export', () => {
  it('validates notification payloads including paired reference fields', () => {
    const ok = validateCreateNotificationBody({
      recipientUserId: UUID,
      notificationType: 'result_publication',
      title: 'Results Published',
      message: 'Your midterm result is now available.',
      referenceType: 'result',
      referenceId: UUID,
      deduplicationKey: 'result-pub-1',
    });
    assert.equal(ok.errors.length, 0);

    const halfRef = validateCreateNotificationBody({
      recipientUserId: UUID,
      notificationType: 'seating',
      title: 'Seat',
      message: 'Assigned',
      referenceType: 'exam_session',
    });
    assert.ok(halfRef.errors.length > 0);

    const bulk = validateBulkNotificationBody({
      recipientUserIds: [UUID, UUID],
      notificationType: 'exam_schedule',
      title: 'Schedule',
      message: 'Updated',
    });
    assert.equal(bulk.errors.length, 0);
    assert.equal(bulk.value.recipientUserIds.length, 1);
  });

  it('validates audit log and report query parameters', () => {
    assert.ok(
      validateListAuditLogsQuery({
        from: '2026-12-22T12:00:00Z',
        to: '2026-12-22T10:00:00Z',
      }).errors.length > 0
    );
    assert.ok(validateAwardListReportQuery({}).errors.length > 0);
    assert.equal(
      validateAwardListReportQuery({ examSessionId: UUID, format: 'csv' }).value.format,
      'csv'
    );
    assert.ok(validateExamScheduleReportQuery({ format: 'pdf' }).errors.length > 0);
  });

  it('protects CSV output against formula injection and quotes commas', () => {
    assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
    assert.equal(escapeCsvCell('+cmd'), "'+cmd");
    assert.equal(escapeCsvCell('Alice, Jr.'), '"Alice, Jr."');
    const csv = toCsv(
      [{ name: 'Alice, Jr.', score: 95, note: '=1+1' }],
      [
        { key: 'name', label: 'Name' },
        { key: 'score', label: 'Score' },
        { key: 'note', label: 'Note' },
      ]
    );
    assert.equal(csv, 'Name,Score,Note\r\n"Alice, Jr.",95,\'=1+1');
  });
});
