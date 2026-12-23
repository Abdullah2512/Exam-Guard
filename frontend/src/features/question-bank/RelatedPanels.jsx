import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import RecordName from '../../components/records/RecordName.jsx'
import DataTable from '../../components/ui/DataTable.jsx'
import { foldLastColumn } from '../../components/ui/foldLastColumn.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import RecordStatus from '../../components/ui/RecordStatus.jsx'
import { useApiData } from '../../hooks/useApiData.js'
import { getPaperPath } from '../papers/paperRules.js'
import { fetchQuestionUsage, fetchSimilarQuestions } from './questionBankService.js'
import { getQuestionPath } from './questionRules.js'

/** Warns about questions of the course with much the same text. Shows nothing if there are none. */
export function SimilarQuestionsPanel({ versionId: id }) {
  const fetchThis = useCallback(() => fetchSimilarQuestions(id), [id])
  const { data, error, reload } = useApiData(fetchThis)

  if (!error && !data?.length) return null
  return (
    <Panel
      title="Similar questions"
      description="These questions in the same course share most of their words with this one. Check that it is not a duplicate."
      className="border-warning"
    >
      {error ? (
        <LoadState error={error} onRetry={reload} />
      ) : (
        <ul>
          {data.map(({ questionId, prompt, status, similarityPercent }) => (
            <li key={questionId} className="flex items-start gap-4 p-5 not-first:border-t">
              <div className="min-w-0 grow">
                <Link
                  to={getQuestionPath(questionId)}
                  className="line-clamp-3 font-medium wrap-anywhere text-teal hover:underline"
                >
                  {prompt}
                </Link>
                <p className="mt-1.5 text-xs text-ink-muted">{similarityPercent}% of words shared</p>
              </div>
              <RecordStatus status={status} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

const usageColumns = foldLastColumn(
  {
    key: 'paper',
    header: 'Paper',
    className: 'w-full',
    render: ({ paperId, paperTitle, paperVersionNumber, questionVersionNumber, maxMarks, examCount }) => (
      <RecordName
        to={`${getPaperPath(paperId)}?version=${paperVersionNumber}`}
        detail={[
          `Paper version ${paperVersionNumber}`,
          `question version ${questionVersionNumber}`,
          `${maxMarks} marks`,
          `${examCount} ${examCount === 1 ? 'exam' : 'exams'}`,
        ].join(', ')}
      >
        {paperTitle}
      </RecordName>
    ),
  },
  { key: 'status', header: 'Status', render: ({ status }) => <RecordStatus status={status} /> },
)

export function UsagePanel({ questionId }) {
  const fetchThis = useCallback(() => fetchQuestionUsage(questionId), [questionId])
  const { data, error, reload } = useApiData(fetchThis)

  return (
    <Panel title="Usage history" description="Papers that contain any version of this question.">
      {!data || error ? (
        <LoadState label="Loading usage" error={error} onRetry={reload} />
      ) : data.length > 0 ? (
        <DataTable caption="Usage history" columns={usageColumns} rows={data} />
      ) : (
        <p className="p-5 text-ink-muted">This question has not been used in a paper yet.</p>
      )}
    </Panel>
  )
}
