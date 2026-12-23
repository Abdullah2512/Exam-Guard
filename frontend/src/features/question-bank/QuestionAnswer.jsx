import { Check } from 'lucide-react'
import { hasOptions } from './questionRules.js'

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

/** A question version's options, answer key and marking guidance, where it has them. */
export default function QuestionAnswer({ version }) {
  const { questionType, options, answerKey, markingGuidance } = version

  return (
    <>
      {(hasOptions(questionType) || options.length > 0) && (
        <Section title="Answer options">
          <Options options={options} />
        </Section>
      )}
      {answerKey && <Section title="Answer key">{answerKey}</Section>}
      {markingGuidance && <Section title="Marking guidance">{markingGuidance}</Section>}
    </>
  )
}
