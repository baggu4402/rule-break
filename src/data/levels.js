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
  {
    id: 4,
    title: '순서는 사라져도 기억은 남습니다',
    hint: '도형의 위치보다 빛나는 순서에 집중하세요.',
  },
  {
    id: 5,
    title: '진실은 하나뿐입니다',
    hint: '각 버튼이 정답이라고 가정하고 참인 문장의 개수를 세어보세요.',
  },
  {
    id: 6,
    title: '화면이 끝이라고 생각했나요',
    hint: '보이지 않는다는 것은 존재하지 않는다는 뜻이 아닙니다.',
  },
  {
    id: 7,
    title: '방향은 믿을 수 없습니다',
    hint: '목표가 있는 방향과 반대쪽으로 손을 움직여보세요.',
  },
]

export function getLevel(levelId) {
  return levels.find((level) => level.id === levelId)
}
