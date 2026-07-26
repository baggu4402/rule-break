function PuzzlePanel({ levelNumber, title, failCount, utility, children }) {
  return (
    <section className="puzzle-panel" aria-labelledby="puzzle-title">
      <div className="puzzle-panel__topline">
        <p>PUZZLE {String(levelNumber).padStart(2, '0')}</p>
        <output className="fail-count" aria-live="polite">
          실패 {failCount}회
        </output>
      </div>
      <h2 id="puzzle-title">{title}</h2>
      {utility && <div className="puzzle-panel__utility">{utility}</div>}
      <div className="puzzle-area">{children}</div>
    </section>
  )
}

export default PuzzlePanel
