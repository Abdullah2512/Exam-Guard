import { Plus } from 'lucide-react'
import RecordPicker from '../../components/form/RecordPicker.jsx'
import SelectField from '../../components/form/SelectField.jsx'
import Button from '../../components/ui/Button.jsx'
import FieldMessage from '../../components/ui/FieldMessage.jsx'
import TextField from '../../components/ui/TextField.jsx'
import { topicLookup } from '../question-bank/lookups.js'
import { DIFFICULTIES, QUESTION_TYPES } from '../question-bank/questionRules.js'
import { createRule, MAX_RULES } from './randomRules.js'

/** Form control for the paper's blueprint: which kinds of questions, and how many of each. */
export default function RandomRulesField({ value, onChange, error, hint, topicParams }) {
  const update = (key, changes) =>
    onChange(value.map((rule) => (rule.key === key ? { ...rule, ...changes } : rule)))

  return (
    <div className="space-y-4">
      {value.map((rule, index) => (
        <fieldset key={rule.key} className="border p-4">
          <legend className="px-1 font-medium">Rule {index + 1}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Number of questions"
              inputMode="numeric"
              value={rule.count}
              onChange={(event) => update(rule.key, { count: event.target.value })}
            />
            <TextField
              label="Marks for each"
              inputMode="decimal"
              placeholder="Each question’s own"
              value={rule.maxMarks}
              onChange={(event) => update(rule.key, { maxMarks: event.target.value })}
            />
            <SelectField
              label="Difficulty"
              emptyLabel="Any"
              options={DIFFICULTIES}
              value={rule.difficulty}
              onChange={(event) => update(rule.key, { difficulty: event.target.value })}
            />
            <SelectField
              label="Question type"
              emptyLabel="Any"
              options={QUESTION_TYPES}
              value={rule.questionType}
              onChange={(event) => update(rule.key, { questionType: event.target.value })}
            />
            <div className="sm:col-span-2">
              <RecordPicker
                label="Topic"
                placeholder="Any"
                lookup={topicLookup}
                params={topicParams}
                value={rule.topicId}
                clearable
                emptyText="No matching topics in this course."
                onChange={(topicId) => update(rule.key, { topicId })}
              />
            </div>
          </div>
          {value.length > 1 && (
            <button
              type="button"
              aria-label={`Remove rule ${index + 1}`}
              onClick={() => onChange(value.filter(({ key }) => key !== rule.key))}
              className="mt-3 min-h-10 font-medium text-danger hover:underline"
            >
              Remove rule
            </button>
          )}
        </fieldset>
      ))}
      <FieldMessage error={error} hint={hint} />
      {value.length < MAX_RULES && (
        <Button variant="secondary" onClick={() => onChange([...value, createRule()])}>
          <Plus className="size-4" aria-hidden="true" />
          Add rule
        </Button>
      )}
    </div>
  )
}
