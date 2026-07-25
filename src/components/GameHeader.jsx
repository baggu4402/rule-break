function GameHeader({ currentLevel, completedCount, totalLevels }) {
  const progress =
    totalLevels === 0 ? 0 : Math.round((completedCount / totalLevels) * 100)

  return (
    <header className="game-header">
      <div>
        <p className="eyebrow">WEB PUZZLE GAME</p>
        <h1>RULE<span aria-hidden="true">//</span>BREAK</h1>
      </div>

      <div className="level-progress" aria-label="게임 진행 상황">
        <div className="level-progress__labels">
          <span>LEVEL {String(currentLevel).padStart(2, '0')}</span>
          <span>{progress}%</span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-label="전체 진행률"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow={progress}
        >
          <span
            className="progress-track__value"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="progress-summary">
          {completedCount} / {totalLevels} 완료
        </span>
      </div>
    </header>
  )
}

export default GameHeader
