import { offeringLookup } from '../academic/lookups.js'
import { activeRoomLookup, paperVersionLookup } from './examLookups.js'
import { formatDuration, fromTimeValues } from './examTime.js'

const titleField = { name: 'title', label: 'Title', required: true, maxLength: 200 }

const offeringField = {
  name: 'courseOfferingId',
  label: 'Course offering',
  type: 'record',
  required: true,
  lookup: offeringLookup,
  resets: ['paperVersionId'],
  hint: 'It cannot be changed later. Cancelled offerings are refused.',
  emptyText: 'No matching course offerings.',
}

const paperField = {
  name: 'paperVersionId',
  label: 'Exam paper',
  type: 'record',
  required: true,
  lookup: paperVersionLookup,
  hint: 'Only approved and released versions for this course are listed.',
  emptyText: 'This course has no matching approved paper.',
}

function getStartHint(values) {
  const { start } = fromTimeValues(values)
  return start && start < new Date() ? 'This time has already passed.' : undefined
}

function getEndHint(values) {
  const { start, end } = fromTimeValues(values)
  return start && end > start ? `Duration: ${formatDuration(start, end)}` : undefined
}

const timeFields = [
  { name: 'date', label: 'Date', type: 'date', required: true },
  {
    name: 'startTime',
    label: 'Start time',
    type: 'time',
    required: true,
    hint: getStartHint,
  },
  {
    name: 'endTime',
    label: 'End time',
    type: 'time',
    required: true,
    hint: getEndHint,
    validate(_, values) {
      const { start, end } = fromTimeValues(values)
      return start && end <= start ? 'The exam must end after it starts.' : undefined
    },
  },
  {
    name: 'endDate',
    label: 'End date',
    type: 'date',
    hint: 'Only needed when the exam ends on a later day.',
  },
]

export const noteField = {
  name: 'reason',
  label: 'Note',
  type: 'textarea',
  maxLength: 500,
  hint: 'Shown in the exam history.',
}

export const createFields = [
  offeringField,
  {
    ...paperField,
    waitFor: ({ courseOfferingId }) =>
      courseOfferingId ? undefined : 'Choose the course offering first.',
    params: ({ courseOfferingId }) => ({ courseOfferingId }),
  },
  titleField,
  ...timeFields,
  noteField,
]

export const getEditFields = ({ courseId }) => [
  titleField,
  { ...paperField, params: () => ({ courseId }) },
  ...timeFields,
  noteField,
]

export const roomFields = [
  {
    name: 'roomId',
    label: 'Room',
    type: 'record',
    required: true,
    lookup: activeRoomLookup,
    hint: 'Only active rooms are listed. A room in use by another exam at this time is refused.',
    emptyText: 'No matching active rooms.',
  },
  noteField,
]

export const timeZoneNote = `Times are in your time zone (${Intl.DateTimeFormat().resolvedOptions().timeZone}).`

/** Turns the create form's values into the API's request body. */
export function toExamBody(values) {
  const { courseOfferingId, paperVersionId, title, reason } = values
  const { start, end } = fromTimeValues(values)
  return {
    courseOfferingId,
    paperVersionId,
    title,
    reason,
    startsAt: start.toISOString(),
    endsAt: end.toISOString(),
  }
}

/** The same for the edit form, with only what was edited. */
export function toExamChanges(values, changes) {
  const isEdited = (...names) => names.some((name) => name in changes)
  const { start, end } = fromTimeValues(values)
  const body = {}
  if (isEdited('title')) body.title = values.title
  if (isEdited('paperVersionId')) body.paperVersionId = values.paperVersionId
  if (isEdited('date', 'startTime')) body.startsAt = start.toISOString()
  if (isEdited('date', 'endTime', 'endDate')) body.endsAt = end.toISOString()
  if (Object.keys(body).length === 0) {
    throw new Error('A note alone cannot be saved. Change the title, paper or time as well.')
  }
  return { ...body, reason: values.reason }
}
