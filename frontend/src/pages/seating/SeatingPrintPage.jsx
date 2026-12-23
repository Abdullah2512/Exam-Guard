import { useCallback } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import SelectField from '../../components/form/SelectField.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import { useAuth } from '../../features/auth/useAuth.js'
import { getExamAccess } from '../../features/exams/examRules.js'
import { formatTimeRange } from '../../features/exams/examTime.js'
import PrintLayout from '../../features/print/PrintLayout.jsx'
import { getSeatingPath } from '../../features/seating/seatingRules.js'
import { fetchSeatingPlan } from '../../features/seating/seatingService.js'
import { useApiData } from '../../hooks/useApiData.js'
import { formatDay } from '../../lib/format.js'

const DOCUMENTS = [
  { value: '', label: 'Seating plan' },
  { value: 'attendance', label: 'Attendance sheet' },
]

const cellClasses = 'border border-ink px-2 py-1.5 text-left align-top'
const bySeat = (a, b) => a.seatCode.localeCompare(b.seatCode, undefined, { numeric: true })

function RoomSheet({ exam, room, isAttendance }) {
  const headers = [
    'Seat',
    'Student number',
    'Name',
    ...(isAttendance ? ['Present / absent', 'Signature'] : []),
  ]

  return (
    <article className="overflow-x-auto border bg-surface p-6 not-first:mt-6 sm:p-8 print:overflow-visible print:border-0 print:p-0 print:not-first:mt-0 print:not-first:break-before-page">
      <h1 className="text-xl font-semibold">
        {isAttendance ? 'Attendance sheet' : 'Seating plan'}: room {room.roomCode}
      </h1>
      <p className="mt-1 wrap-anywhere">
        {exam.title}, {exam.courseCode} {exam.courseTitle}, section {exam.sectionCode}
      </p>
      <p>
        {formatDay(exam.startsAt)}, {formatTimeRange(exam.startsAt, exam.endsAt)}
      </p>
      <p className="mb-4">
        {[room.name, room.building].filter(Boolean).join(', ')}. {room.allocations.length} students.
      </p>
      <table className="w-full border-collapse">
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col" className={`${cellClasses} font-semibold`}>
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...room.allocations].sort(bySeat).map(({ id, seatCode, studentNumber, studentName }) => (
            <tr key={id} className="break-inside-avoid">
              <td className={cellClasses}>{seatCode}</td>
              <td className={cellClasses}>{studentNumber}</td>
              <td className={cellClasses}>{studentName}</td>
              {isAttendance && (
                <>
                  <td className={`${cellClasses} h-9`} />
                  <td className={`${cellClasses} w-1/4`} />
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {isAttendance && (
        <p className="mt-8 break-inside-avoid">
          Invigilator name and signature: ______________________________
        </p>
      )}
    </article>
  )
}

export default function SeatingPrintPage() {
  const { examId } = useParams()
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const fetchThis = useCallback(() => fetchSeatingPlan(examId, getExamAccess(user)), [examId, user])
  const { data: exam, error, reload } = useApiData(fetchThis)

  const isAttendance = searchParams.get('document') === 'attendance'
  const rooms = exam?.rooms.filter(({ allocations }) => allocations.length > 0) ?? []

  return (
    <PrintLayout
      title={isAttendance ? 'Attendance sheet' : 'Seating plan'}
      backTo={getSeatingPath(examId)}
      backLabel="Back to seating plan"
      options={
        <SelectField
          label="Document"
          options={DOCUMENTS}
          value={isAttendance ? 'attendance' : ''}
          onChange={({ target }) =>
            setSearchParams(target.value ? { document: target.value } : {}, { replace: true })
          }
        />
      }
    >
      {!exam || error ? (
        <div className="border bg-surface">
          <LoadState label="Loading seating plan" error={error} onRetry={reload} />
        </div>
      ) : rooms.length > 0 ? (
        rooms.map((room) => (
          <RoomSheet key={room.roomId} exam={exam} room={room} isAttendance={isAttendance} />
        ))
      ) : (
        <p className="border bg-surface p-5 text-ink-muted">No students have a seat yet.</p>
      )}
    </PrintLayout>
  )
}
