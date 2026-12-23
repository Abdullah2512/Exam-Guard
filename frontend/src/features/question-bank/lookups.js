import { fetchRecord, fetchRecords } from '../academic/academicService.js'
import { courseLookup } from '../academic/lookups.js'
import { fetchCatalog, fetchCatalogItem } from './questionBankService.js'
import { getQuestionBankAccess } from './questionRules.js'

export const topicLookup = {
  fetchPage: (params) => fetchCatalog('topics', params),
  fetchOne: (id) => fetchCatalogItem('topics', id),
  toOption: (topic) => ({ id: topic.id, label: topic.name, detail: topic.courseCode }),
}

export const toOutcomeLabel = ({ outcomeCode, description }) => `${outcomeCode}: ${description}`

export const outcomeLookup = {
  fetchPage: (params) => fetchCatalog('outcomes', params),
  fetchOne: (id) => fetchCatalogItem('outcomes', id),
  toOption: (outcome) => ({
    id: outcome.id,
    label: toOutcomeLabel(outcome),
    detail: outcome.courseCode,
  }),
}

/**
 * The courses an instructor teaches. The API scopes offerings, not courses, to
 * the instructor, and a course taught to several sections has several.
 */
const taughtCourseLookup = {
  async fetchPage(params) {
    const { items } = await fetchRecords('course-offerings', { ...params, limit: 100 })
    const courses = new Map(
      items.map(({ courseId, courseCode, courseTitle }) => [
        courseId,
        { id: courseId, courseCode, title: courseTitle },
      ]),
    )
    return { items: [...courses.values()], meta: { total: courses.size } }
  },
  fetchOne: (id) => fetchRecord('courses', id),
  toOption: (course) => ({ id: course.id, label: `${course.courseCode} ${course.title}` }),
}

/** Courses to filter by: those whose questions, topics or outcomes the user sees. */
export function getFilterCourseLookup(user) {
  const { seesEveryQuestion } = getQuestionBankAccess(user)
  return seesEveryQuestion ? courseLookup : taughtCourseLookup
}

/** The course field of a create form, offering what the user can author for. */
export function getCourseField(user) {
  const { isAdministrator, seesUntaughtCourses } = getQuestionBankAccess(user)
  return {
    name: 'courseId',
    label: 'Course',
    type: 'record',
    required: true,
    lookup: isAdministrator ? courseLookup : taughtCourseLookup,
    hint: seesUntaughtCourses
      ? 'Choose a course you teach. Your other roles list more courses here, but adding to those is refused.'
      : undefined,
    emptyText: isAdministrator
      ? 'No matching courses. Create the course first.'
      : 'No matching courses. An administrator assigns instructors to courses.',
  }
}
