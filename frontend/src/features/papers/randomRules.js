import { validateMarks } from '../question-bank/marks.js'

export const MAX_RULES = 20

let lastKey = 0
/** `key` only tells the rows of the form apart. */
export const createRule = () => ({
  key: (lastKey += 1),
  count: '',
  topicId: '',
  difficulty: '',
  questionType: '',
  maxMarks: '',
})

export function validateRules(rules) {
  for (const [index, { count, maxMarks }] of rules.entries()) {
    const number = Number(count)
    if (!Number.isInteger(number) || number < 1 || number > 50) {
      return `Rule ${index + 1}: enter a number of questions from 1 to 50.`
    }
    const marksError = maxMarks.trim() && validateMarks(maxMarks)
    if (marksError) return `Rule ${index + 1}, marks: ${marksError}`
  }
  return undefined
}

/** Leaves out what was not chosen, which the API takes to mean "any". */
export const toRuleBody = ({ count, topicId, difficulty, questionType, maxMarks }) => ({
  count: Number(count),
  ...(topicId && { topicId }),
  ...(difficulty && { difficulty }),
  ...(questionType && { questionType }),
  ...(maxMarks.trim() && { maxMarks: Number(maxMarks) }),
})
