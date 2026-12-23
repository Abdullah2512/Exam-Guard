import apiClient from '../../services/apiClient.js'
import { fetchRecords } from '../academic/academicService.js'
import { getOptionLetter } from './questionRules.js'

const BASE = '/question-bank'
const versionPath = (versionId) => `questions/versions/${versionId}`

async function getData(path) {
  const response = await apiClient.get(`${BASE}/${path}`)
  return response.data.data
}

async function post(path, body) {
  const response = await apiClient.post(`${BASE}/${path}`, body)
  return response.data.data
}

const patch = (path, body) => apiClient.patch(`${BASE}/${path}`, body)
const remove = (path) => apiClient.delete(`${BASE}/${path}`)

// ---- Topics and learning outcomes: `resource` is "topics" or "outcomes" ----

export async function fetchCatalog(resource, params) {
  const response = await apiClient.get(`${BASE}/${resource}`, { params })
  return { items: response.data.data, meta: response.data.meta }
}

export const fetchCatalogItem = (resource, id) => getData(`${resource}/${id}`)
export const createCatalogItem = (resource, values) => post(resource, values)
export const updateCatalogItem = (resource, id, changes) => patch(`${resource}/${id}`, changes)
export const deleteCatalogItem = (resource, id) => remove(`${resource}/${id}`)

// ---- Questions ----

/**
 * Lists questions, each with its `versions` and its `latest` one or null. The API's list has
 * no question text, type, difficulty or marks, so each row's versions (newest
 * first) are requested too; keep `limit` small.
 */
export async function fetchQuestions(params) {
  const { items, meta } = await fetchCatalog('questions', params)
  const versions = await Promise.all(items.map(({ id }) => getData(`questions/${id}/versions`)))
  return {
    items: items.map((question, index) => ({
      ...question,
      versions: versions[index],
      latest: versions[index][0] ?? null,
    })),
    meta,
  }
}

export const fetchQuestionVersion = (id) => getData(versionPath(id))

/** A question with its `versions`, and the full `version` asked for or the latest. */
export async function fetchQuestion(id, versionNumber) {
  const question = await getData(`questions/${id}`)
  const chosen =
    question.versions.find((version) => version.versionNumber === versionNumber) ??
    question.versions[0]
  return { ...question, version: chosen ? await fetchQuestionVersion(chosen.id) : null }
}

export const fetchQuestionUsage = (id) => getData(`questions/${id}/usage`)
export const fetchSimilarQuestions = (versionId) => getData(`${versionPath(versionId)}/similar`)

/** Whether the user is assigned to an offering of the course, which lets them author for it. */
export async function fetchTeachesCourse(courseId, userId) {
  const offerings = await fetchRecords('course-offerings', { courseId, limit: 100 })
  const instructors = await Promise.all(
    offerings.items.map(({ id }) => fetchInstructorIds(id)),
  )
  return instructors.flat().includes(userId)
}

async function fetchInstructorIds(offeringId) {
  const response = await apiClient.get(`/academics/course-offerings/${offeringId}/instructors`)
  return response.data.data.map(({ instructorUserId }) => instructorUserId)
}

const toContent = (values) => ({
  questionType: values.questionType,
  difficulty: values.difficulty,
  prompt: values.prompt,
  answerKey: values.answerKey,
  markingGuidance: values.markingGuidance,
  defaultMarks: Number(values.defaultMarks),
})

const toOptions = (options = []) =>
  options.map(({ text, isCorrect }, index) => ({
    optionLabel: getOptionLetter(index),
    optionText: text.trim(),
    isCorrect,
  }))

const getIds = (records) => records.map(({ id }) => id)

const toVersion = (values) => ({
  ...toContent(values),
  options: toOptions(values.options),
  topicIds: getIds(values.topics),
  outcomeIds: getIds(values.outcomes),
})

export const createQuestion = (values) =>
  post('questions', { courseId: values.courseId, ...toVersion(values) })

export const createQuestionVersion = (questionId, values) =>
  post(`questions/${questionId}/versions`, toVersion(values))

export const updateQuestionStatus = (id, status) => patch(`questions/${id}`, { status })
export const updateVersionStatus = (id, status) => patch(`${versionPath(id)}/status`, { status })
export const deleteQuestionVersion = (id) => remove(versionPath(id))

async function saveLinks(path, key, current, wanted) {
  for (const id of current.filter((item) => !wanted.includes(item))) await remove(`${path}/${id}`)
  for (const id of wanted.filter((item) => !current.includes(item))) await post(path, { [key]: id })
}

/**
 * Saves an edited version. The API takes its content, options, topics and
 * outcomes in separate requests, so a failure can leave part of it saved.
 * Comparing with what is stored now makes trying again finish the rest.
 */
export async function saveQuestionVersion(versionId, values) {
  const path = versionPath(versionId)
  const stored = await getData(path)

  const changes = Object.fromEntries(
    Object.entries(toContent(values)).filter(([name, value]) => value !== (stored[name] ?? '')),
  )
  if (Object.keys(changes).length > 0) await patch(path, changes)

  const options = toOptions(values.options)
  for (const option of stored.options) {
    if (!options.some(({ optionLabel }) => optionLabel === option.optionLabel)) {
      await remove(`${path}/options/${option.id}`)
    }
  }
  for (const option of options) {
    const existing = stored.options.find(({ optionLabel }) => optionLabel === option.optionLabel)
    if (!existing) {
      await post(`${path}/options`, option)
    } else if (
      existing.optionText !== option.optionText ||
      existing.isCorrect !== option.isCorrect
    ) {
      await patch(`${path}/options/${existing.id}`, option)
    }
  }

  await saveLinks(`${path}/topics`, 'topicId', getIds(stored.topics), getIds(values.topics))
  await saveLinks(`${path}/outcomes`, 'outcomeId', getIds(stored.outcomes), getIds(values.outcomes))
}
