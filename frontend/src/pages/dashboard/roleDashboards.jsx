import {
  BookOpen,
  CalendarClock,
  CalendarDays,
  CircleHelp,
  ClipboardCheck,
  DoorOpen,
  FileClock,
  RotateCcw,
  ShieldCheck,
  TriangleAlert,
  UserCheck,
  Users,
} from 'lucide-react'
import { ROLES } from '../../features/auth/roles.js'
import CountList from './CountList.jsx'
import TablePanel from './TablePanel.jsx'
import {
  activityColumns,
  dutyColumns,
  sessionColumns,
  studentExamColumns,
} from './tableColumns.jsx'

const withId = (rows, getId) => rows.map((row, index) => ({ ...row, id: getId(row, index) }))

/**
 * One entry per role. `getStats` and `renderPanels` receive the response of
 * GET /dashboards/me for that role. Quick action paths must be in that role's
 * navigation (see app/navigation.js).
 */
export const roleDashboards = {
  [ROLES.ADMINISTRATOR]: {
    title: 'Administration overview',
    intro: 'Accounts, academic setup and exam activity across the university.',
    quickActions: [
      { label: 'Manage users', path: '/users' },
      { label: 'Manage academics', path: '/academics' },
      { label: 'View audit logs', path: '/audit-logs' },
    ],
    getStats: ({ kpis, usersByStatus }) => [
      {
        label: 'User Accounts',
        value: Object.values(usersByStatus).reduce((total, count) => total + count, 0),
        detail: `${usersByStatus.active ?? 0} active`,
        icon: Users,
      },
      {
        label: 'Current Exams',
        value: kpis.active_sessions,
        detail: 'Scheduled or in progress',
        icon: CalendarDays,
      },
      {
        label: 'Open Incidents',
        value: kpis.open_incidents,
        detail: 'Open or under review',
        icon: TriangleAlert,
      },
      {
        label: 'Published Results',
        value: kpis.published_results,
        detail: 'Visible to students',
        icon: ClipboardCheck,
      },
    ],
    renderPanels: ({ kpis, usersByStatus, recentActivity }) => (
      <>
        <TablePanel
          title="Recent Activity"
          description="The latest entries in the audit log"
          columns={activityColumns}
          rows={withId(recentActivity, (_, index) => index)}
          emptyText="Nothing has been recorded yet."
        />
        <div className="grid gap-6 md:grid-cols-2">
          <CountList
            title="Accounts Needing Attention"
            description="Users who cannot sign in"
            items={[
              { label: 'Pending activation', value: usersByStatus.pending ?? 0, path: '/users?status=pending' },
              { label: 'Locked', value: usersByStatus.locked ?? 0, path: '/users?status=locked' },
              { label: 'Inactive', value: usersByStatus.inactive ?? 0, path: '/users?status=inactive' },
            ]}
          />
          <CountList
            title="Academic Structure"
            description="Active records"
            items={[
              { label: 'Departments', value: kpis.departments, path: '/academics/departments' },
              { label: 'Programs', value: kpis.programs, path: '/academics/programs' },
              { label: 'Courses', value: kpis.courses, path: '/academics/courses' },
            ]}
          />
        </div>
      </>
    ),
  },

  [ROLES.EXAM_COORDINATOR]: {
    title: 'Exam operations',
    intro: 'Schedules, rooms and incidents, with papers and results waiting for release.',
    quickActions: [
      { label: 'Schedule exams', path: '/exam-scheduling' },
      { label: 'Plan seating', path: '/seating' },
      { label: 'Assign invigilators', path: '/invigilation' },
    ],
    getStats: ({ kpis }) => [
      {
        label: 'Scheduled Exams',
        value: kpis.scheduled_sessions,
        detail: 'Not started yet',
        icon: CalendarDays,
      },
      {
        label: 'In Progress',
        value: kpis.in_progress_sessions,
        detail: 'Exams running now',
        icon: CalendarClock,
      },
      {
        label: 'Open Incidents',
        value: kpis.open_incidents,
        detail: 'Open or under review',
        icon: TriangleAlert,
      },
      {
        label: 'Active Rooms',
        value: kpis.active_rooms,
        detail: 'Available for exams',
        icon: DoorOpen,
      },
    ],
    renderPanels: ({ kpis, upcomingSessions }) => (
      <>
        <TablePanel
          title="Upcoming Exams"
          description="The next five scheduled or running exams"
          columns={sessionColumns}
          rows={upcomingSessions}
          emptyText="No exams are scheduled."
        />
        <CountList
          title="Ready for Release"
          description="Approved and waiting for you"
          items={[
            {
              label: 'Papers to release',
              value: kpis.papers_ready_to_release,
              path: '/paper-moderation?status=approved',
            },
            { label: 'Results to publish', value: kpis.results_ready_to_publish, path: '/results/all?status=approved' },
          ]}
        />
      </>
    ),
  },

  [ROLES.MODERATOR]: {
    title: 'Moderation queue',
    intro: 'Questions, papers and results waiting for review.',
    quickActions: [
      { label: 'Review papers', path: '/paper-moderation?status=submitted' },
      { label: 'Review questions', path: '/question-bank?versionStatus=submitted' },
      { label: 'Review results', path: '/results/all?status=submitted' },
    ],
    getStats: ({ kpis }) => [
      {
        label: 'Questions',
        value: kpis.pending_questions,
        detail: 'Submitted for review',
        icon: CircleHelp,
      },
      {
        label: 'Papers',
        value: kpis.pending_papers,
        detail: 'Submitted or in moderation',
        icon: FileClock,
      },
      {
        label: 'Results',
        value: kpis.pending_results,
        detail: 'Submitted or in moderation',
        icon: ClipboardCheck,
      },
    ],
    renderPanels: ({ kpis }) => (
      <CountList
        title="Mark Requests"
        description="Requested or under review"
        items={[
          { label: 'Grace marks', value: kpis.pending_grace_requests, path: '/results/grace-marks' },
          { label: 'Rechecking', value: kpis.pending_rechecking_requests, path: '/results/rechecking' },
        ]}
      />
    ),
  },

  [ROLES.INSTRUCTOR]: {
    title: 'Teaching and assessment',
    intro: 'Your courses, questions, paper drafts and marks.',
    quickActions: [
      { label: 'Write questions', path: '/question-bank' },
      { label: 'Draft a paper', path: '/paper-moderation' },
      { label: 'Enter marks', path: '/results' },
    ],
    getStats: ({ kpis }) => [
      {
        label: 'Assigned Courses',
        value: kpis.assigned_offerings,
        detail: 'Course offerings',
        icon: BookOpen,
      },
      {
        label: 'My Questions',
        value: kpis.authored_questions,
        detail: 'Active in the question bank',
        icon: CircleHelp,
      },
    ],
    renderPanels: ({ kpis }) => (
      <CountList
        title="Waiting for You"
        description="Drafts, and work returned for revision"
        items={[
          { label: 'Papers to finish', value: kpis.editable_papers, path: '/paper-moderation' },
          { label: 'Results to submit', value: kpis.pending_results, path: '/results/all' },
        ]}
      />
    ),
  },

  [ROLES.INVIGILATOR]: {
    title: 'Your invigilation duties',
    intro: 'Where you need to be, and which duties you still have to confirm.',
    quickActions: [
      { label: 'View my duties', path: '/invigilation' },
      { label: 'View seating plans', path: '/seating' },
    ],
    getStats: ({ kpis }) => [
      {
        label: 'Active Duties',
        value: kpis.active_assignments,
        detail: 'Assigned or confirmed',
        icon: ShieldCheck,
      },
      {
        label: 'To Confirm',
        value: kpis.unconfirmed_assignments,
        detail: 'Waiting for your confirmation',
        icon: UserCheck,
      },
      {
        label: 'Incidents Reported',
        value: kpis.reported_incidents,
        detail: 'Reported by you',
        icon: TriangleAlert,
      },
    ],
    renderPanels: ({ upcomingDuties }) => (
      <TablePanel
        title="Upcoming Duties"
        description="Your next five duties"
        columns={dutyColumns}
        rows={withId(upcomingDuties, (duty) => duty.assignment_id)}
        emptyText="You have no upcoming duties."
      />
    ),
  },

  [ROLES.STUDENT]: {
    title: 'Your exams and results',
    intro: 'Exam dates, seats and published results for your courses.',
    quickActions: [
      { label: 'View my exams', path: '/exam-scheduling' },
      { label: 'View my results', path: '/results' },
    ],
    getStats: ({ kpis }) => [
      {
        label: 'Enrolled Courses',
        value: kpis.active_enrollments,
        detail: 'Current enrollments',
        icon: BookOpen,
      },
      {
        label: 'Published Results',
        value: kpis.published_results,
        detail: 'Ready to view',
        icon: ClipboardCheck,
      },
      {
        label: 'Rechecking Requests',
        value: kpis.open_rechecking_requests,
        detail: 'Still open',
        icon: RotateCcw,
      },
    ],
    renderPanels: ({ upcomingExams }) => (
      <TablePanel
        title="Upcoming Exams"
        description="Your next five exams"
        columns={studentExamColumns}
        rows={withId(upcomingExams, (exam) => exam.exam_session_id)}
        emptyText="You have no upcoming exams."
      />
    ),
  },
}
