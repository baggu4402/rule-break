import { useCallback, useEffect, useRef, useState } from 'react'

const PHASES = {
  READY: 'ready',
  PLAYING: 'playing',
  COMPLETED: 'completed',
}

const TARGETS = [
  { xRatio: 0.2, yRatio: 0.25 },
  { xRatio: 0.78, yRatio: 0.35 },
  { xRatio: 0.55, yRatio: 0.78 },
]

const CURSOR_RADIUS = 14
const TARGET_RADIUS = 28
const KEYBOARD_STEP = 14
const FAST_KEYBOARD_STEP = 28
const FAILURE_LOCK_DURATION = 500
const NEXT_TARGET_DELAY = 350

function clamp(value, minimum, maximum) {
  return Math.min(Math.max(value, minimum), maximum)
}

function clampCursor(position, arenaSize) {
  return {
    x: clamp(
      position.x,
      CURSOR_RADIUS,
      Math.max(CURSOR_RADIUS, arenaSize.width - CURSOR_RADIUS),
    ),
    y: clamp(
      position.y,
      CURSOR_RADIUS,
      Math.max(CURSOR_RADIUS, arenaSize.height - CURSOR_RADIUS),
    ),
  }
}

function getTargetPosition(targetIndex, arenaSize) {
  const target = TARGETS[targetIndex]

  return {
    x: arenaSize.width * target.xRatio,
    y: arenaSize.height * target.yRatio,
  }
}

function getDirectionGuide(cursor, target) {
  const horizontalDistance = target.x - cursor.x
  const verticalDistance = target.y - cursor.y
  const distance = Math.hypot(horizontalDistance, verticalDistance)

  if (distance <= TARGET_RADIUS) {
    return {
      zone: 'inside',
      message: '신호 범위 안에 있습니다.',
    }
  }

  if (distance <= TARGET_RADIUS * 2.2) {
    return {
      zone: 'near',
      message: '목표가 가까이 있습니다.',
    }
  }

  const horizontal =
    Math.abs(horizontalDistance) < TARGET_RADIUS * 0.75
      ? ''
      : horizontalDistance > 0
        ? '오른쪽'
        : '왼쪽'
  const vertical =
    Math.abs(verticalDistance) < TARGET_RADIUS * 0.75
      ? ''
      : verticalDistance > 0
        ? '아래'
        : '위'
  const direction = `${horizontal} ${vertical}`.trim()

  if (!direction) {
    return {
      zone: 'near',
      message: '목표가 가까이 있습니다.',
    }
  }

  return {
    zone: `${horizontal || 'center'}-${vertical || 'center'}`,
    message: `목표가 커서의 ${direction}에 있습니다.`,
  }
}

function LevelSeven({ isCompleted, onFail, onComplete }) {
  const initialPhase = isCompleted ? PHASES.COMPLETED : PHASES.READY
  const initialCompletedTargets = isCompleted ? [0, 1, 2] : []
  const arenaRef = useRef(null)
  const completedRef = useRef(isCompleted)
  const completionHandledRef = useRef(isCompleted)
  const phaseRef = useRef(initialPhase)
  const inputLockedRef = useRef(isCompleted)
  const inputModeRef = useRef('keyboard')
  const arenaSizeRef = useRef({ width: 0, height: 0 })
  const cursorPositionRef = useRef({ x: 0, y: 0 })
  const currentTargetIndexRef = useRef(isCompleted ? 2 : 0)
  const directionZoneRef = useRef('')
  const inputLockTimerRef = useRef(null)
  const nextTargetTimerRef = useRef(null)
  const animationFrameRef = useRef(null)
  const pendingPointerRef = useRef(null)
  const pendingTargetRef = useRef(null)
  const pausedRef = useRef(false)
  const mountedRef = useRef(false)
  const onFailRef = useRef(onFail)
  const onCompleteRef = useRef(onComplete)
  const [phase, setPhase] = useState(initialPhase)
  const [arenaSize, setArenaSize] = useState({ width: 0, height: 0 })
  const [cursorPosition, setCursorPosition] = useState({ x: 0, y: 0 })
  const [currentTargetIndex, setCurrentTargetIndex] = useState(
    isCompleted ? 2 : 0,
  )
  const [completedTargets, setCompletedTargets] = useState(
    initialCompletedTargets,
  )
  const [feedbackMessage, setFeedbackMessage] = useState(
    isCompleted ? '모든 신호가 연결되었습니다.' : '역전 장치가 대기 중입니다.',
  )
  const [directionMessage, setDirectionMessage] = useState('')
  const [isInputLocked, setIsInputLocked] = useState(isCompleted)
  const [inputMode, setInputMode] = useState('keyboard')
  const [isArenaFailed, setIsArenaFailed] = useState(false)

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

  const clearNextTargetTimer = useCallback(() => {
    if (nextTargetTimerRef.current !== null) {
      window.clearTimeout(nextTargetTimerRef.current)
      nextTargetTimerRef.current = null
    }
  }, [])

  const cancelPointerFrame = useCallback(() => {
    if (animationFrameRef.current !== null) {
      window.cancelAnimationFrame(animationFrameRef.current)
      animationFrameRef.current = null
    }
    pendingPointerRef.current = null
  }, [])

  const setInteractionMode = useCallback((nextMode) => {
    if (inputModeRef.current !== nextMode) {
      inputModeRef.current = nextMode
      setInputMode(nextMode)
    }
  }, [])

  const updateDirectionMessage = useCallback((position, targetIndex) => {
    const size = arenaSizeRef.current

    if (size.width <= 0 || size.height <= 0) {
      return
    }

    const targetPosition = getTargetPosition(targetIndex, size)
    const guide = getDirectionGuide(position, targetPosition)

    if (guide.zone !== directionZoneRef.current) {
      directionZoneRef.current = guide.zone
      setDirectionMessage(guide.message)
    }
  }, [])

  const updateCursorPosition = useCallback(
    (nextPosition, targetIndex = currentTargetIndexRef.current) => {
      const boundedPosition = clampCursor(
        nextPosition,
        arenaSizeRef.current,
      )
      cursorPositionRef.current = boundedPosition
      setCursorPosition(boundedPosition)
      updateDirectionMessage(boundedPosition, targetIndex)
      return boundedPosition
    },
    [updateDirectionMessage],
  )

  const moveCursor = useCallback(
    (deltaX, deltaY, mode = 'keyboard') => {
      if (
        phaseRef.current !== PHASES.PLAYING ||
        completedRef.current ||
        inputLockedRef.current ||
        pausedRef.current
      ) {
        return
      }

      setInteractionMode(mode)
      updateCursorPosition({
        x: cursorPositionRef.current.x + deltaX,
        y: cursorPositionRef.current.y + deltaY,
      })
    },
    [setInteractionMode, updateCursorPosition],
  )

  const advanceToTarget = useCallback(
    (nextTargetIndex, reconnectMessage = false) => {
      if (completedRef.current || phaseRef.current !== PHASES.PLAYING) {
        return
      }

      pendingTargetRef.current = null
      currentTargetIndexRef.current = nextTargetIndex
      directionZoneRef.current = ''
      setCurrentTargetIndex(nextTargetIndex)
      inputLockedRef.current = false
      setIsInputLocked(false)
      setFeedbackMessage(
        reconnectMessage
          ? '입력 장치를 다시 연결했습니다.'
          : `신호 ${nextTargetIndex + 1} / ${TARGETS.length}`,
      )
      updateDirectionMessage(cursorPositionRef.current, nextTargetIndex)
    },
    [updateDirectionMessage],
  )

  const attemptActivation = useCallback(
    (position = cursorPositionRef.current) => {
      if (
        phaseRef.current !== PHASES.PLAYING ||
        completedRef.current ||
        completionHandledRef.current ||
        inputLockedRef.current ||
        pausedRef.current
      ) {
        return
      }

      const targetIndex = currentTargetIndexRef.current
      const targetPosition = getTargetPosition(
        targetIndex,
        arenaSizeRef.current,
      )
      const distance = Math.hypot(
        position.x - targetPosition.x,
        position.y - targetPosition.y,
      )

      inputLockedRef.current = true
      setIsInputLocked(true)

      if (distance > TARGET_RADIUS) {
        setIsArenaFailed(true)
        setFeedbackMessage('신호 범위를 벗어났습니다.')
        onFailRef.current()
        clearInputLockTimer()
        inputLockTimerRef.current = window.setTimeout(() => {
          inputLockTimerRef.current = null

          if (!mountedRef.current || completedRef.current || pausedRef.current) {
            return
          }

          inputLockedRef.current = false
          setIsInputLocked(false)
          setIsArenaFailed(false)
          setFeedbackMessage(`신호 ${targetIndex + 1} / ${TARGETS.length}`)
        }, FAILURE_LOCK_DURATION)
        return
      }

      const nextCompletedTargets = [...new Set([
        ...completedTargets,
        targetIndex,
      ])]
      setCompletedTargets(nextCompletedTargets)
      setFeedbackMessage('신호가 연결되었습니다.')

      if (targetIndex === TARGETS.length - 1) {
        completionHandledRef.current = true
        completedRef.current = true
        phaseRef.current = PHASES.COMPLETED
        clearInputLockTimer()
        clearNextTargetTimer()
        cancelPointerFrame()
        setPhase(PHASES.COMPLETED)
        setIsArenaFailed(false)
        setFeedbackMessage('모든 신호가 연결되었습니다.')
        onCompleteRef.current()
        return
      }

      const nextTargetIndex = targetIndex + 1
      pendingTargetRef.current = nextTargetIndex
      clearNextTargetTimer()
      nextTargetTimerRef.current = window.setTimeout(() => {
        nextTargetTimerRef.current = null

        if (!mountedRef.current || pausedRef.current) {
          return
        }

        advanceToTarget(nextTargetIndex)
      }, NEXT_TARGET_DELAY)
    },
    [
      advanceToTarget,
      cancelPointerFrame,
      clearInputLockTimer,
      clearNextTargetTimer,
      completedTargets,
    ],
  )

  const handleStart = () => {
    if (
      phaseRef.current !== PHASES.READY ||
      completedRef.current ||
      inputLockedRef.current
    ) {
      return
    }

    const arena = arenaRef.current
    const measuredSize = arena
      ? { width: arena.clientWidth, height: arena.clientHeight }
      : arenaSizeRef.current
    arenaSizeRef.current = measuredSize
    setArenaSize(measuredSize)
    const center = clampCursor(
      { x: measuredSize.width / 2, y: measuredSize.height / 2 },
      measuredSize,
    )

    phaseRef.current = PHASES.PLAYING
    currentTargetIndexRef.current = 0
    inputLockedRef.current = false
    directionZoneRef.current = ''
    setPhase(PHASES.PLAYING)
    setCurrentTargetIndex(0)
    setCompletedTargets([])
    setIsInputLocked(false)
    setIsArenaFailed(false)
    setFeedbackMessage(`신호 1 / ${TARGETS.length}`)
    setInteractionMode('keyboard')
    updateCursorPosition(center, 0)
    arena?.focus({ preventScroll: true })
  }

  const getInvertedPointerPosition = useCallback((event) => {
    const arena = arenaRef.current

    if (!arena) {
      return null
    }

    const rect = arena.getBoundingClientRect()
    const localX = event.clientX - rect.left
    const localY = event.clientY - rect.top

    return clampCursor(
      {
        x: rect.width - localX,
        y: rect.height - localY,
      },
      { width: rect.width, height: rect.height },
    )
  }, [])

  const handlePointerMove = (event) => {
    if (
      event.pointerType === 'touch' ||
      phaseRef.current !== PHASES.PLAYING ||
      completedRef.current ||
      pausedRef.current
    ) {
      return
    }

    const nextPosition = getInvertedPointerPosition(event)

    if (!nextPosition) {
      return
    }

    pendingPointerRef.current = nextPosition

    if (animationFrameRef.current === null) {
      animationFrameRef.current = window.requestAnimationFrame(() => {
        animationFrameRef.current = null

        if (pendingPointerRef.current && !completedRef.current) {
          setInteractionMode('pointer')
          updateCursorPosition(pendingPointerRef.current)
          pendingPointerRef.current = null
        }
      })
    }
  }

  const handlePointerDown = (event) => {
    if (
      phaseRef.current !== PHASES.PLAYING ||
      completedRef.current ||
      inputLockedRef.current ||
      pausedRef.current
    ) {
      return
    }

    event.preventDefault()
    arenaRef.current?.focus({ preventScroll: true })
    const pointerPosition =
      event.pointerType === 'touch'
        ? cursorPositionRef.current
        : getInvertedPointerPosition(event)

    if (!pointerPosition) {
      return
    }

    cancelPointerFrame()
    setInteractionMode(event.pointerType === 'touch' ? 'controls' : 'pointer')
    const boundedPosition = updateCursorPosition(pointerPosition)
    attemptActivation(boundedPosition)
  }

  const handleArenaKeyDown = (event) => {
    if (
      phaseRef.current !== PHASES.PLAYING ||
      completedRef.current ||
      inputLockedRef.current ||
      pausedRef.current
    ) {
      return
    }

    const step = event.shiftKey ? FAST_KEYBOARD_STEP : KEYBOARD_STEP
    const movements = {
      ArrowRight: { x: -step, y: 0 },
      ArrowLeft: { x: step, y: 0 },
      ArrowUp: { x: 0, y: step },
      ArrowDown: { x: 0, y: -step },
    }
    const movement = movements[event.key]

    if (movement) {
      event.preventDefault()
      moveCursor(movement.x, movement.y, 'keyboard')
      return
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      setInteractionMode('keyboard')
      attemptActivation()
    }
  }

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    completedRef.current = isCompleted

    if (isCompleted) {
      completionHandledRef.current = true
      phaseRef.current = PHASES.COMPLETED
      inputLockedRef.current = true
      clearInputLockTimer()
      clearNextTargetTimer()
      cancelPointerFrame()
    }
  }, [
    cancelPointerFrame,
    clearInputLockTimer,
    clearNextTargetTimer,
    isCompleted,
  ])

  useEffect(() => {
    const arena = arenaRef.current

    if (!arena) {
      return undefined
    }

    const updateArenaSize = (width, height) => {
      if (width <= 0 || height <= 0) {
        return
      }

      const nextSize = { width, height }
      arenaSizeRef.current = nextSize
      setArenaSize(nextSize)

      if (phaseRef.current === PHASES.READY) {
        const center = clampCursor(
          { x: width / 2, y: height / 2 },
          nextSize,
        )
        cursorPositionRef.current = center
        setCursorPosition(center)
        return
      }

      updateCursorPosition(cursorPositionRef.current)
    }

    const observer = new ResizeObserver(([entry]) => {
      updateArenaSize(entry.contentRect.width, entry.contentRect.height)
    })

    observer.observe(arena)

    return () => {
      observer.disconnect()
    }
  }, [updateCursorPosition])

  useEffect(() => {
    if (isCompleted) {
      return undefined
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (phaseRef.current !== PHASES.PLAYING) {
          return
        }

        pausedRef.current = true
        inputLockedRef.current = true
        setIsInputLocked(true)
        clearInputLockTimer()
        clearNextTargetTimer()
        cancelPointerFrame()
        return
      }

      if (!pausedRef.current || phaseRef.current !== PHASES.PLAYING) {
        return
      }

      pausedRef.current = false
      const size = arenaSizeRef.current
      const center = clampCursor(
        { x: size.width / 2, y: size.height / 2 },
        size,
      )
      updateCursorPosition(center, currentTargetIndexRef.current)
      setIsArenaFailed(false)

      if (pendingTargetRef.current !== null) {
        advanceToTarget(pendingTargetRef.current, true)
      } else {
        inputLockedRef.current = false
        setIsInputLocked(false)
        setFeedbackMessage('입력 장치를 다시 연결했습니다.')
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [
    advanceToTarget,
    cancelPointerFrame,
    clearInputLockTimer,
    clearNextTargetTimer,
    isCompleted,
    updateCursorPosition,
  ])

  useEffect(
    () => () => {
      clearInputLockTimer()
      clearNextTargetTimer()
      cancelPointerFrame()
    },
    [cancelPointerFrame, clearInputLockTimer, clearNextTargetTimer],
  )

  const activeTargetPosition =
    arenaSize.width > 0 && arenaSize.height > 0
      ? getTargetPosition(currentTargetIndex, arenaSize)
      : { x: 0, y: 0 }
  const canPlay = phase === PHASES.PLAYING && !isCompleted

  return (
    <div className="level-seven">
      <div className="inversion-intro">
        <p className="puzzle-instruction" id="level-seven-instruction">
          반대로 움직이는 커서로 세 개의 신호를 순서대로 활성화하세요.
        </p>
        <p className="inversion-rule">입력 방향이 반전됩니다.</p>
        {(phase === PHASES.READY || isCompleted) && (
          <button
            className="primary-button inversion-start"
            type="button"
            disabled={isCompleted}
            onClick={handleStart}
          >
            역전 장치 시작
          </button>
        )}
      </div>

      <div className="signal-console">
        <div className="signal-console__status" aria-live="polite">
          <span>
            {phase === PHASES.READY
              ? '장치 대기'
              : `신호 ${Math.min(currentTargetIndex + 1, TARGETS.length)} / ${TARGETS.length}`}
          </span>
          <span>입력: {inputMode === 'pointer' ? '포인터' : inputMode === 'controls' ? '가상 패드' : '키보드'}</span>
        </div>

        <div
          className={`signal-arena${isArenaFailed ? ' is-failed' : ''}`}
          data-input-mode={inputMode}
          data-phase={phase}
          ref={arenaRef}
          role="application"
          tabIndex={canPlay ? 0 : -1}
          aria-label="반전 커서 경기장. 방향키는 반대로 이동하고 Enter 또는 Space로 신호를 활성화합니다."
          aria-describedby="level-seven-instruction level-seven-feedback level-seven-direction"
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          onKeyDown={handleArenaKeyDown}
        >
          <span className="signal-arena__grid" aria-hidden="true" />
          <span className="signal-arena__scanline" aria-hidden="true" />

          {TARGETS.map((target, index) => {
            const targetPosition = {
              x: arenaSize.width * target.xRatio,
              y: arenaSize.height * target.yRatio,
            }
            const isTargetCompleted = completedTargets.includes(index)
            const isTargetActive =
              canPlay && index === currentTargetIndex
            const targetState = isTargetCompleted
              ? '연결 완료'
              : isTargetActive
                ? '활성 목표'
                : '잠김'

            return (
              <span
                className={`signal-target${isTargetCompleted ? ' is-completed' : ''}${isTargetActive ? ' is-active' : ''}`}
                key={index}
                role="img"
                aria-label={`${index + 1}번 신호, ${targetState}`}
                aria-current={isTargetActive ? 'step' : undefined}
                style={{
                  left: `${targetPosition.x}px`,
                  top: `${targetPosition.y}px`,
                }}
              >
                <span aria-hidden="true">
                  {isTargetCompleted ? '✓' : index + 1}
                </span>
              </span>
            )
          })}

          {(canPlay || isCompleted) && (
            <span
              className="virtual-cursor"
              aria-hidden="true"
              style={{
                left: `${cursorPosition.x}px`,
                top: `${cursorPosition.y}px`,
              }}
            >
              <span>VIRTUAL</span>
            </span>
          )}

          {canPlay && (
            <span
              className="target-vector"
              aria-hidden="true"
              style={{
                '--vector-x': `${activeTargetPosition.x}px`,
                '--vector-y': `${activeTargetPosition.y}px`,
              }}
            />
          )}
        </div>

        <p
          className="signal-feedback"
          id="level-seven-feedback"
          role="status"
          aria-live="polite"
        >
          {feedbackMessage}
        </p>
        <p
          className="direction-guide"
          id="level-seven-direction"
          aria-live="polite"
        >
          {canPlay ? directionMessage : ''}
        </p>
      </div>

      <div className="inversion-controls" aria-label="가상 반전 방향 패드">
        <button
          className="inversion-key inversion-key--up"
          type="button"
          aria-label="위쪽 입력, 가상 커서는 아래쪽으로 이동"
          disabled={!canPlay || isInputLocked}
          onClick={() => moveCursor(0, KEYBOARD_STEP, 'controls')}
        >
          ↑
        </button>
        <button
          className="inversion-key inversion-key--left"
          type="button"
          aria-label="왼쪽 입력, 가상 커서는 오른쪽으로 이동"
          disabled={!canPlay || isInputLocked}
          onClick={() => moveCursor(KEYBOARD_STEP, 0, 'controls')}
        >
          ←
        </button>
        <button
          className="inversion-key inversion-key--activate"
          type="button"
          disabled={!canPlay || isInputLocked}
          onClick={() => {
            setInteractionMode('controls')
            attemptActivation()
          }}
        >
          활성화
        </button>
        <button
          className="inversion-key inversion-key--right"
          type="button"
          aria-label="오른쪽 입력, 가상 커서는 왼쪽으로 이동"
          disabled={!canPlay || isInputLocked}
          onClick={() => moveCursor(-KEYBOARD_STEP, 0, 'controls')}
        >
          →
        </button>
        <button
          className="inversion-key inversion-key--down"
          type="button"
          aria-label="아래쪽 입력, 가상 커서는 위쪽으로 이동"
          disabled={!canPlay || isInputLocked}
          onClick={() => moveCursor(0, -KEYBOARD_STEP, 'controls')}
        >
          ↓
        </button>
      </div>
    </div>
  )
}

export default LevelSeven
