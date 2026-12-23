import AnswerOptionsField from './AnswerOptionsField.jsx'
import { outcomeLookup, toOutcomeLabel, topicLookup } from './lookups.js'
import { validateMarks } from './marks.js'
import { DIFFICULTIES, hasOptions, QUESTION_TYPES } from './questionRules.js'

const LONG_TEXT = 5000

function validateOptions(options) {
  if (options.length < 2) return 'Add at least two options.'
  if (options.some(({ text }) => !text.trim())) {
    return 'Write every option, or remove the empty ones.'
  }
  if (!options.some(({ isCorrect }) => isCorrect)) return 'Mark at least one option as correct.'
  return undefined
}

/** `courseId` is the question's course, or omitted when `courseField` asks for it. */
export function getQuestionFields({ courseField, courseId }) {
  const tagField = {
    type: 'records',
    params: (values) => ({ courseId: courseId ?? values.courseId }),
    waitFor: (values) => (courseId || values.courseId ? undefined : 'Choose the course first.'),
  }

  return [
    ...(courseField ? [{ ...courseField, resets: ['topics', 'outcomes'] }] : []),
    {
      name: 'questionType',
      label: 'Question type',
      type: 'select',
      required: true,
      options: QUESTION_TYPES,
    },
    {
      name: 'prompt',
      label: 'Question',
      type: 'textarea',
      required: true,
      maxLength: LONG_TEXT,
    },
    {
      name: 'options',
      label: 'Answer options',
      control: AnswerOptionsField,
      emptyValue: [],
      required: true,
      requiredText: 'Add at least two options.',
      hint: 'Tick every correct option.',
      visible: (values) => hasOptions(values.questionType),
      validate: validateOptions,
    },
    {
      name: 'answerKey',
      label: 'Answer key',
      type: 'textarea',
      maxLength: LONG_TEXT,
      hint: 'The expected answer. Multiple choice questions use the ticked options.',
    },
    {
      name: 'markingGuidance',
      label: 'Marking guidance',
      type: 'textarea',
      maxLength: LONG_TEXT,
      hint: 'How to award partial marks, for example.',
    },
    {
      name: 'defaultMarks',
      label: 'Marks',
      required: true,
      requiredText: 'Enter the marks.',
      validate: validateMarks,
      inputProps: { inputMode: 'decimal' },
    },
    {
      name: 'difficulty',
      label: 'Difficulty',
      type: 'select',
      required: true,
      options: DIFFICULTIES,
    },
    {
      ...tagField,
      name: 'topics',
      label: 'Topics',
      lookup: topicLookup,
      emptyText: 'No matching topics in this course. Add them on the Topics tab.',
    },
    {
      ...tagField,
      name: 'outcomes',
      label: 'Learning outcomes',
      lookup: outcomeLookup,
      emptyText: 'No matching outcomes in this course. Add them on the Learning outcomes tab.',
    },
  ]
}

const blankOption = { text: '', isCorrect: false }
const BLANK_OPTIONS = [blankOption, blankOption, blankOption, blankOption]

export const newQuestion = { questionType: 'mcq', difficulty: 'medium', options: BLANK_OPTIONS }

/** Form values that start from an existing version. */
export const toQuestionForm = (version) => ({
  ...version,
  answerKey: version.answerKey ?? '',
  markingGuidance: version.markingGuidance ?? '',
  defaultMarks: String(version.defaultMarks),
  options:
    version.options.length > 0
      ? version.options.map(({ optionText, isCorrect }) => ({ text: optionText, isCorrect }))
      : BLANK_OPTIONS,
  topics: version.topics.map(({ id, name }) => ({ id, label: name })),
  outcomes: version.outcomes.map((outcome) => ({ id: outcome.id, label: toOutcomeLabel(outcome) })),
})
