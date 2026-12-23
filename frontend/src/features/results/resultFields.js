import { round2, validateAward } from './resultRules.js'

export const noteFields = [
  {
    name: 'reason',
    label: 'Note',
    type: 'textarea',
    maxLength: 500,
    hint: 'Shown in the status history.',
  },
]

const isCorrection = ({ decision, adjustmentType }) =>
  decision === 'approved' && adjustmentType === 'correction'

/** Fields of a moderator's decision on `result`. */
export const getModerationFields = ({ totalMarks, paperMaxMarks }) => [
  {
    name: 'decision',
    label: 'Decision',
    type: 'select',
    required: true,
    options: [
      { value: 'approved', label: 'Approve' },
      { value: 'revision_required', label: 'Request revision' },
      { value: 'rejected', label: 'Reject' },
    ],
    hint: 'A rejected result also goes back to the instructor for revision.',
    inputProps: { emptyLabel: 'Choose a decision' },
  },
  {
    name: 'adjustmentType',
    label: 'Total marks',
    type: 'select',
    required: true,
    visible: ({ decision }) => decision === 'approved',
    options: [
      { value: 'none', label: `Keep ${totalMarks}` },
      { value: 'correction', label: 'Correct the total' },
    ],
  },
  {
    name: 'marksAdjustment',
    label: 'Marks to add or take away',
    required: true,
    requiredText: 'Enter how many marks to add or take away.',
    visible: isCorrection,
    validate(text) {
      if (!/^[+-]?\d+(\.\d{1,2})?$/.test(text.trim())) {
        return 'Enter a number such as 2 or -1.5, with at most two decimal places.'
      }
      const total = round2(totalMarks + Number(text))
      if (Number(text) === 0) return 'Enter a number other than 0, or keep the total.'
      if (total < 0 || total > paperMaxMarks) {
        return `The new total would be ${total}. It must be from 0 to ${paperMaxMarks}.`
      }
      return undefined
    },
    hint: `Added to ${totalMarks} of ${paperMaxMarks}. Use a minus sign to take marks away.`,
  },
  {
    name: 'comments',
    label: 'Comments',
    type: 'textarea',
    // The API requires a reason unless the result is approved as it is.
    required: (values) =>
      ['revision_required', 'rejected'].includes(values.decision) || isCorrection(values),
    requiredText: 'Explain your decision.',
    maxLength: 2000,
    hint: 'Staff see these, the student does not. They are required unless you approve without a correction.',
  },
]

export const toModerationBody = ({ decision, adjustmentType, marksAdjustment, comments }) =>
  isCorrection({ decision, adjustmentType })
    ? { decision, adjustmentType, marksAdjustment: Number(marksAdjustment), comments }
    : { decision, comments }

export const getGraceFields = ({ totalMarks, paperMaxMarks }) => {
  const most = round2(paperMaxMarks - totalMarks)
  return [
    {
      name: 'requestedAdjustment',
      label: 'Marks to add',
      required: true,
      requiredText: 'Enter how many marks to add.',
      validate: (text) =>
        validateAward(text, Infinity) ??
        (Number(text) === 0
          ? 'Enter more than 0.'
          : Number(text) > most
            ? `At most ${most} can be added, up to the paper’s ${paperMaxMarks} marks.`
            : undefined),
      hint: `The total is now ${totalMarks} of ${paperMaxMarks}.`,
      inputProps: { inputMode: 'decimal' },
    },
    {
      name: 'reason',
      label: 'Reason',
      type: 'textarea',
      required: true,
      requiredText: 'Explain why these marks should be added.',
      maxLength: 1000,
    },
  ]
}

export const recheckingFields = [
  {
    name: 'reason',
    label: 'Reason',
    type: 'textarea',
    required: true,
    requiredText: 'Explain what should be checked again.',
    maxLength: 1000,
    hint: 'Say which question or part of the marking you think is wrong.',
  },
]

export const decisionFields = [
  {
    name: 'decision',
    label: 'Decision',
    type: 'select',
    required: true,
    options: [
      { value: 'approved', label: 'Approve' },
      { value: 'rejected', label: 'Reject' },
    ],
    inputProps: { emptyLabel: 'Choose a decision' },
  },
  {
    name: 'resolution',
    label: 'Explanation',
    type: 'textarea',
    required: ({ decision }) => decision === 'rejected',
    requiredText: 'Explain why the request is rejected.',
    maxLength: 1000,
    hint: 'The person who made the request sees this. It is required if you reject it.',
  },
]
