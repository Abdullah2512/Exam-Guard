import { useCallback, useState } from 'react'
import HistoryPanel, { HistoryNote } from '../../components/records/HistoryPanel.jsx'
import RecordName from '../../components/records/RecordName.jsx'
import DataTable from '../../components/ui/DataTable.jsx'
import { foldLastColumn } from '../../components/ui/foldLastColumn.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import RecordStatus from '../../components/ui/RecordStatus.jsx'
import { useApiData } from '../../hooks/useApiData.js'
import { formatDateTime } from '../../lib/format.js'
import { getExpectedTotal, sumMarks } from './resultRules.js'
import { fetchMarkHistory } from './resultService.js'

function renderChange({ newStatus, reason }) {
  return (
    <>
      <RecordStatus status={newStatus} />
      <HistoryNote>{reason}</HistoryNote>
    </>
  )
}

export function StatusHistoryPanel({ history }) {
  return <HistoryPanel title="Status history" history={history} renderChange={renderChange} />
}

/** How a single mark came to be, loaded when opened. */
function MarkHistory({ markId }) {
  const fetchThis = useCallback(() => fetchMarkHistory(markId), [markId])
  const { data, error, reload } = useApiData(fetchThis)

  return (
    <div className="mt-3 border">
      {!data || error ? (
        <LoadState label="Loading history" error={error} onRetry={reload} />
      ) : (
        <ul className="divide-y">
          {data.map(({ id, previousMarks, newMarks, changedByName, changedAt, reason }) => (
            <li key={id} className="px-3.5 py-3">
              <p className="font-medium">
                {previousMarks === null ? `Set to ${newMarks}` : `${previousMarks} to ${newMarks}`}
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {changedByName ?? 'Unknown'}, {formatDateTime(changedAt)}
              </p>
              <HistoryNote>{reason}</HistoryNote>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function MarkedQuestion({ question, number }) {
  const { prompt, mark, maxMarks } = question
  const [isOpen, setIsOpen] = useState(false)

  return (
    <li className="p-5 not-first:border-t">
      <div className="flex items-start gap-3">
        <span className="w-6 shrink-0 leading-6 font-semibold tabular-nums">{number}.</span>
        <div className="min-w-0 grow">
          <p className="leading-6 wrap-anywhere whitespace-pre-line">{prompt}</p>
          {mark && (
            <button
              type="button"
              aria-expanded={isOpen}
              aria-label={`Mark history of question ${number}`}
              onClick={() => setIsOpen((current) => !current)}
              className="mt-1 min-h-8 text-teal hover:underline"
            >
              {isOpen ? 'Hide history' : 'Show history'}
            </button>
          )}
        </div>
        <span className="shrink-0 leading-6 font-medium whitespace-nowrap tabular-nums">
          {mark ? `${mark.marksAwarded} / ${maxMarks}` : 'Not marked'}
        </span>
      </div>
      {/* The key loads the history again after the mark changes. */}
      {isOpen && <MarkHistory key={mark.updatedAt} markId={mark.id} />}
    </li>
  )
}

/** The question marks behind a result's total, and how they differ from it. */
export function QuestionMarksPanel({ result, questions }) {
  const total = sumMarks(questions.flatMap(({ mark }) => mark ?? []))

  return (
    <Panel
      title="Question marks"
      description={
        total === result.totalMarks
          ? `They add up to ${total}`
          : result.graceMarks > 0 && getExpectedTotal(result, total) === result.totalMarks
            ? `They add up to ${total}. With ${result.graceMarks} grace marks, the result’s total is ${result.totalMarks}`
            : `They add up to ${total}, while the result’s total is ${result.totalMarks}`
      }
    >
      <ol>
        {questions.map((question, index) => (
          <MarkedQuestion key={question.id} question={question} number={index + 1} />
        ))}
      </ol>
    </Panel>
  )
}

const adjustments = { correction: 'Correction', grace_marks: 'Grace marks' }

export function ModerationsPanel({ moderations }) {
  return (
    <Panel title="Moderation">
      <ul>
        {moderations.map(
          ({ id, decision, adjustmentType, marksAdjustment, comments, moderatorName, reviewedAt }) => (
            <li key={id} className="p-5 not-first:border-t">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <RecordStatus status={decision} />
                <p className="text-ink-muted">
                  {moderatorName}, {formatDateTime(reviewedAt)}
                </p>
              </div>
              {adjustments[adjustmentType] && (
                <p className="mt-3 font-medium">
                  {adjustments[adjustmentType]}: {marksAdjustment > 0 && '+'}
                  {marksAdjustment}
                </p>
              )}
              <p className="mt-3 leading-6 wrap-anywhere whitespace-pre-line">
                {comments ?? 'No comments were added.'}
              </p>
            </li>
          ),
        )}
      </ul>
    </Panel>
  )
}

const getRequestColumns = (kind) =>
  foldLastColumn(
    {
      key: 'request',
      header: 'Request',
      className: 'w-full',
      render: (request) => (
        <RecordName
          to={`${kind.path}/${request.id}`}
          detail={`Requested ${formatDateTime(request.requestedAt)}`}
        >
          {kind.describe(request)}
        </RecordName>
      ),
    },
    { key: 'status', header: 'Status', render: ({ status }) => <RecordStatus status={status} /> },
  )

/** A result's requests of one kind from requestKinds.js. */
export function RequestsPanel({ kind, requests }) {
  const title = `${kind.name}s`
  return (
    <Panel title={title}>
      <DataTable
        caption={title}
        columns={getRequestColumns(kind)}
        rows={requests}
      />
    </Panel>
  )
}

const scaleColumns = [
  { key: 'grade', header: 'Grade', render: ({ grade }) => <span className="font-medium">{grade}</span> },
  { key: 'from', header: 'From', render: ({ minPercent }) => `${minPercent}%` },
  { key: 'points', header: 'Grade points', render: ({ gpaPoints }) => gpaPoints.toFixed(1) },
]

/** The backend's grading policy. */
export function GradingScalePanel({ policy }) {
  return (
    <Panel
      title="Grading scale"
      description={`${policy.name}. The pass mark is ${policy.passThresholdPercent}%.`}
    >
      <DataTable
        caption="Grading scale"
        columns={scaleColumns}
        rows={policy.boundaries.map((boundary) => ({ ...boundary, id: boundary.grade }))}
      />
    </Panel>
  )
}
