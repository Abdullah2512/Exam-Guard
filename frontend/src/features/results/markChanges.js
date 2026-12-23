import { validateAward } from './resultRules.js'

const MAX_REASON = 500

export const getStored = ({ mark }) => (mark ? String(mark.marksAwarded) : '')
export const isChanged = (question, change) =>
  Boolean(change) &&
  change.marks.trim() !== '' &&
  (!question.mark || Number(change.marks) !== question.mark.marksAwarded)

export function getChangeError(question, change) {
  if (!change || change.marks === getStored(question)) return undefined
  if (change.marks.trim() === '') return 'A mark cannot be removed. Enter 0 instead.'
  const error = validateAward(change.marks, question.maxMarks)
  if (error || !isChanged(question, change)) return error
  if (!change.reason.trim()) return 'Give a reason for the new mark.'
  return change.reason.trim().length > MAX_REASON ? `Use ${MAX_REASON} characters or fewer.` : undefined
}

export const validateMarkChanges = (questions) => (changes) =>
  questions.some((question) => getChangeError(question, changes[question.id]))
    ? 'Correct the marks shown in red.'
    : undefined

/** The API's `markUpdates` for the questions whose mark is different. */
export const toMarkUpdates = (questions, changes) =>
  questions
    .filter((question) => isChanged(question, changes[question.id]))
    .map(({ id }) => ({
      paperQuestionId: id,
      marksAwarded: Number(changes[id].marks),
      reason: changes[id].reason.trim(),
    }))
