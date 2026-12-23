import apiClient from '../../services/apiClient.js'

const BASE = '/papers'

async function getData(path) {
  const response = await apiClient.get(`${BASE}/${path}`)
  return response.data.data
}

async function post(path, body) {
  const response = await apiClient.post(`${BASE}${path}`, body)
  return response.data.data
}

const questionsPath = (versionId) => `/versions/${versionId}/questions`

export async function fetchPapers(params) {
  const response = await apiClient.get(BASE, { params })
  return { items: response.data.data, meta: response.data.meta }
}

/**
 * A paper with its `versions`, and the `version` asked for or the latest, with
 * its questions, moderation reviews and status history.
 */
export async function fetchPaper(id, versionNumber) {
  const paper = await getData(id)
  const chosen =
    paper.versions.find((version) => version.versionNumber === versionNumber) ?? paper.versions[0]
  if (!chosen) return { ...paper, version: null }

  const path = `versions/${chosen.id}`
  const [version, reviews, history] = await Promise.all([
    getData(path),
    getData(`${path}/reviews`),
    getData(`${path}/history`),
  ])
  return { ...paper, version: { ...version, reviews, history } }
}

export const createPaper = ({ courseId, title }) => post('', { courseId, title })
export const renamePaper = (id, title) => apiClient.patch(`${BASE}/${id}`, { title })

// ---- Questions of a version ----

const addQuestion = (versionId, questionVersionId, displayOrder, maxMarks) =>
  post(questionsPath(versionId), { questionVersionId, displayOrder, maxMarks })

const updateQuestion = (versionId, id, changes) =>
  apiClient.patch(`${BASE}${questionsPath(versionId)}/${id}`, changes)

/**
 * Adds questions after the existing ones: { id: question version id, marks }.
 * The API takes one at a time, so trying again skips any already added.
 */
export async function addPaperQuestions(versionId, selected) {
  const stored = await getData(`versions/${versionId}/questions`)
  let order = Math.max(0, ...stored.map(({ displayOrder }) => displayOrder))
  for (const { id, marks } of selected) {
    if (!stored.some(({ questionVersionId }) => questionVersionId === id)) {
      order += 1
      await addQuestion(versionId, id, order, Number(marks))
    }
  }
}

/** Adds what all the rules ask for, or nothing. */
export const addRandomQuestions = (versionId, rules) =>
  post(`/versions/${versionId}/random-questions`, { rules })

/** The server records every call in the audit log, as it holds the whole paper. */
export const fetchPrintablePaper = (versionId) => getData(`versions/${versionId}/print`)

export const updateMarks = (versionId, id, marks) =>
  updateQuestion(versionId, id, { maxMarks: Number(marks) })

export const removePaperQuestion = (versionId, id) =>
  apiClient.delete(`${BASE}${questionsPath(versionId)}/${id}`)

/**
 * Swaps the places of two questions. No two may share a place even briefly, so
 * one waits behind the last question. A failure can only leave a wrong order.
 */
export async function swapPaperQuestions(versionId, first, second, questions) {
  const spare = Math.max(...questions.map(({ displayOrder }) => displayOrder)) + 1
  await updateQuestion(versionId, first.id, { displayOrder: spare })
  await updateQuestion(versionId, second.id, { displayOrder: first.displayOrder })
  await updateQuestion(versionId, first.id, { displayOrder: second.displayOrder })
}

/**
 * Creates a version and copies `questions` into it, as the API always starts
 * one empty. Resolves to the questions it could not copy, each with a `reason`;
 * a question version archived since then is refused, for example.
 */
export async function createPaperVersion(paperId, questions) {
  const version = await post(`/${paperId}/versions`)
  const failed = []
  for (const [index, question] of questions.entries()) {
    try {
      await addQuestion(version.id, question.questionVersionId, index + 1, question.maxMarks)
    } catch (error) {
      failed.push({ ...question, reason: error.message })
    }
  }
  return failed
}

// ---- Workflow ----

export const takeStep = (versionId, path, reason) => post(`/versions/${versionId}/${path}`, { reason })

export const recordReview = (versionId, { decision, comments }) =>
  post(`/versions/${versionId}/reviews`, { decision, comments })
