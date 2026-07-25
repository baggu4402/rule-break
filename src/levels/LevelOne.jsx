function LevelOne({ isCompleted, onFail, onComplete }) {
  const handleFail = () => {
    if (!isCompleted) {
      onFail()
    }
  }

  const handleComplete = () => {
    if (!isCompleted) {
      onComplete()
    }
  }

  return (
    <div className="level-one">
      <p className="puzzle-instruction">
        <button
          className="answer-word"
          type="button"
          onClick={handleComplete}
          disabled={isCompleted}
          aria-label="정답: 빨간"
        >
          빨간
        </button>{' '}
        버튼을 누르세요.
      </p>

      <button
        className="red-button"
        type="button"
        onClick={handleFail}
        disabled={isCompleted}
      >
        빨간 버튼
      </button>
    </div>
  )
}

export default LevelOne
