import { validateMarks } from '../question-bank/marks.js'
import { DECISIONS } from './paperRules.js'

export const titleField = { name: 'title', label: 'Title', required: true, maxLength: 200 }

export const noteFields = [
  {
    name: 'reason',
    label: 'Note',
    type: 'textarea',
    maxLength: 1000,
    hint: 'Shown in the status history.',
  },
]

export const reviewFields = [
  {
    name: 'decision',
    label: 'Decision',
    type: 'select',
    required: true,
    options: DECISIONS,
    inputProps: { emptyLabel: 'Choose a decision' },
  },
  {
    name: 'comments',
    label: 'Comments',
    type: 'textarea',
    // The API requires a reason unless the paper is approved.
    required: ({ decision }) => decision === 'revision_required' || decision === 'rejected',
    requiredText: 'Explain your decision to the author.',
    maxLength: 2000,
    hint: 'The author sees these. They are required unless you approve the paper.',
  },
]

/** Asks what a new version starts from: `version`'s questions, or nothing. */
export const getSourceFields = (version) => [
  {
    name: 'source',
    label: 'Start with',
    type: 'select',
    required: true,
    options: [
      { value: 'copy', label: `The questions and marks of version ${version.versionNumber}` },
      { value: 'empty', label: 'No questions' },
    ],
  },
]

/** Checks the marks of the questions chosen in SelectedQuestionsField. */
export function validateSelectedQuestions(questions) {
  const errors = questions.map(({ marks }) => validateMarks(marks))
  const index = errors.findIndex(Boolean)
  return index < 0 ? undefined : `Marks for question ${index + 1}: ${errors[index]}`
}
