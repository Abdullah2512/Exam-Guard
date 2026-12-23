import { useCallback, useMemo } from 'react'
import RecordList from '../../components/records/RecordList.jsx'
import { useAuth } from '../../features/auth/useAuth.js'
import { getExamColumns, getExamFilters, getUpcomingParams } from '../../features/exams/examList.jsx'
import { getExamAccess, getExamPath } from '../../features/exams/examRules.js'
import { fetchExams } from '../../features/exams/examService.js'
import { getSeatingPath } from '../../features/seating/seatingRules.js'
import { fetchExamsWithSeat } from '../../features/seating/seatingService.js'
import SeatingTabs from './SeatingTabs.jsx'

const planColumns = getExamColumns(getSeatingPath)

const seatColumns = getExamColumns(getExamPath, {
  key: 'seat',
  header: 'Your seat',
  render: ({ seat, status }) => {
    if (seat) {
      return (
        <>
          <p className="font-medium wrap-anywhere">Seat {seat.seatCode}</p>
          <p className="mt-0.5 text-xs wrap-anywhere text-ink-muted">
            Room {[seat.roomCode, seat.building].filter(Boolean).join(', ')}
          </p>
        </>
      )
    }
    return (
      <p className="whitespace-nowrap text-ink-muted">
        {status === 'cancelled' ? 'Exam cancelled' : 'Not allocated'}
      </p>
    )
  },
})

function ExamList({ title, intro, ...list }) {
  const { user } = useAuth()
  const baseParams = useMemo(() => getUpcomingParams(), [])

  return (
    <>
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
        <p className="mt-1 leading-6 text-ink-muted">{intro}</p>
      </div>
      <RecordList
        caption={title}
        baseParams={baseParams}
        filters={getExamFilters(getExamAccess(user))}
        searchLabel="Search by title or course"
        {...list}
      />
    </>
  )
}

function MySeats({ alsoTeaches }) {
  const { user } = useAuth()
  const fetchPage = useCallback((params) => fetchExamsWithSeat(user.id, params), [user.id])

  return (
    <ExamList
      title="My seats"
      intro={
        alsoTeaches
          ? 'You also teach, so the server lists the exams for courses you teach, not those you take. Ask an exam coordinator for your seats.'
          : 'Your seat in each exam for the courses you are enrolled in.'
      }
      fetchPage={fetchPage}
      columns={seatColumns}
      emptyText="You have no exams from today onwards."
    />
  )
}

export default function SeatingPage() {
  const { user } = useAuth()
  const { canManage, canSeeRooms, scope } = getExamAccess(user)

  return (
    <div className="space-y-6">
      {canSeeRooms ? (
        <>
          <SeatingTabs />
          <ExamList
            title="Seating plans"
            intro={
              canManage
                ? 'Open an exam to allocate its seats.'
                : 'Open an exam you invigilate to see who sits where.'
            }
            fetchPage={fetchExams}
            columns={planColumns}
            emptyText={
              canManage
                ? 'No exams are scheduled from today onwards.'
                : 'You have no exams to invigilate from today onwards.'
            }
          />
        </>
      ) : (
        <MySeats alsoTeaches={scope === 'taught'} />
      )}
    </div>
  )
}
