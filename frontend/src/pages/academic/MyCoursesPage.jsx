import RecordList from '../../components/records/RecordList.jsx'
import DetailList from '../../components/records/DetailList.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import {
  fetchMyEnrollments,
  fetchMyStudentProfile,
  fetchRecords,
} from '../../features/academic/academicService.js'
import { myEnrollments, myOfferings } from '../../features/academic/entities.jsx'
import { getKnownRoles, ROLES } from '../../features/auth/roles.js'
import { useAuth } from '../../features/auth/useAuth.js'
import { useApiData } from '../../hooks/useApiData.js'
import { formatCalendarDate } from '../../lib/format.js'

// The API returns only an instructor's own offerings, unless they also hold one
// of these roles. It then returns every offering and cannot narrow the list.
const SEES_ALL_OFFERINGS = [ROLES.EXAM_COORDINATOR, ROLES.MODERATOR]
const fetchOfferings = (params) => fetchRecords('course-offerings', params)

function TeachingCourses({ seesAll }) {
  const title = seesAll ? 'Course offerings' : 'Courses you teach'

  return (
    <section aria-labelledby="teaching-heading" className="space-y-5">
      <div>
        <h2 id="teaching-heading" className="text-2xl font-semibold tracking-tight">
          {title}
        </h2>
        {seesAll && (
          <p className="mt-1 leading-6 text-ink-muted">
            Your other roles let you see every offering, including ones you do not teach.
          </p>
        )}
      </div>
      <RecordList
        caption={title}
        fetchPage={fetchOfferings}
        searchLabel="Search by course or section code"
        emptyText={
          seesAll
            ? 'There are no course offerings yet.'
            : 'No courses are assigned to you yet. An administrator assigns instructors to courses.'
        }
        {...myOfferings}
      />
    </section>
  )
}

function StudentRecord() {
  const { data: profile, error, isLoading, reload } = useApiData(fetchMyStudentProfile)

  return (
    <Panel title="Student record">
      {isLoading || error ? (
        <LoadState label="Loading your student record" error={error} onRetry={reload} />
      ) : profile ? (
        <DetailList
          items={[
            ['Student number', profile.studentNumber],
            ['Program', `${profile.programName} (${profile.programCode})`],
            ['Admitted', formatCalendarDate(profile.admittedOn)],
          ]}
        />
      ) : (
        <p className="p-5 text-ink-muted">
          You have no student record yet, so you cannot be enrolled in courses. Contact your
          administrator.
        </p>
      )}
    </Panel>
  )
}

function EnrolledCourses() {
  return (
    <section aria-labelledby="enrolled-heading" className="space-y-5">
      <h2 id="enrolled-heading" className="text-2xl font-semibold tracking-tight">
        Courses you take
      </h2>
      <StudentRecord />
      <RecordList
        caption="Courses you take"
        fetchPage={fetchMyEnrollments}
        searchLabel="Search by course code or title"
        emptyText="You are not enrolled in any courses yet."
        urlPrefix="enrolled_"
        {...myEnrollments}
      />
    </section>
  )
}

export default function MyCoursesPage() {
  const { user } = useAuth()
  const roles = getKnownRoles(user)

  return (
    <div className="space-y-10">
      {roles.includes(ROLES.INSTRUCTOR) && (
        <TeachingCourses seesAll={roles.some((role) => SEES_ALL_OFFERINGS.includes(role))} />
      )}
      {roles.includes(ROLES.STUDENT) && <EnrolledCourses />}
    </div>
  )
}
