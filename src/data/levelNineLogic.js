import { COLORS } from './levelEightLogic.js'

export const LEVEL_NINE_ROUNDS = [
  {
    instruction: '글자가 “파랑”인 신호를 선택하세요.',
    feedbackType: 'word',
    conditions: [
      { field: 'wordColorId', operator: 'equals', value: 'blue' },
    ],
    options: [
      { wordColorId: 'red', inkColorId: 'blue', position: { x: 0.2, y: 0.22 } },
      { wordColorId: 'blue', inkColorId: 'green', position: { x: 0.72, y: 0.2 } },
      { wordColorId: 'green', inkColorId: 'yellow', position: { x: 0.22, y: 0.7 } },
      { wordColorId: 'yellow', inkColorId: 'red', position: { x: 0.72, y: 0.72 } },
    ],
  },
  {
    instruction: '표시 색이 “초록”인 신호를 선택하세요.',
    feedbackType: 'ink',
    conditions: [
      { field: 'inkColorId', operator: 'equals', value: 'green' },
    ],
    options: [
      { wordColorId: 'green', inkColorId: 'yellow', position: { x: 0.72, y: 0.22 } },
      { wordColorId: 'red', inkColorId: 'green', position: { x: 0.2, y: 0.2 } },
      { wordColorId: 'yellow', inkColorId: 'blue', position: { x: 0.7, y: 0.7 } },
      { wordColorId: 'blue', inkColorId: 'red', position: { x: 0.22, y: 0.72 } },
    ],
  },
  {
    instruction: '글자가 “노랑”이 아니면서 표시 색이 “빨강”인 신호를 선택하세요.',
    feedbackType: 'compound',
    conditions: [
      { field: 'wordColorId', operator: 'not-equals', value: 'yellow' },
      { field: 'inkColorId', operator: 'equals', value: 'red' },
    ],
    options: [
      { wordColorId: 'yellow', inkColorId: 'red', position: { x: 0.2, y: 0.24 } },
      { wordColorId: 'blue', inkColorId: 'red', position: { x: 0.72, y: 0.22 } },
      { wordColorId: 'red', inkColorId: 'blue', position: { x: 0.22, y: 0.7 } },
      { wordColorId: 'green', inkColorId: 'yellow', position: { x: 0.7, y: 0.72 } },
    ],
  },
]

export function isOptionCorrect(option, round) {
  return round.conditions.every((condition) => {
    const value = option[condition.field]

    return condition.operator === 'not-equals'
      ? value !== condition.value
      : value === condition.value
  })
}

export function getCorrectOptions(options, round) {
  return options.filter((option) => isOptionCorrect(option, round))
}

export function createLevelNineOptions(roundIndex) {
  const round = LEVEL_NINE_ROUNDS[roundIndex]

  if (!round) {
    return []
  }

  return round.options.map((option, optionIndex) => ({
    ...option,
    id: `round-${roundIndex + 1}-signal-${optionIndex + 1}`,
    position: { ...option.position },
  }))
}

export function validateRoundConfig(round, roundIndex) {
  if (!round || !Array.isArray(round.conditions)) {
    return false
  }

  const options = createLevelNineOptions(roundIndex)
  const validColorIds = new Set(COLORS.map((color) => color.id))
  const validConditions = round.conditions.every(
    (condition) =>
      ['wordColorId', 'inkColorId'].includes(condition.field) &&
      ['equals', 'not-equals'].includes(condition.operator) &&
      validColorIds.has(condition.value),
  )
  const validOptions = options.every(
    (option) =>
      validColorIds.has(option.wordColorId) &&
      validColorIds.has(option.inkColorId) &&
      option.wordColorId !== option.inkColorId &&
      option.position.x > 0 &&
      option.position.x < 1 &&
      option.position.y > 0 &&
      option.position.y < 1,
  )

  return (
    options.length === COLORS.length &&
    new Set(options.map((option) => option.id)).size === COLORS.length &&
    validConditions &&
    validOptions &&
    getCorrectOptions(options, round).length === 1
  )
}
