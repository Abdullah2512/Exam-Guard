import { fetchRecord, fetchRecords } from './academicService.js'

function createLookup(resource, toOption, defaultParams = {}) {
  return {
    fetchPage: (params) => fetchRecords(resource, { ...defaultParams, ...params }),
    fetchOne: (id) => fetchRecord(resource, id),
    toOption,
  }
}

/** Active is the normal case, so only other statuses are worth pointing out. */
const describe = (...parts) => parts.filter((part) => part && part !== 'active').join(', ')

const fullName = ({ givenName, familyName }) => `${givenName} ${familyName}`

export const departmentLookup = createLookup('departments', (record) => ({
  id: record.id,
  label: record.name,
  detail: describe(record.departmentCode, record.status),
}))

export const programLookup = createLookup('programs', (record) => ({
  id: record.id,
  label: record.name,
  detail: describe(record.programCode, record.departmentName, record.status),
}))

export const courseLookup = createLookup('courses', (record) => ({
  id: record.id,
  label: `${record.courseCode} ${record.title}`,
  detail: describe(record.departmentName, record.status),
}))

export const termLookup = createLookup(
  'academic-terms',
  (record) => ({
    id: record.id,
    label: record.name,
    detail: describe(record.termCode, record.status),
  }),
  { sortOrder: 'desc' },
)

export const sectionLookup = createLookup('sections', (record) => ({
  id: record.id,
  label: `${record.sectionCode} ${record.name}`,
  detail: describe(record.programCode, record.termName),
}))

export const offeringLookup = createLookup(
  'course-offerings',
  (record) => ({
    id: record.id,
    label: `${record.courseCode} ${record.courseTitle}`,
    detail: describe(`Section ${record.sectionCode}`, record.termName, record.status),
  }),
  { sortOrder: 'desc' },
)

export const studentLookup = createLookup('student-profiles', (record) => ({
  id: record.userId,
  label: fullName(record),
  detail: describe(record.studentNumber, record.programCode, record.accountStatus),
}))

export const instructorLookup = createLookup('instructor-profiles', (record) => ({
  id: record.userId,
  label: fullName(record),
  detail: describe(record.employeeNumber, record.departmentName, record.accountStatus),
}))
