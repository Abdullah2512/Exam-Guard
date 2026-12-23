import { getOptionLetter } from '../question-bank/questionRules.js'

export const SETS = [
  { value: '', label: 'Original order' },
  ...['A', 'B', 'C', 'D'].map((letter) => ({ value: letter, label: `Set ${letter}` })),
]

/** A repeatable source of numbers from 0 to 1 (FNV-1a hash into mulberry32). */
function createRandom(seed) {
  let state = 2166136261
  for (const character of seed) state = Math.imul(state ^ character.charCodeAt(0), 16777619)
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle(items, random) {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

/**
 * The questions of a paper version as one set prints them. A set is not stored:
 * the version's id and the set's letter always give the same order, so a paper
 * and its answer key match whenever they are printed.
 */
export function getSetQuestions({ id, questions }, set) {
  if (!set) return questions
  const random = createRandom(`${id}:${set}`)
  return shuffle(questions, random).map((question) => ({
    ...question,
    options: shuffle(question.options, random).map((option, index) => ({
      ...option,
      optionLabel: getOptionLetter(index),
    })),
  }))
}
