import RecordTabs from '../../components/records/RecordTabs.jsx'
import { outcomes, topics } from '../../features/question-bank/catalogs.js'
import { QUESTION_BANK_PATH } from '../../features/question-bank/questionRules.js'

const tabs = [
  { label: 'Questions', path: QUESTION_BANK_PATH, end: true },
  ...[topics, outcomes].map(({ label, resource }) => ({
    label,
    path: `${QUESTION_BANK_PATH}/${resource}`,
  })),
]

export default function QuestionBankTabs() {
  return <RecordTabs label="Question bank" tabs={tabs} />
}
