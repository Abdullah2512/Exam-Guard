const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  validateCreateDepartmentBody,
  validateUpdateDepartmentBody,
  validateCreateProgramBody,
  validateCreateTermBody,
  validateCreateCourseBody,
  validateCreateSectionBody,
  validateCreateStudentProfileBody,
  validateCreateInstructorProfileBody,
  validateCreateCourseOfferingBody,
  validateCreateEnrollmentBody,
  validateListEnrollmentsQuery,
} = require('../utils/academicValidators');

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440000';

describe('ExamGuard Academic Validators', () => {
  it('validates and normalizes department payloads', () => {
    const ok = validateCreateDepartmentBody({ departmentCode: ' cs ', name: ' Computer Science ' });
    assert.equal(ok.errors.length, 0);
    assert.equal(ok.value.departmentCode, 'CS');
    assert.equal(ok.value.name, 'Computer Science');
    assert.equal(ok.value.status, 'active');

    assert.ok(validateUpdateDepartmentBody({}).errors.length > 0);
    assert.ok(validateCreateDepartmentBody({ departmentCode: 'CS', name: 'CS', status: 'archived' }).errors.length > 0);
  });

  it('validates program payloads', () => {
    assert.equal(
      validateCreateProgramBody({ departmentId: VALID_UUID, programCode: 'bs-cs', name: 'BS Computer Science' }).value.programCode,
      'BS-CS'
    );
    assert.ok(
      validateCreateProgramBody({ departmentId: 'bad', programCode: 'BSCS', name: 'BS' }).errors.length > 0
    );
  });

  it('validates academic term date ranges', () => {
    const badRange = validateCreateTermBody({
      termCode: 'FALL-2026',
      name: 'Fall 2026',
      startsOn: '2026-12-01',
      endsOn: '2026-09-01',
    });
    assert.ok(badRange.errors.length > 0);

    const ok = validateCreateTermBody({
      termCode: 'fall-2026',
      name: 'Fall 2026',
      startsOn: '2026-09-01',
      endsOn: '2026-12-20',
    });
    assert.equal(ok.errors.length, 0);
    assert.equal(ok.value.termCode, 'FALL-2026');
    assert.equal(ok.value.status, 'planned');
  });

  it('validates course credits matching numeric(4,1)', () => {
    assert.equal(
      validateCreateCourseBody({
        departmentId: VALID_UUID,
        courseCode: 'cs101',
        title: 'Intro to CS',
        credits: 3.5,
      }).errors.length,
      0
    );
    assert.ok(
      validateCreateCourseBody({
        departmentId: VALID_UUID,
        courseCode: 'cs101',
        title: 'Intro to CS',
        credits: 0,
      }).errors.length > 0
    );
    assert.ok(
      validateCreateCourseBody({
        departmentId: VALID_UUID,
        courseCode: 'cs101',
        title: 'Intro to CS',
        credits: 3.25,
      }).errors.length > 0
    );
  });

  it('validates sections, profiles, offerings, and enrollments', () => {
    assert.equal(
      validateCreateSectionBody({
        programId: VALID_UUID,
        academicTermId: VALID_UUID,
        sectionCode: 'a1',
        name: 'Section A1',
      }).value.sectionCode,
      'A1'
    );
    assert.equal(
      validateCreateStudentProfileBody({
        userId: VALID_UUID,
        studentNumber: 'STU-001',
        programId: VALID_UUID,
        admittedOn: '2026-09-01',
      }).errors.length,
      0
    );
    assert.equal(
      validateCreateInstructorProfileBody({
        userId: VALID_UUID,
        employeeNumber: 'EMP-001',
        departmentId: VALID_UUID,
      }).errors.length,
      0
    );
    assert.equal(
      validateCreateCourseOfferingBody({
        courseId: VALID_UUID,
        programId: VALID_UUID,
        academicTermId: VALID_UUID,
        sectionId: VALID_UUID,
        status: 'open',
      }).errors.length,
      0
    );
    assert.equal(
      validateCreateEnrollmentBody({
        courseOfferingId: VALID_UUID,
        studentUserId: VALID_UUID,
      }).value.status,
      'enrolled'
    );
    assert.ok(
      validateListEnrollmentsQuery({ status: 'dropped' }).errors.length > 0
    );
  });
});
