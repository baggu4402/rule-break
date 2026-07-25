function HintPanel({ hint, isHintUsed, onRequestHint }) {
  return (
    <div className="hint-area">
      <button
        className="secondary-button"
        type="button"
        aria-expanded={isHintUsed}
        aria-controls="level-hint"
        onClick={onRequestHint}
      >
        힌트
      </button>

      {isHintUsed && (
        <p className="hint-message" id="level-hint" role="status">
          <span aria-hidden="true">⌁</span>
          {hint}
        </p>
      )}
    </div>
  )
}

export default HintPanel
