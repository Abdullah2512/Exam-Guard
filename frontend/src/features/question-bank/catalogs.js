/**
 * What questions are tagged with. `fields` exclude the course, which can only
 * be chosen on creation.
 */
export const topics = {
  resource: 'topics',
  label: 'Topics',
  noun: 'topic',
  searchLabel: 'Search by topic or course code',
  duplicateText: 'This course already has a topic with this name.',
  fields: [{ name: 'name', label: 'Name', required: true, maxLength: 150 }],
  getName: (topic) => topic.name,
  getDetail: () => null,
}

export const outcomes = {
  resource: 'outcomes',
  label: 'Learning outcomes',
  noun: 'learning outcome',
  searchLabel: 'Search by code or description',
  duplicateText: 'This course already has a learning outcome with this code.',
  fields: [
    {
      name: 'outcomeCode',
      label: 'Outcome code',
      required: true,
      maxLength: 32,
      hint: 'Saved in capital letters.',
    },
    { name: 'description', label: 'Description', type: 'textarea', required: true, maxLength: 1000 },
  ],
  getName: (outcome) => outcome.outcomeCode,
  getDetail: (outcome) => outcome.description,
}
