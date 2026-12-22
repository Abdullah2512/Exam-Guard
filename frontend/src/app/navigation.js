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

export const LOGIN_PATH = '/login'
export const DASHBOARD_PATH = '/dashboard'

/**
 * Single source for the sidebar, routes, page titles and breadcrumbs.
 * Items with a `summary` render the placeholder page until their module exists.
 */
export const navigationGroups = [
  {
    items: [{ label: 'Dashboard', path: DASHBOARD_PATH, icon: LayoutDashboard }],
  },
  {
    label: 'Administration',
    items: [
      {
        label: 'User Management',
        path: '/users',
        icon: Users,
        summary: 'Accounts, roles and access for staff and students.',
      },
      {
        label: 'Academic Management',
        path: '/academics',
        icon: GraduationCap,
        summary: 'Departments, programs, courses, terms and enrollments.',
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
      },
      {
        label: 'Paper Moderation',
        path: '/paper-moderation',
        icon: FileCheck2,
        summary: 'Paper review, moderator comments and approvals.',
      },
      {
        label: 'Exam Scheduling',
        path: '/exam-scheduling',
        icon: CalendarDays,
        summary: 'Exam sessions, dates, time slots and rooms.',
      },
      {
        label: 'Seating Management',
        path: '/seating',
        icon: Armchair,
        summary: 'Seating plans and seat allocation for each room.',
      },
      {
        label: 'Invigilation',
        path: '/invigilation',
        icon: ShieldCheck,
        summary: 'Duty assignments, attendance and incident reports.',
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
      },
      {
        label: 'Reports & Analytics',
        path: '/reports',
        icon: BarChart3,
        summary: 'Examination and performance reports.',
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
      },
      {
        label: 'Settings',
        path: '/settings',
        icon: Settings,
        summary: 'Institution-wide and system preferences.',
      },
    ],
  },
]

export const navigationItems = navigationGroups.flatMap((group) => group.items)

export const placeholderItems = navigationItems.filter((item) => item.summary)
