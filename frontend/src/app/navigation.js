import {
  Armchair,
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  Library,
  ScrollText,
  Settings,
  FileCheck2,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { getKnownRoles, ROLES } from '../features/auth/roles.js'

export const LOGIN_PATH = '/login'
export const DASHBOARD_PATH = '/dashboard'

const { ADMINISTRATOR, EXAM_COORDINATOR, MODERATOR, INSTRUCTOR, INVIGILATOR, STUDENT } = ROLES

/**
 * Single source for the sidebar, routes, page titles and breadcrumbs.
 *
 * `roles` follows the backend's route authorization: a role is listed when the
 * API lets it do its own work in that module, not when it can only look up
 * reference data. This decides what is shown; the API decides what is allowed.
 * `roleText` replaces the label and summary where a role's view is narrower.
 * Items with a `summary` render the placeholder page until their module exists.
 */
const navigationGroups = [
  {
    items: [{ label: 'Dashboard', path: DASHBOARD_PATH, icon: LayoutDashboard }],
  },
  {
    label: 'Academics',
    items: [
      {
        label: 'User Management',
        path: '/users',
        icon: Users,
        summary: 'Accounts, roles and access for staff and students.',
        roles: [ADMINISTRATOR],
      },
      {
        label: 'Academic Management',
        path: '/academics',
        icon: GraduationCap,
        summary: 'Departments, programs, courses, terms and enrollments.',
        roles: [ADMINISTRATOR, INSTRUCTOR, STUDENT],
        roleText: {
          [INSTRUCTOR]: {
            label: 'My Courses',
            summary: 'The course offerings assigned to you and their students.',
          },
          [STUDENT]: {
            label: 'My Courses',
            summary: 'The courses you are enrolled in this term.',
          },
        },
      },
    ],
  },
  {
    label: 'Examinations',
    items: [
      {
        label: 'Question Bank',
        path: '/question-bank',
        icon: Library,
        summary: 'Course questions, their versions and review status.',
        roles: [ADMINISTRATOR, MODERATOR, INSTRUCTOR],
      },
      {
        label: 'Paper Moderation',
        path: '/paper-moderation',
        icon: FileCheck2,
        summary: 'Paper review, moderator comments and approvals.',
        roles: [ADMINISTRATOR, EXAM_COORDINATOR, MODERATOR, INSTRUCTOR],
        roleText: {
          [EXAM_COORDINATOR]: {
            label: 'Exam Papers',
            summary: 'Approved papers that are ready to release.',
          },
          [INSTRUCTOR]: {
            label: 'Exam Papers',
            summary: 'Your paper drafts, submissions and moderator feedback.',
          },
        },
      },
      {
        label: 'Exam Scheduling',
        path: '/exam-scheduling',
        icon: CalendarDays,
        summary: 'Exam sessions, dates, time slots and rooms.',
        roles: [ADMINISTRATOR, EXAM_COORDINATOR, STUDENT],
        roleText: {
          [STUDENT]: {
            label: 'My Exams',
            summary: 'Dates, times and rooms for your exams.',
          },
        },
      },
      {
        label: 'Seating Management',
        path: '/seating',
        icon: Armchair,
        summary: 'Seating plans and seat allocation for each room.',
        roles: [ADMINISTRATOR, EXAM_COORDINATOR, INVIGILATOR, STUDENT],
        roleText: {
          [INVIGILATOR]: {
            label: 'Seating Plans',
            summary: 'Seating plans for the rooms you are assigned to.',
          },
          [STUDENT]: {
            label: 'My Seats',
            summary: 'Your allocated seat for each exam.',
          },
        },
      },
      {
        label: 'Invigilation',
        path: '/invigilation',
        icon: ShieldCheck,
        summary: 'Duty assignments, attendance and incident reports.',
        roles: [ADMINISTRATOR, EXAM_COORDINATOR, INVIGILATOR],
        roleText: {
          [INVIGILATOR]: {
            label: 'My Duties',
            summary: 'Your duty assignments, attendance sheets and incident reports.',
          },
        },
      },
    ],
  },
  {
    label: 'Outcomes',
    items: [
      {
        label: 'Results & Grading',
        path: '/results',
        icon: ClipboardCheck,
        summary: 'Marks entry, grading, result moderation and publication.',
        roles: [ADMINISTRATOR, EXAM_COORDINATOR, MODERATOR, INSTRUCTOR, STUDENT],
        roleText: {
          [STUDENT]: {
            label: 'My Results',
            summary: 'Your published results and rechecking requests.',
          },
        },
      },
      {
        label: 'Reports & Analytics',
        path: '/reports',
        icon: BarChart3,
        summary: 'Examination and performance reports.',
        roles: [ADMINISTRATOR, EXAM_COORDINATOR, MODERATOR, INSTRUCTOR],
      },
    ],
  },
  {
    label: 'System',
    items: [
      {
        label: 'Audit Logs',
        path: '/audit-logs',
        icon: ScrollText,
        summary: 'A record of sensitive actions and who performed them.',
        roles: [ADMINISTRATOR],
      },
      {
        label: 'Settings',
        path: '/settings',
        icon: Settings,
        summary: 'Institution-wide and system preferences.',
        roles: [ADMINISTRATOR],
      },
    ],
  },
]

const navigationItems = navigationGroups.flatMap((group) => group.items)

export const placeholderItems = navigationItems.filter((item) => item.summary)

/** Resolves an item for a user, or null if none of their roles includes it. */
export function getItemForUser(item, user) {
  if (!item.roles) return item // Every signed-in user, whatever their role.

  const matchingRoles = getKnownRoles(user).filter((role) => item.roles.includes(role))
  if (matchingRoles.length === 0) return null
  // Someone with several roles gets the wording of their highest-priority one.
  return { ...item, ...item.roleText?.[matchingRoles[0]] }
}

export function getNavigationForUser(user) {
  return navigationGroups
    .map((group) => ({
      ...group,
      items: group.items.map((item) => getItemForUser(item, user)).filter(Boolean),
    }))
    .filter((group) => group.items.length > 0)
}

export function findItemByPath(pathname) {
  // Match on the path segment so future nested routes keep their module title.
  return navigationItems.find(
    ({ path }) => pathname === path || pathname.startsWith(`${path}/`),
  )
}
