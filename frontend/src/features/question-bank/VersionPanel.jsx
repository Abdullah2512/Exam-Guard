import { Check } from 'lucide-react'
import DetailList from '../../components/records/DetailList.jsx'
import Panel from '../../components/ui/Panel.jsx'
import RecordStatus from '../../components/ui/RecordStatus.jsx'
import { formatDateTime } from '../../lib/format.js'
import { toOutcomeLabel } from './lookups.js'
import { DIFFICULTIES, getLabel, hasOptions, QUESTION_TYPES } from './questionRules.js'

function Section({ title, children }) {
  return (
    <div className="border-t p-5">
      <h3 className="text-ink-muted">{title}</h3>
      <div className="mt-1.5 leading-6 wrap-anywhere whitespace-pre-line">{children}</div>
    </div>
  )
}

function Options({ options }) {
  if (options.length === 0) return 'This version has no options.'
  return (
    <ul className="border whitespace-normal">
      {options.map(({ id, optionLabel, optionText, isCorrect }) => (
        <li
          key={id}
          className={`flex gap-3 px-3 py-2.5 not-first:border-t ${isCorrect ? 'bg-teal-light' : ''}`}
        >
          <span className="shrink-0 font-medium">{optionLabel}</span>
          <span className="min-w-0 grow">{optionText}</span>
          {isCorrect && (
            <span className="flex shrink-0 items-center gap-1.5 self-start font-medium text-teal">
              <Check className="size-4" aria-hidden="true" />
              Correct
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

/** Everything a question version holds. `children` are its actions. */
export default function VersionPanel({ version, currentUserId, children }) {
  const { options, topics, outcomes } = version

  return (
    <Panel title={`Version ${version.versionNumber}`}>
      <div className="p-5">
        <RecordStatus status={version.status} />
        <p className="mt-4 text-base leading-7 wrap-anywhere whitespace-pre-line">{version.prompt}</p>
      </div>
      {(hasOptions(version.questionType) || options.length > 0) && (
        <Section title="Answer options">
          <Options options={options} />
        </Section>
      )}
      {version.answerKey && <Section title="Answer key">{version.answerKey}</Section>}
      {version.markingGuidance && (
        <Section title="Marking guidance">{version.markingGuidance}</Section>
      )}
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
