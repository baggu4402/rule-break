import { useRef, useState } from 'react'

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function getSafeCompletedLevels(completedLevels, totalLevels) {
  if (!Array.isArray(completedLevels)) {
    return []
  }

  return [
    ...new Set(
      completedLevels.filter(
        (level) =>
          Number.isInteger(level) && level >= 1 && level <= totalLevels,
      ),
    ),
  ]
}

function getEndingStats(completedLevels, failCounts, hintUsed, totalLevels) {
  const safeCompletedLevels = getSafeCompletedLevels(
    completedLevels,
    totalLevels,
  )
  const safeFailCounts = isRecord(failCounts) ? failCounts : {}
  const safeHintUsed = isRecord(hintUsed) ? hintUsed : {}
  const totalFailures = Object.values(safeFailCounts).reduce(
    (total, count) =>
      Number.isFinite(count) && count >= 0 ? total + count : total,
    0,
  )
  const usedHintCount = Object.values(safeHintUsed).filter(
    (isUsed) => isUsed === true,
  ).length
  const completedWithoutHint = safeCompletedLevels.filter(
    (level) => safeHintUsed[level] !== true,
  ).length

  return {
    completedCount: safeCompletedLevels.length,
    totalFailures,
    usedHintCount,
    completedWithoutHint,
  }
}

function GameEnding({
  completedLevels,
  failCounts,
  hintUsed,
  totalLevels,
  onRestart,
}) {
  const restartHandledRef = useRef(false)
  const [recordMessage, setRecordMessage] = useState(
    '완료 기록은 이 장치에 유지됩니다.',
  )
  const stats = getEndingStats(
    completedLevels,
    failCounts,
    hintUsed,
    totalLevels,
  )

  const handleRestart = () => {
    if (restartHandledRef.current) {
      return
    }

    const shouldRestart = window.confirm(
      '모든 완료 기록을 지우고 처음부터 시작할까요?',
    )

    if (!shouldRestart) {
      return
    }

    restartHandledRef.current = true
    onRestart()
  }

  return (
    <section className="game-ending" aria-labelledby="game-ending-title">
      <div className="game-ending__terminal" aria-hidden="true">
        <span>ROOT ACCESS / GRANTED</span>
        <span>RULE MATRIX / RELEASED</span>
      </div>

      <p className="game-ending__eyebrow">SYSTEM OVERRIDDEN</p>
      <h2 id="game-ending-title">모든 규칙이 해제되었습니다.</h2>
      <p className="game-ending__message">
        당신은 화면이 제시한 규칙이 아니라, 규칙이 숨긴 의도를 읽었습니다.
      </p>

      <dl className="game-ending__stats" aria-label="게임 완료 통계">
        <div>
          <dt>완료 레벨</dt>
          <dd>{stats.completedCount} / {totalLevels}</dd>
        </div>
        <div>
          <dt>총 실패 횟수</dt>
          <dd>{stats.totalFailures}</dd>
        </div>
        <div>
          <dt>사용한 힌트 수</dt>
          <dd>{stats.usedHintCount}</dd>
        </div>
        <div>
          <dt>힌트 없이 완료</dt>
          <dd>{stats.completedWithoutHint}</dd>
        </div>
      </dl>

      <div className="game-ending__actions">
        <button
          className="primary-button"
          type="button"
          onClick={handleRestart}
        >
          처음부터 다시 시작
        </button>
        <button
          className="ending-retain-button"
          type="button"
          onClick={() => setRecordMessage('완료 기록을 유지합니다.')}
        >
          기록 유지
        </button>
      </div>

      <p className="game-ending__record-status" role="status" aria-live="polite">
        {recordMessage}
      </p>
    </section>
  )
}

export default GameEnding
