import DetailList from '../../components/records/DetailList.jsx'
import Panel from '../../components/ui/Panel.jsx'
import RecordStatus from '../../components/ui/RecordStatus.jsx'
import { formatDateTime } from '../../lib/format.js'
import { toOutcomeLabel } from './lookups.js'
import QuestionAnswer from './QuestionAnswer.jsx'
import { DIFFICULTIES, getLabel, QUESTION_TYPES } from './questionRules.js'

/** Everything a question version holds. `children` are its actions. */
export default function VersionPanel({ version, currentUserId, children }) {
  const { topics, outcomes } = version

  return (
    <Panel title={`Version ${version.versionNumber}`}>
      <div className="p-5">
        <RecordStatus status={version.status} />
        <p className="mt-4 text-base leading-7 wrap-anywhere whitespace-pre-line">{version.prompt}</p>
      </div>
      <QuestionAnswer version={version} />
      <div className="border-t">
        <DetailList
          items={[
            ['Type', getLabel(QUESTION_TYPES, version.questionType)],
            ['Difficulty', getLabel(DIFFICULTIES, version.difficulty)],
            ['Marks', version.defaultMarks],
            // The API gives the author's id only, not a name.
            ['Written by', version.createdBy === currentUserId ? 'You' : 'Someone else'],
            ['Topics', topics.map(({ name }) => name).join('\n') || 'None'],
            ['Learning outcomes', outcomes.map(toOutcomeLabel).join('\n') || 'None'],
            ['Created', formatDateTime(version.createdAt)],
            ['Last updated', formatDateTime(version.updatedAt)],
          ]}
        />
      </div>
      {children && <div className="flex flex-wrap gap-3 border-t p-5">{children}</div>}
    </Panel>
  )
}
