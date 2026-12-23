import apiClient from '../../services/apiClient.js'
import { fetchRecord } from '../academic/academicService.js'
import { fetchPapers } from '../papers/paperService.js'

const PAGE_SIZE = 10
// The database accepts only these versions for an exam.
const USABLE_STATUSES = ['approved', 'released']

async function getData(path) {
  const response = await apiClient.get(path)
  return response.data.data
}

/**
 * Paper versions an exam can use, for a `courseId`, or for the course of a
 * `courseOfferingId`. `id` is the version's, as exams refer to versions.
 */
export const paperVersionLookup = {
  async fetchPage({ courseId, courseOfferingId, search }) {
    const course = courseId ?? (await fetchRecord('course-offerings', courseOfferingId)).courseId
    // The API filters by one status at a time, and a paper can match both.
    const pages = await Promise.all(
      USABLE_STATUSES.map((status) =>
        fetchPapers({ courseId: course, status, search, limit: PAGE_SIZE }),
      ),
    )
    const paperIds = new Set(pages.flatMap(({ items }) => items.map(({ id }) => id)))
    const papers = await Promise.all([...paperIds].map((id) => getData(`/papers/${id}`)))
    const items = papers.flatMap(({ title, versions }) =>
      versions
        .filter(({ status }) => USABLE_STATUSES.includes(status))
        .map((version) => ({ ...version, paperTitle: title })),
    )
    const unread = pages.reduce((sum, page) => sum + page.meta.total - page.items.length, 0)
    return { items, meta: { total: items.length + unread } }
  },
  fetchOne: (id) => getData(`/papers/versions/${id}`),
  toOption: ({ id, paperTitle, versionNumber, status, questionCount, totalMarks }) => ({
    id,
    label: `${paperTitle}, version ${versionNumber}`,
    detail: [
      status.charAt(0).toUpperCase() + status.slice(1),
      questionCount === undefined
        ? null
        : `${questionCount} ${questionCount === 1 ? 'question' : 'questions'}`,
      totalMarks === undefined ? null : `${totalMarks} marks`,
    ]
      .filter(Boolean)
      .join(', '),
  }),
}

export const activeRoomLookup = {
  async fetchPage(params) {
    const response = await apiClient.get('/rooms', { params: { ...params, status: 'active' } })
    return { items: response.data.data, meta: response.data.meta }
  },
  fetchOne: (id) => getData(`/rooms/${id}`),
  toOption: ({ id, roomCode, name, building, capacity }) => ({
    id,
    label: `${roomCode} ${name}`,
    detail: [building, `capacity ${capacity}`].filter(Boolean).join(', '),
  }),
}
