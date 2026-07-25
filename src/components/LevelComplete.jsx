function LevelComplete({ hasNextLevel, onNextLevel }) {
  return (
    <section className="complete-panel" aria-labelledby="complete-title">
      <p className="complete-panel__mark" aria-hidden="true">
        ✓
      </p>
      <div>
        <p className="eyebrow complete-panel__eyebrow">RULE BROKEN</p>
        <h2 id="complete-title">레벨 완료</h2>
        <p>
          {hasNextLevel
            ? '다음 규칙이 기다리고 있습니다.'
            : '현재 공개된 모든 레벨을 완료했습니다.'}
        </p>
      </div>
      {hasNextLevel && (
        <button
          className="primary-button"
          type="button"
          onClick={onNextLevel}
        >
          다음 레벨
        </button>
      )}
    </section>
  )
}

export default LevelComplete
