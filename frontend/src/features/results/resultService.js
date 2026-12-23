import apiClient from '../../services/apiClient.js'
import { fetchAllPages } from '../../services/fetchAllPages.js'
import { fetchOfferingInstructors, fetchRecords } from '../academic/academicService.js'
import { buildRows, getResultAccess } from './resultRules.js'

const RESULTS = '/results'
const GRADING = '/grading/sessions'
// Work on a whole class runs student by student on the server.
const SLOW = { timeout: 120_000 }

async function getData(path, params) {
  const response = await apiClient.get(path, { params })
  return response.data.data
}

async function getPage(path, params) {
  const response = await apiClient.get(path, { params })
  return { items: response.data.data, meta: response.data.meta }
}

async function post(path, body = {}, config) {
  const response = await apiClient.post(path, body, config)
  return response.data.data
}

/** The API names a locked result by the enrollment's id, which means nothing to the reader. */
async function withReadableErrors(request) {
  try {
    return await request
  } catch (error) {
    if (error.code === 'RESULT_LOCKED') {
      error.message =
        'This result has been submitted in the meantime, so its marks can no longer be changed. Reload the page to see it.'
    }
    throw error
  }
}

export const fetchPolicy = () => getData('/grading/policy')

export const fetchResults = (params) => getPage(RESULTS, params)
export const fetchMyResults = (params) => getPage(`${RESULTS}/me`, params)

/** The API accepts marks from administrators and the offering's own instructors. */
async function fetchCanGrade(courseOfferingId, user) {
  const { isAdministrator, isInstructor } = getResultAccess(user)
  if (isAdministrator || !isInstructor) return isAdministrator
  const instructors = await fetchOfferingInstructors(courseOfferingId)
  return instructors.some(({ id }) => id === user.id)
}

/** An exam, or null for a moderator, whose role may read its results but not the exam. */
async function fetchExamIfAllowed(examId, { canOpenExams, seesEveryResult }) {
  if (!canOpenExams) return null
  try {
    return await getData(`/exam-sessions/${examId}`)
  } catch (error) {
    if (error.code === 'FORBIDDEN' && seesEveryResult) return null
    throw error
  }
}

const fetchQuestions = (paperVersionId) => getData(`/papers/versions/${paperVersionId}/questions`)

/**
 * An exam's `questions`, `rows` (see buildRows) and `statistics`. Without access
 * to the exam itself, its details come from its first result, if it has any.
 */
export async function fetchGradebook(examId, user) {
  const access = getResultAccess(user)
  const [exam, results, marks] = await Promise.all([
    fetchExamIfAllowed(examId, access),
    fetchAllPages(fetchResults, { examSessionId: examId }),
    getData(`${GRADING}/${examId}/marks`),
  ])
  const source = exam ?? results[0]
  if (!source) return { exam: null, rows: [] }

  const { courseOfferingId, paperVersionId } = source
  const [questions, canGrade, statistics, enrollments, attendance] = await Promise.all([
    fetchQuestions(paperVersionId),
    fetchCanGrade(courseOfferingId, user),
    results.length > 0 ? getData(`${RESULTS}/sessions/${examId}/statistics`) : null,
    exam
      ? fetchAllPages((params) => fetchRecords('enrollments', params), { courseOfferingId })
      : [],
    exam
      ? fetchAllPages((params) => getPage(`/exam-sessions/${examId}/attendance`, params), {})
      : [],
  ])
  return {
    exam: exam ?? { ...source, id: examId, title: source.sessionTitle, status: null },
    questions,
    statistics,
    canGrade: canGrade && exam?.status !== 'cancelled',
    rows: buildRows({ enrollments, results, marks, attendance }),
  }
}

/** Saves all of { enrollmentId, paperQuestionId, marksAwarded }, or none of them. */
export const saveMarks = (examId, marks, reason) =>
  withReadableErrors(post(`${GRADING}/${examId}/marks/bulk`, { marks, reason }))

export const fetchMarkHistory = (markId) => getData(`/grading/marks/${markId}/history`)

/** Totals and grades every unfinished result, or only that of `enrollmentId`. */
export const calculateResults = (examId, { enrollmentId, reason } = {}) =>
  withReadableErrors(post(`${GRADING}/${examId}/calculate`, { enrollmentId, reason }, SLOW))

// ---- One result ----

async function fetchMarkedQuestions({ examSessionId, enrollmentId, paperVersionId }) {
  const [questions, marks] = await Promise.all([
    fetchQuestions(paperVersionId),
    getData(`${GRADING}/${examSessionId}/marks`, { enrollmentId }),
  ])
  return questions.map((question) => ({
    ...question,
    mark: marks.find(({ paperQuestionId }) => paperQuestionId === question.id) ?? null,
  }))
}

const fetchRequests = (path, resultId) =>
  fetchAllPages((params) => getPage(`${RESULTS}/${path}`, params), { resultId })

/**
 * A result with the grading `policy` and its rechecking requests. Staff also get
 * its question marks, reviews and history, which the API keeps from students.
 */
export async function fetchResult(id, user) {
  const access = getResultAccess(user)
  const [result, policy, rechecking] = await Promise.all([
    getData(`${RESULTS}/${id}`),
    fetchPolicy(),
    fetchRequests('rechecking-requests', id),
  ])
  const isOwn = result.studentUserId === user.id
  if (!access.seesEveryResult && !(access.isInstructor && !isOwn)) {
    return { ...result, policy, rechecking, isOwn, staff: null }
  }
  const [questions, moderations, history, grace, canGrade] = await Promise.all([
    fetchMarkedQuestions(result),
    getData(`${RESULTS}/${id}/moderations`),
    getData(`${RESULTS}/${id}/history`),
    access.canSeeGrace ? fetchRequests('grace-mark-requests', id) : null,
    fetchCanGrade(result.courseOfferingId, user),
  ])
  return {
    ...result,
    policy,
    rechecking,
    isOwn,
    staff: { questions, moderations, history, grace, canGrade },
  }
}

export const takeResultStep = (id, path, reason) => post(`${RESULTS}/${id}/${path}`, { reason })

/** Submits results one at a time, as the API does; a failure keeps the earlier ones. */
export async function submitResults(ids, reason) {
  for (const [index, id] of ids.entries()) {
    try {
      await takeResultStep(id, 'submit', reason)
    } catch (error) {
      if (index > 0) {
        error.message = `${index} of ${ids.length} were submitted before this problem: ${error.message}`
      }
      throw error
    }
  }
}

export const recordModeration = (id, body) => post(`${RESULTS}/${id}/moderations`, body)

/** Publishes every approved result of an exam. */
export const publishExamResults = (examId, reason) =>
  post(`${RESULTS}/sessions/${examId}/publish`, { reason }, SLOW)

// ---- Grace mark and rechecking requests, which work alike ----

const createRequestApi = (path) => {
  const base = `${RESULTS}/${path}`
  return {
    fetchPage: (params) => getPage(base, params),
    /** A request with its `history` and `result`. */
    async fetchOne(id) {
      const [request, history] = await Promise.all([
        getData(`${base}/${id}`),
        getData(`${base}/${id}/history`),
      ])
      return { ...request, history, result: await getData(`${RESULTS}/${request.resultId}`) }
    },
    create: (body) => post(base, body),
    act: (id, action, body) => post(`${base}/${id}/${action}`, body),
  }
}

export const graceApi = createRequestApi('grace-mark-requests')
export const recheckingApi = createRequestApi('rechecking-requests')

/** Marked questions of an approved request's result, for changing its marks. */
export const fetchQuestionsToRecheck = (result) => fetchMarkedQuestions(result)
