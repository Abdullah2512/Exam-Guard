import { BookOpenCheck, CalendarDays, FileClock, GraduationCap } from 'lucide-react'

/**
 * DEMO DATA. Every value here is invented so the layout can be reviewed.
 * Replace with API responses when the dashboard is connected.
 */

export const statistics = [
  { label: 'Total Students', value: 2486, detail: 'Across 14 programs', icon: GraduationCap },
  { label: 'Total Instructors', value: 142, detail: 'In 6 departments', icon: BookOpenCheck },
  { label: 'Scheduled Exams', value: 38, detail: '11 to 22 January', icon: CalendarDays },
  { label: 'Pending Moderations', value: 7, detail: '2 due this week', icon: FileClock },
]

export const upcomingExams = [
  {
    id: 'exam-1',
    startsAt: '2027-01-11T09:00',
    time: '09:00 to 12:00',
    courseCode: 'CS-301',
    courseTitle: 'Database Systems',
    room: 'Hall A',
    seated: 118,
    candidates: 118,
    paperStatus: 'approved',
  },
  {
    id: 'exam-2',
    startsAt: '2027-01-11T14:00',
    time: '14:00 to 16:00',
    courseCode: 'MT-205',
    courseTitle: 'Linear Algebra',
    room: 'Hall B',
    seated: 74,
    candidates: 96,
    paperStatus: 'approved',
  },
  {
    id: 'exam-3',
    startsAt: '2027-01-12T09:00',
    time: '09:00 to 12:00',
    courseCode: 'SE-310',
    courseTitle: 'Web Engineering',
    room: 'Lab 204',
    seated: 32,
    candidates: 54,
    paperStatus: 'under_moderation',
  },
  {
    id: 'exam-4',
    startsAt: '2027-01-13T09:00',
    time: '09:00 to 11:00',
    courseCode: 'EN-102',
    courseTitle: 'Technical Writing',
    room: 'Room 112',
    seated: 0,
    candidates: 61,
    paperStatus: 'revision_required',
  },
  {
    id: 'exam-5',
    startsAt: '2027-01-14T14:00',
    time: '14:00 to 17:00',
    courseCode: 'CS-407',
    courseTitle: 'Operating Systems',
    room: 'Hall A',
    seated: 0,
    candidates: 87,
    paperStatus: 'under_moderation',
  },
]

export const pendingTasks = [
  {
    id: 'task-1',
    title: 'Review the EN-102 paper revision',
    due: 'Due today',
    urgent: true,
    path: '/paper-moderation',
  },
  {
    id: 'task-2',
    title: 'Seat 22 remaining MT-205 candidates',
    due: 'Due tomorrow',
    urgent: true,
    path: '/seating',
  },
  {
    id: 'task-3',
    title: 'Assign invigilators to Lab 204',
    due: 'Due 4 January',
    urgent: false,
    path: '/invigilation',
  },
  {
    id: 'task-4',
    title: 'Confirm the room for CS-407',
    due: 'Due 5 January',
    urgent: false,
    path: '/exam-scheduling',
  },
  {
    id: 'task-5',
    title: 'Activate 12 new student accounts',
    due: 'Due 6 January',
    urgent: false,
    path: '/users',
  },
]

export const recentActivity = [
  {
    id: 'activity-1',
    time: '25 minutes ago',
    description: 'Approved the CS-301 final paper',
    actor: 'Moderator',
    area: 'Paper Moderation',
  },
  {
    id: 'activity-2',
    time: '1 hour ago',
    description: 'Allocated 118 seats in Hall A',
    actor: 'Exam Coordinator',
    area: 'Seating Management',
  },
  {
    id: 'activity-3',
    time: '3 hours ago',
    description: 'Submitted 15 questions for SE-310',
    actor: 'Instructor',
    area: 'Question Bank',
  },
  {
    id: 'activity-4',
    time: 'Yesterday',
    description: 'Moved MT-205 from Room 112 to Hall B',
    actor: 'Exam Coordinator',
    area: 'Exam Scheduling',
  },
]
