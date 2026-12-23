import { Plus } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import FormDialog from '../../components/form/FormDialog.jsx'
import RecordList from '../../components/records/RecordList.jsx'
import RecordName from '../../components/records/RecordName.jsx'
import Button from '../../components/ui/Button.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import {
  createRecord,
  endRecord,
  fetchCoursePrograms,
  fetchOfferingInstructors,
  fetchProgramCourses,
  fetchRecords,
} from './academicService.js'
import { findEntity, getRecordPath, getRosterColumns, rosterFilters } from './entities.jsx'
import LinkedRecords from './LinkedRecords.jsx'
import { courseLookup, instructorLookup } from './lookups.js'

const courseColumns = [
  {
    key: 'course',
    header: 'Course',
    className: 'w-full',
    render: (course) => (
      <RecordName to={getRecordPath('courses', course.id)} detail={course.courseCode}>
        {course.title}
      </RecordName>
    ),
  },
  {
    key: 'credits',
    header: 'Credits',
    className: 'hidden tabular-nums @md:table-cell',
    render: (course) => course.credits,
  },
]

function ProgramCourses({ record: program }) {
  const fetchRows = useCallback(() => fetchProgramCourses(program.id), [program.id])
  const resource = `programs/${program.id}/courses`

  return (
    <LinkedRecords
      title="Courses in this program"
      description="A course must be linked here before it can be offered to the program."
      fetchRows={fetchRows}
      columns={courseColumns}
      emptyText="No courses are linked to this program yet."
      add={{
        label: 'Link course',
        fields: [
          {
            name: 'courseId',
            label: 'Course',
            type: 'record',
            required: true,
            lookup: courseLookup,
            emptyText: 'No matching courses. Create the course first.',
          },
        ],
        submit: (values) => createRecord(resource, values),
        done: 'Course linked',
      }}
      remove={{
        label: 'Unlink',
        getName: (course) => course.courseCode,
        body: 'The course itself is kept. This is refused if the course is already offered to the program.',
        submit: (course) => endRecord(resource, course.id),
        done: 'Course unlinked',
      }}
    />
  )
}

const programColumns = [
  {
    key: 'program',
    header: 'Program',
    className: 'w-full',
    render: (program) => (
      <RecordName to={getRecordPath('programs', program.id)} detail={program.programCode}>
        {program.name}
      </RecordName>
    ),
  },
]

function CoursePrograms({ record: course }) {
  const fetchRows = useCallback(() => fetchCoursePrograms(course.id), [course.id])

  return (
    <LinkedRecords
      title="Programs with this course"
      description="Link or unlink a course from the program's page."
      fetchRows={fetchRows}
      columns={programColumns}
      emptyText="This course is not linked to any program yet."
    />
  )
}

const getInstructorColumns = (canManage) => [
  {
    key: 'instructor',
    header: 'Instructor',
    className: 'w-full',
    render: (instructor) => (
      <RecordName to={canManage && `/users/${instructor.id}`} detail={instructor.employeeNumber}>
        {instructor.givenName} {instructor.familyName}
      </RecordName>
    ),
  },
]

function OfferingInstructors({ offering, canManage }) {
  const fetchRows = useCallback(() => fetchOfferingInstructors(offering.id), [offering.id])
  const resource = `course-offerings/${offering.id}/instructors`

  return (
    <LinkedRecords
      title="Instructors"
      fetchRows={fetchRows}
      columns={getInstructorColumns(canManage)}
      emptyText="No instructors are assigned yet."
      add={
        canManage && {
          label: 'Assign instructor',
          fields: [
            {
              name: 'instructorUserId',
              label: 'Instructor',
              type: 'record',
              required: true,
              lookup: instructorLookup,
              hint: 'Only instructors with an instructor profile are listed.',
              emptyText: 'No matching instructors. Add an instructor profile in User Management first.',
            },
          ],
          submit: (values) => createRecord(resource, values),
          done: 'Instructor assigned',
        }
      }
      remove={
        canManage && {
          label: 'Remove',
          getName: (instructor) => `${instructor.givenName} ${instructor.familyName}`,
          body: 'They lose access to this offering. Their account is not changed.',
          submit: (instructor) => endRecord(resource, instructor.id),
          done: 'Instructor removed',
        }
      }
    />
  )
}

function OfferingStudents({ offering, canManage }) {
  const [enrolling, setEnrolling] = useState(false)
  // Used as the list's key, so that enrolling someone loads it again.
  const [version, setVersion] = useState(0)
  const showToast = useToast()
  const { fields, defaults, duplicateText } = findEntity('enrollments')

  const fetchStudents = useCallback(
    (params) => fetchRecords('enrollments', { ...params, courseOfferingId: offering.id }),
    [offering.id],
  )
  const columns = useMemo(() => getRosterColumns(canManage), [canManage])

  return (
    <section aria-labelledby="students-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="students-heading" className="text-base font-semibold">
          Students
        </h3>
        {canManage && offering.status !== 'cancelled' && (
          <Button variant="secondary" onClick={() => setEnrolling(true)}>
            <Plus className="size-4" aria-hidden="true" />
            Enroll student
          </Button>
        )}
      </div>
      <RecordList
        key={version}
        caption="Students"
        fetchPage={fetchStudents}
        columns={columns}
        filters={rosterFilters}
        searchLabel="Search by student number or email"
        // The API hides students from a moderator who does not teach the offering.
        emptyText={
          canManage
            ? 'No students are enrolled yet.'
            : 'There are no students in this offering that you can view.'
        }
      />
      {enrolling && (
        <FormDialog
          title="Enroll student"
          description={`${offering.courseCode}, section ${offering.sectionCode}`}
          fields={fields.filter(({ name }) => name !== 'courseOfferingId')}
          initialValues={defaults}
          submitLabel="Enroll student"
          duplicateText={duplicateText}
          onSubmit={async (values) => {
            await createRecord('enrollments', { ...values, courseOfferingId: offering.id })
            setEnrolling(false)
            setVersion((current) => current + 1)
            showToast('Student enrolled')
          }}
          onClose={() => setEnrolling(false)}
        />
      )}
    </section>
  )
}

function OfferingPeople({ record, canManage }) {
  return (
    <>
      <OfferingInstructors offering={record} canManage={canManage} />
      <OfferingStudents offering={record} canManage={canManage} />
    </>
  )
}

const panels = {
  programs: ProgramCourses,
  courses: CoursePrograms,
  'course-offerings': OfferingPeople,
}

/** What belongs to a record, shown below its details. */
export default function RelatedPanels({ resource, record, canManage }) {
  const Panel = panels[resource]
  return Panel ? <Panel record={record} canManage={canManage} /> : null
}
