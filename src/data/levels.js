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
]

export function getLevel(levelId) {
  return levels.find((level) => level.id === levelId)
}
