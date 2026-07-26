import { useCallback, useEffect, useRef, useState } from 'react'

const INPUT_LOCK_DURATION = 900
const PASSAGE_MESSAGES = [
  {
    code: 'TRACE 014',
    message: '여기까지 내려온 이유를 기억하세요.',
  },
  {
    code: 'BOUNDARY 028',
    message: '화면의 경계는 규칙의 경계가 아닙니다.',
  },
  {
    code: 'SIGNAL 041',
    message: '조금 더 아래에 신호가 있습니다.',
  },
]

function LevelSix({ isCompleted, onFail, onComplete }) {
  const rootRef = useRef(null)
  const answerRef = useRef(null)
  const completedRef = useRef(isCompleted)
  const completionHandledRef = useRef(isCompleted)
  const inputLockedRef = useRef(isCompleted)
  const inputLockTimerRef = useRef(null)
  const animationFrameRef = useRef(null)
  const hasScrolledOnMountRef = useRef(false)
  const onFailRef = useRef(onFail)
  const onCompleteRef = useRef(onComplete)
  const [feedbackMessage, setFeedbackMessage] = useState(
    isCompleted
      ? '숨겨진 신호를 발견했습니다.'
      : '아래로 이어지는 신호를 분석 중입니다.',
  )
  const [isInputLocked, setIsInputLocked] = useState(isCompleted)
  const [scrollProgress, setScrollProgress] = useState(isCompleted ? 1 : 0)
  const [isAnswerVisible, setIsAnswerVisible] = useState(isCompleted)
  const [isFakeFailed, setIsFakeFailed] = useState(false)

  useEffect(() => {
    onFailRef.current = onFail
    onCompleteRef.current = onComplete
  }, [onFail, onComplete])

  const clearInputLockTimer = useCallback(() => {
    if (inputLockTimerRef.current !== null) {
      window.clearTimeout(inputLockTimerRef.current)
      inputLockTimerRef.current = null
    }
  }, [])

  const cancelScrollFrame = useCallback(() => {
    if (animationFrameRef.current !== null) {
      window.cancelAnimationFrame(animationFrameRef.current)
      animationFrameRef.current = null
    }
  }, [])

  useEffect(() => {
    if (hasScrolledOnMountRef.current || !rootRef.current) {
      return
    }

    hasScrolledOnMountRef.current = true
    const puzzleStart = rootRef.current.closest('.puzzle-panel')
    const target = puzzleStart ?? rootRef.current
    const targetTop = target.getBoundingClientRect().top + window.scrollY

    window.scrollTo({ top: Math.max(0, targetTop - 16), behavior: 'auto' })
  }, [])

  useEffect(() => {
    completedRef.current = isCompleted

    if (isCompleted) {
      completionHandledRef.current = true
      inputLockedRef.current = true
      clearInputLockTimer()
      cancelScrollFrame()
    }
  }, [cancelScrollFrame, clearInputLockTimer, isCompleted])

  useEffect(() => {
    if (isCompleted) {
      return undefined
    }

    const updateScrollProgress = () => {
      animationFrameRef.current = null

      if (
        completedRef.current ||
        !rootRef.current ||
        !answerRef.current
      ) {
        return
      }

      const rootTop =
        rootRef.current.getBoundingClientRect().top + window.scrollY
      const answerTop =
        answerRef.current.getBoundingClientRect().top + window.scrollY
      const scrollDistance = Math.max(answerTop - rootTop, 1)
      const travelled = Math.max(window.scrollY - rootTop, 0)

      setScrollProgress(Math.min(travelled / scrollDistance, 1))
    }

    const scheduleProgressUpdate = () => {
      if (animationFrameRef.current === null) {
        animationFrameRef.current = window.requestAnimationFrame(
          updateScrollProgress,
        )
      }
    }

    scheduleProgressUpdate()
    window.addEventListener('scroll', scheduleProgressUpdate, {
      passive: true,
    })
    window.addEventListener('resize', scheduleProgressUpdate)

    return () => {
      window.removeEventListener('scroll', scheduleProgressUpdate)
      window.removeEventListener('resize', scheduleProgressUpdate)
      cancelScrollFrame()
    }
  }, [cancelScrollFrame, isCompleted])

  useEffect(() => {
    if (isCompleted || !answerRef.current) {
      return undefined
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !completedRef.current) {
          setIsAnswerVisible(true)
          setFeedbackMessage('숨겨진 신호를 발견했습니다.')
        }
      },
      { threshold: 0.25 },
    )

    observer.observe(answerRef.current)

    return () => {
      observer.disconnect()
    }
  }, [isCompleted])

  useEffect(
    () => () => {
      clearInputLockTimer()
      cancelScrollFrame()
    },
    [cancelScrollFrame, clearInputLockTimer],
  )

  const handleFakeAnswer = () => {
    if (completedRef.current || inputLockedRef.current) {
      return
    }

    inputLockedRef.current = true
    setIsInputLocked(true)
    setIsFakeFailed(true)
    setFeedbackMessage('너무 눈에 띄는 답은 의심해보세요.')
    onFailRef.current()
    clearInputLockTimer()
    inputLockTimerRef.current = window.setTimeout(() => {
      inputLockTimerRef.current = null

      if (completedRef.current) {
        return
      }

      inputLockedRef.current = false
      setIsInputLocked(false)
      setIsFakeFailed(false)
    }, INPUT_LOCK_DURATION)
  }

  const handleComplete = () => {
    if (
      completedRef.current ||
      completionHandledRef.current ||
      inputLockedRef.current
    ) {
      return
    }

    completionHandledRef.current = true
    completedRef.current = true
    inputLockedRef.current = true
    clearInputLockTimer()
    cancelScrollFrame()
    setIsInputLocked(true)
    setIsFakeFailed(false)
    setScrollProgress(1)
    setIsAnswerVisible(true)
    setFeedbackMessage('숨겨진 신호를 확인했습니다.')
    onCompleteRef.current()
  }

  const handleButtonKeyDown = (event, action) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      action()
    }
  }

  const controlsDisabled = isCompleted || isInputLocked

  return (
    <div
      className="level-six"
      data-completed={isCompleted || undefined}
      ref={rootRef}
    >
      <section className="level-six__entry" aria-labelledby="level-six-order">
        <p className="puzzle-instruction" id="level-six-order">
          정답 버튼을 찾으세요.
        </p>
        <button
          className={`decoy-answer${isFakeFailed ? ' is-failed' : ''}`}
          type="button"
          aria-label="눈에 띄는 가짜 정답 버튼"
          disabled={controlsDisabled}
          onClick={handleFakeAnswer}
          onKeyDown={(event) => handleButtonKeyDown(event, handleFakeAnswer)}
        >
          정답
        </button>
        <p className="level-six__feedback" role="status" aria-live="polite">
          {feedbackMessage}
        </p>
        <p className="level-six__entry-code" aria-hidden="true">
          CHANNEL DEPTH: UNKNOWN
        </p>
      </section>

      <div className="data-passage">
        <div className="scroll-indicator" aria-hidden="true">
          <span
            className="scroll-indicator__value"
            style={{ '--scroll-progress': scrollProgress }}
          />
        </div>

        <div className="passage-messages">
          {PASSAGE_MESSAGES.map(({ code, message }) => (
            <div className="passage-message" key={code}>
              <span aria-hidden="true">{code}</span>
              <p>{message}</p>
            </div>
          ))}
        </div>

        <section
          className={`hidden-answer${isAnswerVisible ? ' is-visible' : ''}`}
          ref={answerRef}
          aria-labelledby="hidden-answer-title"
        >
          <p className="hidden-answer__code" aria-hidden="true">
            SIGNAL 060 / FOUND
          </p>
          <h3 id="hidden-answer-title">
            보이지 않았을 뿐, 처음부터 존재했습니다.
          </h3>
          <button
            className="hidden-answer__button"
            type="button"
            aria-label="숨겨진 실제 정답: 여기 있습니다"
            disabled={controlsDisabled}
            onClick={handleComplete}
            onKeyDown={(event) => handleButtonKeyDown(event, handleComplete)}
          >
            여기 있습니다
          </button>
          {isCompleted && (
            <p className="hidden-answer__complete">숨겨진 규칙을 확인했습니다.</p>
          )}
        </section>
      </div>
    </div>
  )
}

export default LevelSix
