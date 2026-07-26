export const COLORS = [
  { id: 'red', label: '빨강', cssColor: '#ff7781', shortCode: 'R' },
  { id: 'blue', label: '파랑', cssColor: '#82b5ff', shortCode: 'B' },
  { id: 'green', label: '초록', cssColor: '#67dda5', shortCode: 'G' },
  { id: 'yellow', label: '노랑', cssColor: '#f2d76b', shortCode: 'Y' },
]

export const ROUNDS = [
  {
    mode: 'word',
    targetColorId: 'blue',
    optionPairs: [
      ['red', 'blue'],
      ['blue', 'green'],
      ['green', 'yellow'],
      ['yellow', 'red'],
    ],
  },
  {
    mode: 'ink',
    targetColorId: 'green',
    optionPairs: [
      ['green', 'yellow'],
      ['red', 'green'],
      ['yellow', 'blue'],
      ['blue', 'red'],
    ],
  },
  {
    mode: 'ink',
    targetColorId: 'red',
    optionPairs: [
      ['blue', 'yellow'],
      ['yellow', 'green'],
      ['red', 'blue'],
      ['green', 'red'],
    ],
  },
  {
    mode: 'word',
    targetColorId: 'yellow',
    optionPairs: [
      ['yellow', 'blue'],
      ['blue', 'red'],
      ['green', 'yellow'],
      ['red', 'green'],
    ],
  },
]

export function getColor(colorId) {
  return COLORS.find((color) => color.id === colorId)
}

export function getCorrectOption(round, options) {
  const property = round.mode === 'word' ? 'wordColorId' : 'inkColorId'

  return options.find(
    (option) => option[property] === round.targetColorId,
  )
}

export function isCorrectSelection(selectedOption, round) {
  if (!selectedOption) {
    return false
  }

  return round.mode === 'word'
    ? selectedOption.wordColorId === round.targetColorId
    : selectedOption.inkColorId === round.targetColorId
}

export function createRoundOptions(roundIndex) {
  const round = ROUNDS[roundIndex]

  if (!round) {
    return []
  }

  const options = round.optionPairs.map(
    ([wordColorId, inkColorId], optionIndex) => ({
      id: `round-${roundIndex + 1}-option-${optionIndex + 1}`,
      wordColorId,
      inkColorId,
    }),
  )
  const wordColors = new Set(options.map((option) => option.wordColorId))
  const inkColors = new Set(options.map((option) => option.inkColorId))
  const validColorIds = new Set(COLORS.map((color) => color.id))
  const hasKnownColors = options.every(
    (option) =>
      validColorIds.has(option.wordColorId) &&
      validColorIds.has(option.inkColorId),
  )
  const hasConflictingColors = options.every(
    (option) => option.wordColorId !== option.inkColorId,
  )
  const correctOptionCount = options.filter((option) =>
    isCorrectSelection(option, round),
  ).length

  if (
    options.length !== COLORS.length ||
    wordColors.size !== COLORS.length ||
    inkColors.size !== COLORS.length ||
    !hasKnownColors ||
    !hasConflictingColors ||
    correctOptionCount !== 1
  ) {
    return []
  }

  return options
}
