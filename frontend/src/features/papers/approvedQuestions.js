import { fetchQuestions } from '../question-bank/questionBankService.js'
import { DIFFICULTIES, getLabel, QUESTION_TYPES } from '../question-bank/questionRules.js'

const PAGE_SIZE = 10
const LABEL_LENGTH = 140

const shorten = (text) =>
  text.length > LABEL_LENGTH ? `${text.slice(0, LABEL_LENGTH).trimEnd()}...` : text

/**
 * Lookup of a course's approved question versions, the only ones the database
 * accepts in a paper, without those in `usedIds`.
 */
export function createApprovedQuestionLookup(courseId, usedIds) {
  return {
    async fetchPage({ search }) {
      const items = []
      let page = 0
      let meta
      // A page can hold only used questions, so read on until there are enough.
      do {
        page += 1
        const result = await fetchQuestions({
          courseId,
          search,
          status: 'active',
          versionStatus: 'approved',
          page,
          limit: PAGE_SIZE,
        })
        meta = result.meta
        items.push(
          ...result.items
            .flatMap(({ versions }) => versions)
            .filter(({ id, status }) => status === 'approved' && !usedIds.includes(id)),
        )
      } while (items.length < PAGE_SIZE && page < meta.totalPages)

      const unread = Math.max(0, meta.total - page * PAGE_SIZE)
      return { items, meta: { total: items.length + unread } }
    },
    toOption: (version) => ({
      id: version.id,
      label: shorten(version.prompt),
      detail: [
        getLabel(QUESTION_TYPES, version.questionType),
        getLabel(DIFFICULTIES, version.difficulty),
        `${version.defaultMarks} marks`,
        `version ${version.versionNumber}`,
      ].join(', '),
      marks: String(version.defaultMarks),
    }),
  }
}
