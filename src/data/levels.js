export const levels = [
  {
    id: 1,
    title: '보이는 대로 믿지 마세요',
    hint: '버튼만 누를 수 있는 것은 아닙니다.',
  },
  {
    id: 2,
    title: '잡을 수 없다면 다른 방법으로',
    hint: '손에 잡히지 않는다면 키보드로 접근해보세요.',
  },
  {
    id: 3,
    title: '행동하지 않는 것도 행동입니다',
    hint: '해결하려 하지 않는 것이 해결 방법일 수 있습니다.',
  },
]

export function getLevel(levelId) {
  return levels.find((level) => level.id === levelId)
}
