import { foldLastColumn } from '../../components/ui/foldLastColumn.jsx'
import RecordName from '../../components/records/RecordName.jsx'
import RecordStatus from '../../components/ui/RecordStatus.jsx'
import { formatCalendarDate, formatDateTime, toDateInputValue } from '../../lib/format.js'
import {
  courseLookup,
  departmentLookup,
  offeringLookup,
  programLookup,
  sectionLookup,
  studentLookup,
  termLookup,
} from './lookups.js'

export const ACADEMICS_PATH = '/academics'

export const getRecordPath = (resource, id) => `${ACADEMICS_PATH}/${resource}/${id}`

const toOptions = (values) =>
  values.map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }))

// Allowed values from backend/utils/academicValidators.js.
const ACTIVE_STATUSES = toOptions(['active', 'inactive'])
const TERM_STATUSES = toOptions(['planned', 'active', 'completed', 'cancelled'])
const OFFERING_STATUSES = toOptions(['planned', 'open', 'completed', 'cancelled'])
const ENROLLMENT_STATUSES = toOptions(['enrolled', 'withdrawn', 'completed'])

// ---- Fields ----
const statusField = (options) => ({
  name: 'status',
  label: 'Status',
  type: 'select',
  required: true,
  options,
})
const codeField = (name, label) => ({
  name,
  label,
  required: true,
  maxLength: 32,
  hint: 'Saved in capital letters.',
})
const nameField = { name: 'name', label: 'Name', required: true, maxLength: 150 }
const departmentField = {
  name: 'departmentId',
  label: 'Department',
  type: 'record',
  required: true,
  lookup: departmentLookup,
  emptyText: 'No matching departments. Create the department first.',
}
const programField = {
  name: 'programId',
  label: 'Program',
  type: 'record',
  required: true,
  lookup: programLookup,
  emptyText: 'No matching programs. Create the program first.',
}
const termField = {
  name: 'academicTermId',
  label: 'Term',
  type: 'record',
  required: true,
  lookup: termLookup,
  emptyText: 'No matching terms. Create the term first.',
}

function validateCredits(value) {
  if (!/^\d+(\.\d)?$/.test(value.trim())) return 'Enter a number with at most one decimal place.'
  const credits = Number(value)
  return credits > 0 && credits <= 999.9 ? undefined : 'Enter credits between 0.1 and 999.9.'
}

// ---- Filters ----
const statusFilter = (options) => ({
  name: 'status',
  label: 'Status',
  emptyLabel: 'All statuses',
  options,
})
const departmentFilter = {
  name: 'departmentId',
  label: 'Department',
  emptyLabel: 'All departments',
  lookup: departmentLookup,
}
const programFilter = {
  name: 'programId',
  label: 'Program',
  emptyLabel: 'All programs',
  lookup: programLookup,
}
const termFilter = {
  name: 'academicTermId',
  label: 'Term',
  emptyLabel: 'All terms',
  lookup: termLookup,
}

// ---- Columns ----
const statusColumn = {
  key: 'status',
  header: 'Status',
  render: (record) => <RecordStatus status={record.status} />,
}
const WIDE = 'hidden @2xl:table-cell'
const textColumn = (key, header, className = WIDE) => ({
  key,
  header,
  className,
  render: (record) => record[key],
})
const mainColumn = (header, resource, getName, getDetail) => ({
  key: 'main',
  header,
  className: 'w-full',
  render: (record) => (
    <RecordName to={resource && getRecordPath(resource, record.id)} detail={getDetail(record)}>
      {getName(record)}
    </RecordName>
  ),
})
const between = ([main, last], ...columns) => [main, ...columns, last]

const datesColumn = {
  key: 'dates',
  header: 'Dates',
  className: 'hidden whitespace-nowrap @2xl:table-cell',
  render: (term) => `${formatCalendarDate(term.startsOn)} to ${formatCalendarDate(term.endsOn)}`,
}

const timestamps = (record) => [
  ['Created', formatDateTime(record.createdAt)],
  ['Last updated', formatDateTime(record.updatedAt)],
]

const personName = ({ givenName, familyName }) => `${givenName} ${familyName}`

const deactivate = (noun, consequence) => ({
  label: 'Deactivate',
  isAvailable: (record) => record.status === 'active',
  body: `${consequence} You can make the ${noun} active again by editing it.`,
  done: 'deactivated',
})

/**
 * The academic records an administrator can manage, keyed by API resource name.
 *
 * editFields: only when the API allows fewer changes than on creation.
 * duplicateText: says which values clashed, as the API's 409 does not.
 * fromForm: converts form values the API does not take as text.
 * end: what the API's DELETE does to this kind of record.
 */
export const entities = [
  {
    resource: 'departments',
    label: 'Departments',
    noun: 'department',
    searchLabel: 'Search by code or name',
    filters: [statusFilter(ACTIVE_STATUSES)],
    columns: foldLastColumn(
      mainColumn('Department', 'departments', (r) => r.name, (r) => r.departmentCode),
      statusColumn,
    ),
    duplicateText: 'Another department already uses this code or name.',
    fields: [codeField('departmentCode', 'Department code'), nameField, statusField(ACTIVE_STATUSES)],
    defaults: { status: 'active' },
    getTitle: (r) => r.name,
    getSubtitle: (r) => r.departmentCode,
    getDetails: (r) => [['Code', r.departmentCode], ['Name', r.name], ...timestamps(r)],
    end: deactivate('department', 'Its programs and courses keep their own status.'),
  },
  {
    resource: 'programs',
    label: 'Programs',
    noun: 'program',
    searchLabel: 'Search by code or name',
    filters: [departmentFilter, statusFilter(ACTIVE_STATUSES)],
    columns: between(
      foldLastColumn(
        mainColumn('Program', 'programs', (r) => r.name, (r) => r.programCode),
        statusColumn,
      ),
      textColumn('departmentName', 'Department'),
    ),
    duplicateText: 'This department already has a program with this code.',
    fields: [
      departmentField,
      codeField('programCode', 'Program code'),
      nameField,
      statusField(ACTIVE_STATUSES),
    ],
    defaults: { status: 'active' },
    getTitle: (r) => r.name,
    getSubtitle: (r) => r.programCode,
    getDetails: (r) => [
      ['Code', r.programCode],
      ['Department', `${r.departmentName} (${r.departmentCode})`],
      ...timestamps(r),
    ],
    end: deactivate('program', 'Its sections, offerings and students are not changed.'),
  },
  {
    resource: 'courses',
    label: 'Courses',
    noun: 'course',
    searchLabel: 'Search by code or title',
    filters: [departmentFilter, programFilter, statusFilter(ACTIVE_STATUSES)],
    columns: between(
      foldLastColumn(
        mainColumn('Course', 'courses', (r) => r.title, (r) => r.courseCode),
        statusColumn,
      ),
      textColumn('departmentName', 'Department'),
      textColumn('credits', 'Credits', `${WIDE} tabular-nums`),
    ),
    duplicateText: 'This department already has a course with this code.',
    fields: [
      departmentField,
      codeField('courseCode', 'Course code'),
      { name: 'title', label: 'Title', required: true, maxLength: 200 },
      {
        name: 'credits',
        label: 'Credits',
        required: true,
        validate: validateCredits,
        inputProps: { inputMode: 'decimal' },
      },
      { name: 'description', label: 'Description', type: 'textarea', maxLength: 2000 },
      statusField(ACTIVE_STATUSES),
    ],
    defaults: { status: 'active' },
    toForm: (r) => ({ ...r, credits: String(r.credits), description: r.description ?? '' }),
    fromForm: (values) =>
      'credits' in values ? { ...values, credits: Number(values.credits) } : values,
    getTitle: (r) => r.title,
    getSubtitle: (r) => r.courseCode,
    getDetails: (r) => [
      ['Code', r.courseCode],
      ['Credits', r.credits],
      ['Department', `${r.departmentName} (${r.departmentCode})`],
      ['Description', r.description ?? 'Not set'],
      ...timestamps(r),
    ],
    end: deactivate('course', 'Its program links and offerings are not changed.'),
  },
  {
    resource: 'academic-terms',
    label: 'Terms',
    noun: 'term',
    searchLabel: 'Search by code or name',
    baseParams: { sortOrder: 'desc' },
    filters: [statusFilter(TERM_STATUSES)],
    columns: between(
      foldLastColumn(
        mainColumn('Term', 'academic-terms', (r) => r.name, (r) => r.termCode),
        statusColumn,
      ),
      datesColumn,
    ),
    duplicateText: 'Another term already uses this code.',
    fields: [
      codeField('termCode', 'Term code'),
      nameField,
      { name: 'startsOn', label: 'Start date', type: 'date', required: true },
      {
        name: 'endsOn',
        label: 'End date',
        type: 'date',
        required: true,
        validate: (value, { startsOn }) =>
          startsOn && value < startsOn ? 'Choose a date on or after the start date.' : undefined,
      },
      statusField(TERM_STATUSES),
    ],
    defaults: { status: 'planned' },
    toForm: (r) => ({
      ...r,
      startsOn: toDateInputValue(r.startsOn),
      endsOn: toDateInputValue(r.endsOn),
    }),
    getTitle: (r) => r.name,
    getSubtitle: (r) => r.termCode,
    getDetails: (r) => [
      ['Code', r.termCode],
      ['Name', r.name],
      ['Starts', formatCalendarDate(r.startsOn)],
      ['Ends', formatCalendarDate(r.endsOn)],
      ...timestamps(r),
    ],
    end: {
      label: 'Cancel term',
      isAvailable: (r) => r.status !== 'cancelled',
      body: 'Its sections and offerings are not changed. You can set another status by editing the term.',
      done: 'cancelled',
    },
  },
  {
    resource: 'sections',
    label: 'Sections',
    noun: 'section',
    searchLabel: 'Search by code or name',
    filters: [programFilter, termFilter],
    columns: between(
      foldLastColumn(
        mainColumn('Section', 'sections', (r) => r.name, (r) => r.sectionCode),
        textColumn('termName', 'Term', ''),
      ),
      textColumn('programName', 'Program'),
    ),
    duplicateText: 'This program already has a section with this code in this term.',
    fields: [programField, termField, codeField('sectionCode', 'Section code'), nameField],
    getTitle: (r) => r.name,
    getSubtitle: (r) => r.sectionCode,
    getDetails: (r) => [
      ['Code', r.sectionCode],
      ['Program', `${r.programName} (${r.programCode})`],
      ['Term', `${r.termName} (${r.termCode})`],
      ...timestamps(r),
    ],
    end: {
      label: 'Delete section',
      isAvailable: () => true,
      isRemoval: true,
      body: 'The section is permanently removed. This cannot be undone, and it is refused if the section has course offerings.',
      done: 'deleted',
    },
  },
  {
    resource: 'course-offerings',
    label: 'Offerings',
    noun: 'offering',
    searchLabel: 'Search by course or section code',
    baseParams: { sortOrder: 'desc' },
    filters: [programFilter, termFilter, statusFilter(OFFERING_STATUSES)],
    columns: between(
      foldLastColumn(
        mainColumn(
          'Course',
          'course-offerings',
          (r) => r.courseTitle,
          (r) => `${r.courseCode}, section ${r.sectionCode}`,
        ),
        statusColumn,
      ),
      textColumn('programName', 'Program'),
      textColumn('termName', 'Term', 'hidden @lg:table-cell'),
    ),
    duplicateText: 'This course is already offered to this section in this term.',
    fields: [
      { ...programField, resets: ['courseId', 'sectionId'] },
      {
        name: 'courseId',
        label: 'Course',
        type: 'record',
        required: true,
        lookup: courseLookup,
        params: ({ programId }) => ({ programId }),
        waitFor: ({ programId }) => (programId ? undefined : 'Choose a program first.'),
        emptyText: 'No matching courses. Link the course to this program first.',
      },
      { ...termField, resets: ['sectionId'] },
      {
        name: 'sectionId',
        label: 'Section',
        type: 'record',
        required: true,
        lookup: sectionLookup,
        params: ({ programId, academicTermId }) => ({ programId, academicTermId }),
        waitFor: ({ programId, academicTermId }) =>
          programId && academicTermId ? undefined : 'Choose a program and term first.',
        emptyText: 'No matching sections. Create one for this program and term first.',
      },
      statusField(OFFERING_STATUSES),
    ],
    editFields: [statusField(OFFERING_STATUSES)],
    defaults: { status: 'planned' },
    getTitle: (r) => r.courseTitle,
    getSubtitle: (r) => `${r.courseCode}, section ${r.sectionCode}`,
    getDetails: (r) => [
      ['Course', `${r.courseCode} ${r.courseTitle}`],
      ['Credits', r.credits],
      ['Program', `${r.programName} (${r.programCode})`],
      ['Term', `${r.termName} (${r.termCode})`],
      ['Section', `${r.sectionName} (${r.sectionCode})`],
      ...timestamps(r),
    ],
    end: {
      label: 'Cancel offering',
      isAvailable: (r) => r.status !== 'cancelled',
      body: 'No more students can be enrolled. Existing enrollments keep their status.',
      done: 'cancelled',
    },
  },
  {
    resource: 'enrollments',
    label: 'Enrollments',
    noun: 'enrollment',
    searchLabel: 'Search by student number, email or course',
    baseParams: { sortOrder: 'desc' },
    filters: [termFilter, statusFilter(ENROLLMENT_STATUSES)],
    columns: between(
      foldLastColumn(
        mainColumn('Student', 'enrollments', personName, (r) => r.studentNumber),
        statusColumn,
      ),
      {
        key: 'course',
        header: 'Course',
        className: 'hidden @lg:table-cell',
        render: (r) => (
          <RecordName detail={`${r.courseCode}, section ${r.sectionCode}`}>{r.courseTitle}</RecordName>
        ),
      },
      textColumn('termName', 'Term'),
    ),
    duplicateText:
      'This student already has an enrollment in this offering. If it was withdrawn, edit it instead.',
    fields: [
      {
        name: 'courseOfferingId',
        label: 'Course offering',
        type: 'record',
        required: true,
        lookup: offeringLookup,
        emptyText: 'No matching offerings. Create the offering first.',
      },
      {
        name: 'studentUserId',
        label: 'Student',
        type: 'record',
        required: true,
        lookup: studentLookup,
        hint: 'Only students with a student profile are listed.',
        emptyText: 'No matching students. Add a student profile in User Management first.',
      },
      statusField(ENROLLMENT_STATUSES),
    ],
    editFields: [statusField(ENROLLMENT_STATUSES)],
    defaults: { status: 'enrolled' },
    getTitle: personName,
    getSubtitle: (r) => `${r.courseCode} ${r.courseTitle}`,
    getDetails: (r) => [
      ['Student number', r.studentNumber],
      ['Email', r.email],
      ['Course', `${r.courseCode} ${r.courseTitle}`],
      ['Section', r.sectionCode],
      ['Program', r.programCode],
      ['Term', `${r.termName} (${r.termCode})`],
      ['Enrolled', formatDateTime(r.enrolledAt)],
      ['Last updated', formatDateTime(r.updatedAt)],
    ],
    end: {
      label: 'Withdraw student',
      isAvailable: (r) => r.status === 'enrolled',
      body: 'The enrollment is kept and marked as withdrawn. You can enroll the student again by editing it.',
      done: 'withdrawn',
    },
  },
]

export const findEntity = (resource) => entities.find((entity) => entity.resource === resource)

/** Reading lists for instructors and students, who see only their own records. */
export const myOfferings = {
  baseParams: { sortOrder: 'desc' },
  filters: [termFilter, statusFilter(OFFERING_STATUSES)],
  columns: findEntity('course-offerings').columns,
}

export const myEnrollments = {
  baseParams: { sortOrder: 'desc' },
  filters: [statusFilter(ENROLLMENT_STATUSES)],
  columns: between(
    foldLastColumn(
      mainColumn('Course', null, (r) => r.courseTitle, (r) => `${r.courseCode}, section ${r.sectionCode}`),
      statusColumn,
    ),
    textColumn('termName', 'Term', 'hidden @lg:table-cell'),
  ),
}

/** Students of one offering; only managers get a link to the enrollment. */
export const getRosterColumns = (canManage) =>
  foldLastColumn(
    mainColumn('Student', canManage && 'enrollments', personName, (r) => r.studentNumber),
    statusColumn,
  )

export const rosterFilters = [statusFilter(ENROLLMENT_STATUSES)]
