import { endOfDay, startOfDay } from '../../lib/dayRange.js'
import { formatDay } from '../../lib/format.js'
import apiClient from '../../services/apiClient.js'
import { fetchAllPages } from '../../services/fetchAllPages.js'
import { getExamAccess } from '../exams/examRules.js'
import { fetchExams } from '../exams/examService.js'
import { getResultAccess } from '../results/resultRules.js'
import { fetchPolicy, fetchResults } from '../results/resultService.js'

const getParams = ({ from, to, ...filters }) => ({
  ...filters,
  from: from && startOfDay(from),
  to: to && endOfDay(to),
})

/** The server records every call in the audit log, so call this only on request. */
export async function fetchReport({ endpoint }, filters) {
  const response = await apiClient.get(`/reports/${endpoint}`, { params: getParams(filters) })
  return response.data.data
}

/** Saves the CSV file the server makes of a report. */
export async function downloadReport({ endpoint, fileName }, filters) {
  const { data } = await apiClient.get(`/reports/${endpoint}`, {
    params: { ...getParams(filters), format: 'csv' },
    responseType: 'text',
  })
  // The byte order mark makes Excel read the file as UTF-8.
  const url = URL.createObjectURL(new Blob(['\ufeff', data], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** An exam's statistics with its `grades` in the policy's order, best first. */
export async function fetchExamStatistics(examId) {
  const [response, policy] = await Promise.all([
    apiClient.get(`/results/sessions/${examId}/statistics`),
    fetchPolicy(),
  ])
  const statistics = response.data.data
  const known = policy.boundaries.map(({ grade }) => grade)
  const others = Object.keys(statistics.gradeDistribution).filter((grade) => !known.includes(grade))
  return {
    ...statistics,
    grades: [...known, ...others].map((grade) => ({
      label: grade === 'UNGRADED' ? 'No grade' : grade,
      value: statistics.gradeDistribution[grade] ?? 0,
    })),
  }
}

const examLookup = {
  fetchPage: fetchExams,
  async fetchOne(id) {
    const response = await apiClient.get(`/exam-sessions/${id}`)
    return response.data.data
  },
  toOption: ({ id, title, courseCode, sectionCode, startsAt }) => ({
    id,
    label: title,
    detail: `${courseCode}, section ${sectionCode}, ${formatDay(startsAt)}`,
  }),
}

/** Exams that have results, for roles whose own exam list would leave some out. */
function createResultExamLookup() {
  let loading = null
  const load = () => {
    loading ??= fetchAllPages(fetchResults, {})
      .then((results) => [
        ...new Map(
          results.map(({ examSessionId, sessionTitle, courseCode }) => [
            examSessionId,
            { id: examSessionId, label: sessionTitle, detail: courseCode },
          ]),
        ).values(),
      ])
      .catch((error) => {
        loading = null // Let the next opening try again.
        throw error
      })
    return loading
  }
  return {
    async fetchPage({ search = '' }) {
      const words = search.toLowerCase().split(/\s+/)
      const items = (await load()).filter(({ label, detail }) =>
        words.every((word) => `${label} ${detail}`.toLowerCase().includes(word)),
      )
      return { items, meta: { total: items.length } }
    },
    async fetchOne(id) {
      const exam = (await load()).find((item) => item.id === id)
      if (!exam) throw new Error('No such exam')
      return exam
    },
    toOption: (exam) => exam,
  }
}

/**
 * The API does not let moderators list exams, and lists only invigilated ones
 * to an instructor who also invigilates. Both can read results.
 */
export function createExamLookup(user) {
  const { scope } = getExamAccess(user)
  const listsEveryExam =
    scope === 'all' || (scope === 'taught' && !getResultAccess(user).seesEveryResult)
  return { lookup: listsEveryExam ? examLookup : createResultExamLookup(), listsEveryExam }
}
