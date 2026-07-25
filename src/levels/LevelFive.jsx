import { useCallback, useEffect, useRef, useState } from 'react'
import { isValidCandidate } from '../data/levelFiveLogic.js'

const CANDIDATES = [
  {
    id: 'A',
    statement: '정답은 B입니다.',
    shortcuts: 'A 또는 1',
  },
  {
    id: 'B',
    statement: '정답은 C가 아닙니다.',
    shortcuts: 'B 또는 2',
  },
  {
    id: 'C',
    statement: 'A는 거짓말하고 있습니다.',
    shortcuts: 'C 또는 3',
  },
]

const INPUT_LOCK_DURATION = 700

function findValidCandidate() {
  return CANDIDATES.find(({ id }) => isValidCandidate(id))?.id ?? null
}

function isEditableTarget(target) {
  return (
    target instanceof HTMLElement &&
    (target.matches('input, textarea, select') || target.isContentEditable)
  )
}

function LevelFive({ isCompleted, onFail, onComplete }) {
  const completedCandidate = findValidCandidate()
  const completedRef = useRef(isCompleted)
  const completionHandledRef = useRef(isCompleted)
  const inputLockedRef = useRef(isCompleted)
  const failureTimerRef = useRef(null)
  const onFailRef = useRef(onFail)
  const onCompleteRef = useRef(onComplete)
  const [selectedCandidate, setSelectedCandidate] = useState(
    isCompleted ? completedCandidate : null,
  )
  const [reviewedCandidate, setReviewedCandidate] = useState(null)
  const [feedbackMessage, setFeedbackMessage] = useState(
    isCompleted ? '논리 일치' : '',
  )
  const [isInputLocked, setIsInputLocked] = useState(isCompleted)
  const [incorrectCandidate, setIncorrectCandidate] = useState(null)

  useEffect(() => {
    onFailRef.current = onFail
    onCompleteRef.current = onComplete
  }, [onFail, onComplete])

  const clearFailureTimer = useCallback(() => {
    if (failureTimerRef.current !== null) {
      window.clearTimeout(failureTimerRef.current)
      failureTimerRef.current = null
    }
  }, [])

  const handleCandidateSelect = useCallback(
    (candidate) => {
      if (completedRef.current || inputLockedRef.current) {
        return
      }

      setSelectedCandidate(candidate)
      setReviewedCandidate(null)

      if (isValidCandidate(candidate)) {
        if (completionHandledRef.current) {
          return
        }

        completionHandledRef.current = true
        completedRef.current = true
        inputLockedRef.current = true
        setIsInputLocked(true)
        setIncorrectCandidate(null)
        setFeedbackMessage('논리 일치')
        onCompleteRef.current()
        return
      }

      inputLockedRef.current = true
      setIsInputLocked(true)
      setIncorrectCandidate(candidate)
      setFeedbackMessage('두 문장 이상이 참이 됩니다.')
      onFailRef.current()
      clearFailureTimer()
      failureTimerRef.current = window.setTimeout(() => {
        failureTimerRef.current = null

        if (completedRef.current) {
          return
        }

        inputLockedRef.current = false
        setIsInputLocked(false)
        setSelectedCandidate(null)
        setIncorrectCandidate(null)
        setFeedbackMessage('')
      }, INPUT_LOCK_DURATION)
    },
    [clearFailureTimer],
  )

  const handleCandidateReview = (candidate) => {
    if (completedRef.current || inputLockedRef.current) {
      return
    }

    setReviewedCandidate(candidate)
    setFeedbackMessage(
      '이 후보를 가정하면 참인 문장이 몇 개인지 계산해보세요.',
    )
  }

  useEffect(() => {
    completedRef.current = isCompleted

    if (isCompleted) {
      completionHandledRef.current = true
      inputLockedRef.current = true
      clearFailureTimer()
    }
  }, [clearFailureTimer, isCompleted])

  useEffect(() => clearFailureTimer, [clearFailureTimer])

  useEffect(() => {
    if (isCompleted) {
      return undefined
    }

    const handleKeyDown = (event) => {
      if (
        completedRef.current ||
        inputLockedRef.current ||
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        isEditableTarget(event.target)
      ) {
        return
      }

      if (event.key === 'Escape') {
        setReviewedCandidate(null)
        setFeedbackMessage('')
        return
      }

      const shortcutMap = {
        a: 'A',
        1: 'A',
        b: 'B',
        2: 'B',
        c: 'C',
        3: 'C',
      }
      const candidate = shortcutMap[event.key.toLowerCase()]

      if (candidate) {
        event.preventDefault()
        handleCandidateSelect(candidate)
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [handleCandidateSelect, isCompleted])

  const controlsDisabled = isCompleted || isInputLocked

  return (
    <div className="level-five">
      <div className="logic-intro">
        <p className="puzzle-instruction">
          세 문장 중 단 하나만 진실입니다. 정답 버튼을 선택하세요.
        </p>
        <p className="logic-condition">세 문장 중 정확히 하나만 참이다.</p>
      </div>

      <div className="logic-grid" aria-label="논리 후보">
        {CANDIDATES.map((candidate) => {
          const isReviewed = reviewedCandidate === candidate.id
          const isIncorrect = incorrectCandidate === candidate.id
          const isCorrect =
            isCompleted && selectedCandidate === candidate.id
          const cardClasses = [
            'logic-card',
            isReviewed ? 'is-reviewed' : '',
            isIncorrect ? 'is-incorrect' : '',
            isCorrect ? 'is-correct' : '',
          ]
            .filter(Boolean)
            .join(' ')
          const titleId = `logic-candidate-${candidate.id}`
          const descriptionId = `logic-description-${candidate.id}`
          const shortcutId = `logic-shortcut-${candidate.id}`

          return (
            <section
              className={cardClasses}
              key={candidate.id}
              aria-labelledby={titleId}
            >
              <div className="logic-card__header">
                <h3 id={titleId}>{candidate.id}</h3>
                <span
                  className="logic-card__shortcut"
                  id={shortcutId}
                >
                  {candidate.shortcuts}
                </span>
              </div>
              <p id={descriptionId} className="logic-card__statement">
                {candidate.statement}
              </p>
              <button
                className="logic-select-button"
                type="button"
                aria-label={`${candidate.id} 후보 선택`}
                aria-describedby={`${descriptionId} ${shortcutId}`}
                disabled={controlsDisabled}
                onClick={() => handleCandidateSelect(candidate.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    handleCandidateSelect(candidate.id)
                  }
                }}
              >
                {candidate.id} 선택
              </button>
              <button
                className="logic-review-button"
                type="button"
                aria-label={`${candidate.id} 후보 검토`}
                aria-describedby={`${descriptionId} ${shortcutId}`}
                aria-pressed={isReviewed}
                disabled={controlsDisabled}
                onClick={() => handleCandidateReview(candidate.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    handleCandidateReview(candidate.id)
                  }
                }}
              >
                검토
              </button>
              <p className="logic-card__state">
                {isReviewed && '가정 검토 중'}
                {isIncorrect && '조건 불일치'}
                {isCorrect && '논리 일치'}
              </p>
            </section>
          )
        })}
      </div>

      <p className="logic-feedback" role="status" aria-live="polite">
        {feedbackMessage}
      </p>

      {isCompleted && (
        <section className="logic-explanation" aria-labelledby="logic-result">
          <h3 id="logic-result">가정별 판정</h3>
          <ul>
            <li>
              <strong>A 가정 — 불일치:</strong> B와 C의 문장이 참
            </li>
            <li>
              <strong>B 가정 — 불일치:</strong> A와 B의 문장이 참
            </li>
            <li>
              <strong>C 가정 — 조건 충족:</strong> C의 문장만 참
            </li>
          </ul>
        </section>
      )}
    </div>
  )
}

export default LevelFive
