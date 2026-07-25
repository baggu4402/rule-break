export const levels = [
  {
    id: 1,
    title: '보이는 대로 믿지 마세요',
    hint: '버튼만 누를 수 있는 것은 아닙니다.',
  },
]

export function getLevel(levelId) {
  return levels.find((level) => level.id === levelId)
}
