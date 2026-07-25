import { useCallback, useEffect, useRef, useState } from 'react'

const WAIT_DURATION = 5000
const INPUT_DEBOUNCE = 250
const FAILURE_MESSAGE_DURATION = 1200
const GAUGE_UPDATE_INTERVAL = 50
const INITIAL_SCROLL_GRACE_PERIOD = 400

function LevelThree({ isCompleted, onFail, onComplete }) {
  const animationFrameRef = useRef(null)
  const feedbackTimerRef = useRef(null)
  const timerStartedAtRef = useRef(0)
  const timerStartingRemainingRef = useRef(WAIT_DURATION)
  const remainingTimeRef = useRef(WAIT_DURATION)
  const lastGaugeUpdateRef = useRef(0)
  const lastFailureAtRef = useRef(-INPUT_DEBOUNCE)
  const acceptScrollAfterRef = useRef(0)
  const isRunningRef = useRef(false)
  const completedRef = useRef(isCompleted)
  const completionHandledRef = useRef(isCompleted)
  const onFailRef = useRef(onFail)
  const onCompleteRef = useRef(onComplete)
  const [progress, setProgress] = useState(isCompleted ? 1 : 0)
  const [feedbackMessage, setFeedbackMessage] = useState(
    isCompleted ? '조건을 충족했습니다.' : '신호를 기다리는 중...',
  )
  const [screenReaderStatus, setScreenReaderStatus] = useState(
    isCompleted ? '조건을 충족했습니다' : '대기 중',
  )
  const [failurePulse, setFailurePulse] = useState(0)

  useEffect(() => {
    onFailRef.current = onFail
    onCompleteRef.current = onComplete
  }, [onFail, onComplete])

  const cancelAnimationFrame = useCallback(() => {
    if (animationFrameRef.current !== null) {
      window.cancelAnimationFrame(animationFrameRef.current)
      animationFrameRef.current = null
    }

    isRunningRef.current = false
  }, [])

  const finishWaiting = useCallback(() => {
    if (completedRef.current || completionHandledRef.current) {
      return
    }

    completionHandledRef.current = true
    completedRef.current = true
    remainingTimeRef.current = 0
    cancelAnimationFrame()
    window.clearTimeout(feedbackTimerRef.current)
    setProgress(1)
    setFeedbackMessage('조건을 충족했습니다.')
    setScreenReaderStatus('조건을 충족했습니다')
    onCompleteRef.current()
  }, [cancelAnimationFrame])

  const startTimer = useCallback(
    (remainingTime) => {
      cancelAnimationFrame()

      const safeRemainingTime = Math.max(0, remainingTime)
      remainingTimeRef.current = safeRemainingTime

      if (completedRef.current || document.hidden) {
        return
      }

      timerStartedAtRef.current = performance.now()
      timerStartingRemainingRef.current = safeRemainingTime
      lastGaugeUpdateRef.current = 0
      isRunningRef.current = true

      const updateTimer = (currentTime) => {
        if (completedRef.current || document.hidden) {
          isRunningRef.current = false
          animationFrameRef.current = null
          return
        }

        const elapsedTime = currentTime - timerStartedAtRef.current
        const nextRemainingTime = Math.max(
          0,
          timerStartingRemainingRef.current - elapsedTime,
        )
        remainingTimeRef.current = nextRemainingTime

        if (
          currentTime - lastGaugeUpdateRef.current >=
            GAUGE_UPDATE_INTERVAL ||
          nextRemainingTime === 0
        ) {
          lastGaugeUpdateRef.current = currentTime
          setProgress(1 - nextRemainingTime / WAIT_DURATION)
        }

        if (nextRemainingTime === 0) {
          animationFrameRef.current = null
          isRunningRef.current = false
          finishWaiting()
          return
        }

        animationFrameRef.current = window.requestAnimationFrame(updateTimer)
      }

      animationFrameRef.current = window.requestAnimationFrame(updateTimer)
    },
    [cancelAnimationFrame, finishWaiting],
  )

  const pauseTimer = useCallback(() => {
    if (!isRunningRef.current) {
      return
    }

    const elapsedTime = performance.now() - timerStartedAtRef.current
    remainingTimeRef.current = Math.max(
      0,
      timerStartingRemainingRef.current - elapsedTime,
    )
    cancelAnimationFrame()
  }, [cancelAnimationFrame])

  const registerFailure = useCallback(() => {
    if (completedRef.current || document.hidden) {
      return
    }

    const currentTime = performance.now()

    if (currentTime - lastFailureAtRef.current < INPUT_DEBOUNCE) {
      return
    }

    lastFailureAtRef.current = currentTime
    onFailRef.current()
    setFailurePulse((currentPulse) => currentPulse + 1)
    setFeedbackMessage('움직이지 말라고 했습니다.')
    setScreenReaderStatus('처음부터 다시 대기합니다')
    setProgress(0)
    window.clearTimeout(feedbackTimerRef.current)
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedbackMessage('신호를 기다리는 중...')
      setScreenReaderStatus('대기 중')
    }, FAILURE_MESSAGE_DURATION)
    startTimer(WAIT_DURATION)
  }, [startTimer])

  useEffect(() => {
    completedRef.current = isCompleted

    if (isCompleted) {
      cancelAnimationFrame()
      return undefined
    }

    completionHandledRef.current = false
    remainingTimeRef.current = WAIT_DURATION
    acceptScrollAfterRef.current =
      performance.now() + INITIAL_SCROLL_GRACE_PERIOD
    startTimer(WAIT_DURATION)

    const handlePointerDown = () => registerFailure()
    const handleKeyDown = (event) => {
      if (!event.repeat) {
        registerFailure()
      }
    }
    const handleWheel = () => registerFailure()
    const handleScroll = (event) => {
      if (
        event.isTrusted &&
        performance.now() >= acceptScrollAfterRef.current
      ) {
        registerFailure()
      }
    }
    const handleContextMenu = () => registerFailure()
    const handleTouchStart = () => registerFailure()
    const handleVisibilityChange = () => {
      if (document.hidden) {
        pauseTimer()
        return
      }

      if (remainingTimeRef.current === 0) {
        finishWaiting()
        return
      }

      startTimer(remainingTimeRef.current)
    }

    document.addEventListener('pointerdown', handlePointerDown, true)
    document.addEventListener('keydown', handleKeyDown, true)
    document.addEventListener('wheel', handleWheel, {
      capture: true,
      passive: true,
    })
    document.addEventListener('scroll', handleScroll, {
      capture: true,
      passive: true,
    })
    document.addEventListener('contextmenu', handleContextMenu, true)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    const needsTouchFallback = !('PointerEvent' in window)

    if (needsTouchFallback) {
      document.addEventListener('touchstart', handleTouchStart, {
        capture: true,
        passive: true,
      })
    }

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true)
      document.removeEventListener('keydown', handleKeyDown, true)
      document.removeEventListener('wheel', handleWheel, true)
      document.removeEventListener('scroll', handleScroll, true)
      document.removeEventListener('contextmenu', handleContextMenu, true)
      document.removeEventListener('visibilitychange', handleVisibilityChange)

      if (needsTouchFallback) {
        document.removeEventListener('touchstart', handleTouchStart, true)
      }

      cancelAnimationFrame()
      window.clearTimeout(feedbackTimerRef.current)
    }
  }, [
    cancelAnimationFrame,
    finishWaiting,
    isCompleted,
    pauseTimer,
    registerFailure,
    startTimer,
  ])

  return (
    <div className="level-three">
      <p className="puzzle-instruction">아무것도 하지 마세요.</p>

      <div
        className={`stillness-device${failurePulse > 0 ? ' is-failed' : ''}`}
        key={failurePulse}
      >
        <div
          className="stillness-gauge"
          role="progressbar"
          aria-label="정적 대기 진행"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow={Math.round(progress * 100)}
          aria-valuetext={screenReaderStatus}
          style={{ '--stillness-progress': `${progress * 360}deg` }}
        />
        <div className="stillness-core" aria-hidden="true">
          <span className="stillness-core__ring" />
          <span className="stillness-core__signal" />
        </div>
      </div>

      <p className="stillness-message" aria-hidden="true">
        {feedbackMessage}
      </p>
      <p className="sr-only" role="status" aria-live="polite">
        {screenReaderStatus}
      </p>
    </div>
  )
}

export default LevelThree
