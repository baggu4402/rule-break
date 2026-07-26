export const ARCHIVE_FRAGMENTS = [
  {
    sourceLevel: 2,
    letter: 'R',
    log: '손이 닿지 않으면 다른 입력을 사용한다.',
    symbol: '⌁',
  },
  {
    sourceLevel: 4,
    letter: 'U',
    log: '사라진 신호도 순서는 남는다.',
    symbol: '◇',
  },
  {
    sourceLevel: 6,
    letter: 'L',
    log: '화면의 경계 아래에도 답은 존재한다.',
    symbol: '↓',
  },
  {
    sourceLevel: 8,
    letter: 'E',
    log: '의미와 표현은 서로 다를 수 있다.',
    symbol: '≠',
  },
]

const INITIAL_FRAGMENT_ORDER = [6, 2, 8, 4]

export function sortFragmentsBySourceLevel(fragments) {
  return [...fragments].sort(
    (first, second) => first.sourceLevel - second.sourceLevel,
  )
}

export function getFinalCommand(fragments = ARCHIVE_FRAGMENTS) {
  return sortFragmentsBySourceLevel(fragments)
    .map((fragment) => fragment.letter)
    .join('')
}

export function isFragmentOrderCorrect(fragments) {
  return fragments.every(
    (fragment, index) =>
      index === 0 ||
      fragments[index - 1].sourceLevel < fragment.sourceLevel,
  )
}

export function getInitialFragmentOrder(fragments) {
  const fragmentByLevel = new Map(
    fragments.map((fragment) => [fragment.sourceLevel, fragment]),
  )

  return INITIAL_FRAGMENT_ORDER.map((level) => fragmentByLevel.get(level))
    .filter(Boolean)
}
