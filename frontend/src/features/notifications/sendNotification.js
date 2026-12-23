import apiClient from '../../services/apiClient.js'
import { fetchAllPages } from '../../services/fetchAllPages.js'
import { fetchOfferingInstructors, fetchRecords } from '../academic/academicService.js'
import { examLookup } from '../exams/examLookups.js'
import { fetchExamInvigilators } from '../invigilation/invigilationService.js'
import { NOTIFICATION_TYPES } from './notificationService.js'

const MAX_RECIPIENTS = 500 // The most the API accepts in one request.

/** How to find the user ids of each group an exam concerns. */
const groups = {
  students: async ({ courseOfferingId }) => {
    const enrollments = await fetchAllPages((params) => fetchRecords('enrollments', params), {
      courseOfferingId,
      status: 'enrolled',
    })
    return enrollments.map(({ studentUserId }) => studentUserId)
  },
  instructors: async ({ courseOfferingId }) =>
    (await fetchOfferingInstructors(courseOfferingId)).map(({ instructorUserId }) => instructorUserId),
  invigilators: async ({ id }) =>
    (await fetchExamInvigilators(id))
      .filter(({ assignmentStatus }) => assignmentStatus !== 'cancelled')
      .map(({ invigilatorUserId }) => invigilatorUserId),
}

export const sendFields = [
  {
    name: 'examSessionId',
    label: 'Exam',
    type: 'record',
    required: true,
    lookup: examLookup,
    emptyText: 'No matching exams.',
  },
  {
    name: 'groups',
    label: 'Send to',
    type: 'checkboxes',
    required: true,
    options: [
      { value: 'students', label: 'Enrolled students' },
      { value: 'instructors', label: 'Instructors' },
      { value: 'invigilators', label: 'Invigilators' },
    ],
  },
  {
    name: 'notificationType',
    label: 'Type',
    type: 'select',
    required: true,
    options: NOTIFICATION_TYPES,
  },
  { name: 'title', label: 'Title', required: true, maxLength: 200 },
  { name: 'message', label: 'Message', type: 'textarea', required: true, maxLength: 2000 },
]

/**
 * Sends a message about an exam and resolves to the number of recipients. The
 * same `key` never reaches anyone twice, so trying again after a failure is safe.
 */
export async function sendToExamGroups({ examSessionId, groups: names, ...content }, key) {
  const exam = await examLookup.fetchOne(examSessionId)
  const found = await Promise.all(names.map((name) => groups[name](exam)))
  const recipients = [...new Set(found.flat())]
  if (recipients.length === 0) throw new Error('Nobody is in the chosen groups for this exam.')

  for (let start = 0; start < recipients.length; start += MAX_RECIPIENTS) {
    await apiClient.post('/notifications/bulk', {
      ...content,
      recipientUserIds: recipients.slice(start, start + MAX_RECIPIENTS),
      referenceType: 'exam_session',
      referenceId: examSessionId,
      deduplicationKey: key,
    })
  }
  return recipients.length
}
