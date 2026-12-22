import DataTable from '../../components/ui/DataTable.jsx'
import Panel from '../../components/ui/Panel.jsx'
import SeatMeter from '../../components/ui/SeatMeter.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import { formatDate } from '../../lib/format.js'

const paperStatuses = {
  approved: { label: 'Approved', tone: 'success' },
  under_moderation: { label: 'In moderation', tone: 'warning' },
  revision_required: { label: 'Needs revision', tone: 'danger' },
}

function PaperStatus({ status }) {
  const { label, tone } = paperStatuses[status]
  return <StatusBadge tone={tone}>{label}</StatusBadge>
}

const columns = [
  {
    key: 'date',
    header: 'Date',
    render: (exam) => (
      <time dateTime={exam.startsAt} className="block whitespace-nowrap">
        <span className="block font-medium">{formatDate(exam.startsAt)}</span>
        <span className="mt-0.5 block text-xs text-ink-muted tabular-nums">{exam.time}</span>
      </time>
    ),
  },
  {
    key: 'course',
    header: 'Course',
    className: 'w-full',
    render: (exam) => (
      <>
        <p className="font-medium">{exam.courseTitle}</p>
        <p className="mt-0.5 text-xs text-ink-muted">
          {exam.courseCode}
          <span className="@xl:hidden">, {exam.room}</span>
        </p>
        <div className="mt-2 @md:hidden">
          <PaperStatus status={exam.paperStatus} />
        </div>
      </>
    ),
  },
  {
    key: 'room',
    header: 'Room',
    className: 'hidden whitespace-nowrap @xl:table-cell',
    render: (exam) => exam.room,
  },
  {
    key: 'seating',
    header: 'Seated',
    className: 'hidden @lg:table-cell',
    render: (exam) => <SeatMeter allocated={exam.seated} total={exam.candidates} />,
  },
  {
    key: 'paper',
    header: 'Paper',
    className: 'hidden @md:table-cell',
    render: (exam) => <PaperStatus status={exam.paperStatus} />,
  },
]

export default function UpcomingExams({ exams, className }) {
  return (
    <Panel
      title="Upcoming Examinations"
      description="The next five exams, with seating and paper readiness"
      className={className}
    >
      <DataTable caption="Upcoming examinations" columns={columns} rows={exams} />
    </Panel>
  )
}
