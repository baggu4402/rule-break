import { useCallback, useEffect, useRef, useState } from 'react'
import { getColor } from '../data/levelEightLogic.js'
import {
  LEVEL_NINE_ROUNDS,
  createLevelNineOptions,
  getCorrectOptions,
  isOptionCorrect,
  validateRoundConfig,
} from '../data/levelNineLogic.js'

const PHASES = {
  READY: 'ready',
  PLAYING: 'playing',
  TRANSITIONING: 'transitioning',
  COMPLETED: 'completed',
}

const POINTER_PROXIMITY = 105
const MOVE_COOLDOWN = 220
const MINIMUM_TRAVEL_DISTANCE = 100
const POSITION_PADDING = 12
const COLLISION_GAP = 14
const POINTER_FAILURE_LOCK = 650
const KEYBOARD_RESULT_LOCK = 700

function clamp(value, minimum, maximum) {
  return Math.min(Math.max(value, minimum), maximum)
}

function isEditableTarget(target) {
  return (
    target instanceof HTMLElement &&
    (target.matches('input, textarea, select') || target.isContentEditable)
  )
}

function getPositionBounds(arena, button) {
  const halfWidth = button.offsetWidth / 2
  const halfHeight = button.offsetHeight / 2
  const minX = Math.min(
    halfWidth + POSITION_PADDING,
    arena.clientWidth / 2,
  )
  const minY = Math.min(
    halfHeight + POSITION_PADDING,
    arena.clientHeight / 2,
  )

  return {
    minX,
    maxX: Math.max(minX, arena.clientWidth - halfWidth - POSITION_PADDING),
    minY,
    maxY: Math.max(minY, arena.clientHeight - halfHeight - POSITION_PADDING),
  }
}

function positionFromRatio(position, arena) {
  return {
    x: arena.clientWidth * position.x,
    y: arena.clientHeight * position.y,
  }
}

function clampButtonPosition(position, arena, button) {
  const bounds = getPositionBounds(arena, button)

  return {
    x: clamp(position.x, bounds.minX, bounds.maxX),
    y: clamp(position.y, bounds.minY, bounds.maxY),
  }
}

function getFailureMessage(feedbackType) {
  if (feedbackType === 'word') {
    return '표시 색에 판단을 빼앗겼습니다.'
  }

  if (feedbackType === 'ink') {
    return '글자의 의미에 판단을 빼앗겼습니다.'
  }

  return '두 조건 중 하나만 확인했습니다.'
}

function LevelNine({ isCompleted, onFail, onComplete }) {
  const initialRoundIndex = isCompleted ? LEVEL_NINE_ROUNDS.length - 1 : 0
  const initialOptions = isCompleted
    ? createLevelNineOptions(initialRoundIndex)
    : []
  const initialCorrectOption = isCompleted
    ? getCorrectOptions(
        initialOptions,
        LEVEL_NINE_ROUNDS[initialRoundIndex],
      )[0]
    : null
  const arenaRef = useRef(null)
  const buttonRefs = useRef(new Map())
  const completedRef = useRef(isCompleted)
  const completionHandledRef = useRef(isCompleted)
  const inputLockedRef = useRef(isCompleted)
  const phaseRef = useRef(
    isCompleted ? PHASES.COMPLETED : PHASES.READY,
  )
  const currentRoundIndexRef = useRef(initialRoundIndex)
  const optionsRef = useRef(initialOptions)
  const positionsRef = useRef({})
  const focusedOptionIdRef = useRef(null)
  const virtualFocusPendingRef = useRef(null)
  const transitionTimerRef = useRef(null)
  const movementCooldownsRef = useRef(new Map())
  const resizeObserverRef = useRef(null)
  const animationFrameRef = useRef(null)
  const resizeFrameRef = useRef(null)
  const focusFrameRef = useRef(null)
  const pendingPointerRef = useRef(null)
  const shuffleStepRef = useRef(0)
  const mountedRef = useRef(false)
  const onFailRef = useRef(onFail)
  const onCompleteRef = useRef(onComplete)
  const [phase, setPhase] = useState(
    isCompleted ? PHASES.COMPLETED : PHASES.READY,
  )
  const [currentRoundIndex, setCurrentRoundIndex] = useState(initialRoundIndex)
  const [options, setOptions] = useState(initialOptions)
  const [positions, setPositions] = useState({})
  const [focusedOptionId, setFocusedOptionId] = useState(null)
  const [focusSource, setFocusSource] = useState(null)
  const [selectedOptionId, setSelectedOptionId] = useState(
    initialCorrectOption?.id ?? null,
  )
  const [incorrectOptionId, setIncorrectOptionId] = useState(null)
  const [feedbackMessage, setFeedbackMessage] = useState(
    isCompleted
      ? '모든 복합 규칙을 통과했습니다.'
      : '이미 배운 규칙들이 동시에 적용됩니다.',
  )
  const [isInputLocked, setIsInputLocked] = useState(isCompleted)
  const [colorAssistEnabled, setColorAssistEnabled] = useState(false)

  const round = LEVEL_NINE_ROUNDS[currentRoundIndex]
  const canPlay = phase === PHASES.PLAYING && !isCompleted

  useEffect(() => {
    onFailRef.current = onFail
    onCompleteRef.current = onComplete
  }, [onFail, onComplete])

  const clearTransitionTimer = useCallback(() => {
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current)
      transitionTimerRef.current = null
    }
  }, [])

  const cancelPointerFrame = useCallback(() => {
    if (animationFrameRef.current !== null) {
      window.cancelAnimationFrame(animationFrameRef.current)
      animationFrameRef.current = null
    }
    pendingPointerRef.current = null
  }, [])

  const updatePositions = useCallback((nextPositions) => {
    positionsRef.current = nextPositions
    setPositions(nextPositions)
  }, [])

  const createPositionsFromRatios = useCallback((roundOptions, offset = 0) => {
    const arena = arenaRef.current

    if (!arena || roundOptions.length === 0) {
      return {}
    }

    const layouts = roundOptions.map((option) => option.position)

    return Object.fromEntries(
      roundOptions.map((option, optionIndex) => {
        const layout = layouts[(optionIndex + offset) % layouts.length]
        const button = buttonRefs.current.get(option.id)
        const pixelPosition = positionFromRatio(layout, arena)

        return [
          option.id,
          button
            ? clampButtonPosition(pixelPosition, arena, button)
            : pixelPosition,
        ]
      }),
    )
  }, [])

  const focusArena = useCallback(() => {
    focusedOptionIdRef.current = null
    virtualFocusPendingRef.current = null
    setFocusedOptionId(null)
    setFocusSource(null)
    arenaRef.current?.focus({ preventScroll: true })
  }, [])

  const moveOption = useCallback(
    (optionId) => {
      if (
        phaseRef.current !== PHASES.PLAYING ||
        completedRef.current ||
        inputLockedRef.current ||
        focusedOptionIdRef.current === optionId
      ) {
        return
      }

      const now = performance.now()
      const previousMove = movementCooldownsRef.current.get(optionId) ?? 0

      if (now - previousMove < MOVE_COOLDOWN) {
        return
      }

      const arena = arenaRef.current
      const button = buttonRefs.current.get(optionId)

      if (!arena || !button) {
        return
      }

      const currentPositions = positionsRef.current
      const currentPosition = currentPositions[optionId]

      if (!currentPosition) {
        return
      }

      const bounds = getPositionBounds(arena, button)
      const otherOptions = optionsRef.current.filter(
        (option) => option.id !== optionId,
      )
      let bestCandidate = null
      let bestDistance = 0

      for (let attempt = 0; attempt < 18; attempt += 1) {
        const candidate = {
          x: bounds.minX + Math.random() * (bounds.maxX - bounds.minX),
          y: bounds.minY + Math.random() * (bounds.maxY - bounds.minY),
        }
        const travelDistance = Math.hypot(
          candidate.x - currentPosition.x,
          candidate.y - currentPosition.y,
        )
        const avoidsOtherOptions = otherOptions.every((otherOption) => {
          const otherButton = buttonRefs.current.get(otherOption.id)
          const otherPosition =
            currentPositions[otherOption.id] ??
            positionFromRatio(otherOption.position, arena)

          if (!otherButton) {
            return true
          }

          const overlapsHorizontally =
            Math.abs(candidate.x - otherPosition.x) <
            (button.offsetWidth + otherButton.offsetWidth) / 2 + COLLISION_GAP
          const overlapsVertically =
            Math.abs(candidate.y - otherPosition.y) <
            (button.offsetHeight + otherButton.offsetHeight) / 2 + COLLISION_GAP

          return !(overlapsHorizontally && overlapsVertically)
        })

        if (avoidsOtherOptions && travelDistance > bestDistance) {
          bestCandidate = candidate
          bestDistance = travelDistance
        }

        if (
          avoidsOtherOptions &&
          travelDistance >= MINIMUM_TRAVEL_DISTANCE
        ) {
          break
        }
      }

      if (!bestCandidate || bestDistance < MINIMUM_TRAVEL_DISTANCE / 2) {
        return
      }

      movementCooldownsRef.current.set(optionId, now)
      updatePositions({
        ...currentPositions,
        [optionId]: bestCandidate,
      })
    },
    [updatePositions],
  )

  const repositionAllOptions = useCallback(() => {
    const roundOptions = optionsRef.current

    if (roundOptions.length === 0) {
      return
    }

    const offsets = [1, 3, 2]
    const offset = offsets[shuffleStepRef.current % offsets.length]
    shuffleStepRef.current += 1
    const nextPositions = createPositionsFromRatios(roundOptions, offset)
    const movedAt = performance.now()

    movementCooldownsRef.current.clear()
    roundOptions.forEach((option) => {
      movementCooldownsRef.current.set(option.id, movedAt)
    })
    updatePositions(nextPositions)
  }, [createPositionsFromRatios, updatePositions])

  const handleStart = () => {
    if (
      phaseRef.current !== PHASES.READY ||
      completedRef.current ||
      inputLockedRef.current ||
      !validateRoundConfig(LEVEL_NINE_ROUNDS[0], 0)
    ) {
      return
    }

    const firstOptions = createLevelNineOptions(0)
    const firstPositions = createPositionsFromRatios(firstOptions)
    optionsRef.current = firstOptions
    positionsRef.current = firstPositions
    currentRoundIndexRef.current = 0
    phaseRef.current = PHASES.PLAYING
    inputLockedRef.current = false
    movementCooldownsRef.current.clear()
    setOptions(firstOptions)
    setPositions(firstPositions)
    setCurrentRoundIndex(0)
    setSelectedOptionId(null)
    setIncorrectOptionId(null)
    setFeedbackMessage('기준을 판단하고 입력 방식을 선택하세요.')
    setIsInputLocked(false)
    setPhase(PHASES.PLAYING)
    window.cancelAnimationFrame(focusFrameRef.current)
    focusFrameRef.current = window.requestAnimationFrame(() => {
      focusFrameRef.current = null

      if (mountedRef.current && phaseRef.current === PHASES.PLAYING) {
        focusArena()
      }
    })
  }

  const handleKeyboardSelection = useCallback(
    (option) => {
      if (
        !option ||
        phaseRef.current !== PHASES.PLAYING ||
        completedRef.current ||
        inputLockedRef.current
      ) {
        return
      }

      const roundIndex = currentRoundIndexRef.current
      const activeRound = LEVEL_NINE_ROUNDS[roundIndex]
      inputLockedRef.current = true
      setIsInputLocked(true)
      setSelectedOptionId(option.id)
      clearTransitionTimer()

      if (!isOptionCorrect(option, activeRound)) {
        setIncorrectOptionId(option.id)
        setFeedbackMessage(getFailureMessage(activeRound.feedbackType))
        onFailRef.current()
        transitionTimerRef.current = window.setTimeout(() => {
          transitionTimerRef.current = null

          if (!mountedRef.current || completedRef.current) {
            return
          }

          inputLockedRef.current = false
          setIsInputLocked(false)
          setSelectedOptionId(null)
          setIncorrectOptionId(null)
          setFeedbackMessage('기준을 판단하고 입력 방식을 선택하세요.')
        }, KEYBOARD_RESULT_LOCK)
        return
      }

      phaseRef.current = PHASES.TRANSITIONING
      setIncorrectOptionId(null)
      setFeedbackMessage('두 규칙을 동시에 통과했습니다.')
      setPhase(PHASES.TRANSITIONING)
      focusArena()

      if (roundIndex === LEVEL_NINE_ROUNDS.length - 1) {
        if (completionHandledRef.current) {
          return
        }

        completionHandledRef.current = true
        completedRef.current = true
        phaseRef.current = PHASES.COMPLETED
        cancelPointerFrame()
        setPhase(PHASES.COMPLETED)
        setFeedbackMessage('모든 복합 규칙을 통과했습니다.')
        onCompleteRef.current()
        return
      }

      transitionTimerRef.current = window.setTimeout(() => {
        transitionTimerRef.current = null

        if (!mountedRef.current || completedRef.current) {
          return
        }

        const nextRoundIndex = roundIndex + 1
        const nextRound = LEVEL_NINE_ROUNDS[nextRoundIndex]

        if (!validateRoundConfig(nextRound, nextRoundIndex)) {
          return
        }

        const nextOptions = createLevelNineOptions(nextRoundIndex)
        const nextPositions = createPositionsFromRatios(nextOptions)
        currentRoundIndexRef.current = nextRoundIndex
        optionsRef.current = nextOptions
        positionsRef.current = nextPositions
        movementCooldownsRef.current.clear()
        inputLockedRef.current = false
        phaseRef.current = PHASES.PLAYING
        setCurrentRoundIndex(nextRoundIndex)
        setOptions(nextOptions)
        setPositions(nextPositions)
        setFocusedOptionId(null)
        setFocusSource(null)
        setSelectedOptionId(null)
        setIncorrectOptionId(null)
        setIsInputLocked(false)
        setFeedbackMessage('기준을 판단하고 입력 방식을 선택하세요.')
        setPhase(PHASES.PLAYING)
        arenaRef.current?.focus({ preventScroll: true })
      }, KEYBOARD_RESULT_LOCK)
    },
    [
      cancelPointerFrame,
      clearTransitionTimer,
      createPositionsFromRatios,
      focusArena,
    ],
  )

  const handlePointerFailure = useCallback(
    (event, option) => {
      if (
        phaseRef.current !== PHASES.PLAYING ||
        completedRef.current ||
        inputLockedRef.current
      ) {
        return
      }

      event.preventDefault()
      event.stopPropagation()
      inputLockedRef.current = true
      focusedOptionIdRef.current = null
      setFocusedOptionId(null)
      setFocusSource(null)
      setIsInputLocked(true)
      setSelectedOptionId(option.id)
      setIncorrectOptionId(option.id)
      setFeedbackMessage('손으로 잡는 방식은 이미 통하지 않습니다.')
      onFailRef.current()
      clearTransitionTimer()
      repositionAllOptions()
      transitionTimerRef.current = window.setTimeout(() => {
        transitionTimerRef.current = null

        if (!mountedRef.current || completedRef.current) {
          return
        }

        inputLockedRef.current = false
        setIsInputLocked(false)
        setSelectedOptionId(null)
        setIncorrectOptionId(null)
        setFeedbackMessage('기준을 판단하고 입력 방식을 선택하세요.')
      }, POINTER_FAILURE_LOCK)
    },
    [clearTransitionTimer, repositionAllOptions],
  )

  const handleArenaPointerMove = (event) => {
    if (
      event.pointerType === 'touch' ||
      !window.matchMedia('(pointer: fine)').matches ||
      phaseRef.current !== PHASES.PLAYING ||
      completedRef.current ||
      inputLockedRef.current
    ) {
      return
    }

    pendingPointerRef.current = {
      clientX: event.clientX,
      clientY: event.clientY,
    }

    if (animationFrameRef.current !== null) {
      return
    }

    animationFrameRef.current = window.requestAnimationFrame(() => {
      animationFrameRef.current = null
      const pointer = pendingPointerRef.current
      pendingPointerRef.current = null

      if (
        !pointer ||
        phaseRef.current !== PHASES.PLAYING ||
        inputLockedRef.current ||
        completedRef.current
      ) {
        return
      }

      let nearestOptionId = null
      let nearestDistance = Number.POSITIVE_INFINITY

      optionsRef.current.forEach((option) => {
        if (focusedOptionIdRef.current === option.id) {
          return
        }

        const button = buttonRefs.current.get(option.id)

        if (!button) {
          return
        }

        const rect = button.getBoundingClientRect()
        const distance = Math.hypot(
          pointer.clientX - (rect.left + rect.width / 2),
          pointer.clientY - (rect.top + rect.height / 2),
        )

        if (distance <= POINTER_PROXIMITY && distance < nearestDistance) {
          nearestOptionId = option.id
          nearestDistance = distance
        }
      })

      if (nearestOptionId) {
        moveOption(nearestOptionId)
      }
    })
  }

  const handleVirtualFocus = (direction) => {
    if (!canPlay || inputLockedRef.current || optionsRef.current.length === 0) {
      return
    }

    const currentIndex = optionsRef.current.findIndex(
      (option) => option.id === focusedOptionIdRef.current,
    )
    const nextIndex =
      currentIndex === -1
        ? direction > 0
          ? 0
          : optionsRef.current.length - 1
        : (currentIndex + direction + optionsRef.current.length) %
          optionsRef.current.length
    const nextOption = optionsRef.current[nextIndex]
    const button = buttonRefs.current.get(nextOption.id)
    virtualFocusPendingRef.current = nextOption.id
    focusedOptionIdRef.current = nextOption.id
    setFocusedOptionId(nextOption.id)
    setFocusSource('virtual')
    setFeedbackMessage(`${nextIndex + 1}번 신호를 잠갔습니다.`)
    button?.focus({ preventScroll: true })
  }

  const handleVirtualEnter = () => {
    if (!canPlay || inputLockedRef.current) {
      return
    }

    const option = optionsRef.current.find(
      (candidate) => candidate.id === focusedOptionIdRef.current,
    )

    if (!option) {
      setFeedbackMessage('먼저 TAB으로 신호를 선택하세요.')
      return
    }

    handleKeyboardSelection(option)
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
      inputLockedRef.current = true
      phaseRef.current = PHASES.COMPLETED
      clearTransitionTimer()
      cancelPointerFrame()
    }
  }, [cancelPointerFrame, clearTransitionTimer, isCompleted])

  useEffect(() => {
    if (isCompleted) {
      return undefined
    }

    const handleGlobalKeyDown = (event) => {
      if (
        completedRef.current ||
        inputLockedRef.current ||
        phaseRef.current !== PHASES.PLAYING ||
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        isEditableTarget(event.target) ||
        !/^[1-4]$/.test(event.key)
      ) {
        return
      }

      const option = optionsRef.current[Number(event.key) - 1]

      if (!option) {
        return
      }

      event.preventDefault()
      handleKeyboardSelection(option)
    }

    document.addEventListener('keydown', handleGlobalKeyDown)

    return () => {
      document.removeEventListener('keydown', handleGlobalKeyDown)
    }
  }, [handleKeyboardSelection, isCompleted])

  useEffect(() => {
    const arena = arenaRef.current

    if (!arena) {
      return undefined
    }

    const observer = new ResizeObserver(() => {
      window.cancelAnimationFrame(resizeFrameRef.current)
      resizeFrameRef.current = window.requestAnimationFrame(() => {
        resizeFrameRef.current = null
        const currentOptions = optionsRef.current

        if (currentOptions.length === 0) {
          return
        }

        const nextPositions = Object.fromEntries(
          currentOptions.map((option) => {
            const button = buttonRefs.current.get(option.id)
            const resizedPosition = positionFromRatio(option.position, arena)

            return [
              option.id,
              button
                ? clampButtonPosition(resizedPosition, arena, button)
                : resizedPosition,
            ]
          }),
        )

        updatePositions(nextPositions)
      })
    })

    resizeObserverRef.current = observer
    observer.observe(arena)

    return () => {
      observer.disconnect()
      resizeObserverRef.current = null
      window.cancelAnimationFrame(resizeFrameRef.current)
      resizeFrameRef.current = null
    }
  }, [phase, updatePositions])

  useEffect(
    () => () => {
      clearTransitionTimer()
      cancelPointerFrame()
      window.cancelAnimationFrame(resizeFrameRef.current)
      window.cancelAnimationFrame(focusFrameRef.current)
      movementCooldownsRef.current.clear()
      buttonRefs.current.clear()
    },
    [cancelPointerFrame, clearTransitionTimer],
  )

  const showPuzzle = phase !== PHASES.READY
  const controlsDisabled = !canPlay || isInputLocked

  return (
    <div className="level-nine" data-phase={phase}>
      <div className="compound-intro">
        <p className="puzzle-instruction">
          기준에 맞는 신호를 키보드로 선택하세요.
        </p>
        {phase === PHASES.READY && (
          <>
            <p className="compound-warning">
              이미 배운 규칙들이 동시에 적용됩니다.
            </p>
            <button
              className="primary-button compound-start"
              type="button"
              onClick={handleStart}
            >
              복합 규칙 시작
            </button>
          </>
        )}
      </div>

      {showPuzzle && (
        <section
          className="compound-console"
          aria-labelledby="compound-round-instruction"
        >
          <div className="compound-console__status">
            <span>복합 판별 {currentRoundIndex + 1} / {LEVEL_NINE_ROUNDS.length}</span>
            <span aria-hidden="true">KEYBOARD AUTH / 1 2 3 4</span>
          </div>

          <div className="compound-console__toolbar">
            <p className="compound-assist-status" aria-live="polite">
              색상 보조 {colorAssistEnabled ? '켜짐' : '꺼짐'}
            </p>
            <button
              className="stroop-assist-toggle"
              type="button"
              aria-pressed={colorAssistEnabled}
              disabled={phase === PHASES.COMPLETED}
              onClick={() => setColorAssistEnabled((enabled) => !enabled)}
            >
              색상 보조
            </button>
          </div>

          <h3
            className="compound-round-instruction"
            id="compound-round-instruction"
            aria-live="polite"
          >
            {round.instruction}
          </h3>

          <div
            className="compound-arena"
            ref={arenaRef}
            role="group"
            tabIndex={canPlay ? 0 : -1}
            aria-label="복합 규칙 신호 경기장. Tab으로 신호를 선택하고 Enter 또는 Space로 판정합니다."
            aria-describedby="compound-round-instruction compound-feedback"
            onPointerMove={handleArenaPointerMove}
          >
            <span className="compound-arena__grid" aria-hidden="true" />
            {options.map((option, optionIndex) => {
              const wordColor = getColor(option.wordColorId)
              const inkColor = getColor(option.inkColorId)
              const position = positions[option.id]
              const isFocused = focusedOptionId === option.id
              const isIncorrect = incorrectOptionId === option.id
              const isCorrect =
                selectedOptionId === option.id &&
                !isIncorrect &&
                isOptionCorrect(option, round)
              const optionClasses = [
                'compound-signal',
                isFocused ? 'is-focused' : '',
                isFocused && focusSource === 'virtual'
                  ? 'is-virtual-focused'
                  : '',
                isCorrect ? 'is-correct' : '',
                isIncorrect ? 'is-incorrect' : '',
              ]
                .filter(Boolean)
                .join(' ')
              const style = position
                ? { left: `${position.x}px`, top: `${position.y}px` }
                : {
                    left: `${option.position.x * 100}%`,
                    top: `${option.position.y * 100}%`,
                  }

              return (
                <button
                  className={optionClasses}
                  key={option.id}
                  ref={(button) => {
                    if (button) {
                      buttonRefs.current.set(option.id, button)
                    } else {
                      buttonRefs.current.delete(option.id)
                    }
                  }}
                  type="button"
                  aria-label={`${optionIndex + 1}번 신호, 글자 ${wordColor.label}, 표시 색 ${inkColor.label}`}
                  disabled={controlsDisabled}
                  style={style}
                  onPointerDown={(event) =>
                    handlePointerFailure(event, option)
                  }
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      handleKeyboardSelection(option)
                    }
                  }}
                  onFocus={() => {
                    const isVirtualFocus =
                      virtualFocusPendingRef.current === option.id
                    virtualFocusPendingRef.current = null
                    focusedOptionIdRef.current = option.id
                    setFocusedOptionId(option.id)
                    setFocusSource(isVirtualFocus ? 'virtual' : 'keyboard')
                  }}
                  onBlur={() => {
                    if (focusedOptionIdRef.current === option.id) {
                      focusedOptionIdRef.current = null
                      setFocusedOptionId(null)
                      setFocusSource(null)
                    }
                  }}
                >
                  <span className="compound-signal__number" aria-hidden="true">
                    SIGNAL {optionIndex + 1}
                  </span>
                  <span
                    className="compound-signal__word"
                    style={{ '--ink-color': inkColor.cssColor }}
                    aria-hidden="true"
                  >
                    {wordColor.label}
                  </span>
                  {colorAssistEnabled && (
                    <span className="compound-signal__ink-code" aria-hidden="true">
                      INK / {inkColor.shortCode}
                    </span>
                  )}
                  <span className="compound-signal__result" aria-hidden="true">
                    {isFocused &&
                      (focusSource === 'virtual' ? 'VIRTUAL LOCK' : 'LOCKED')}
                    {isCorrect && 'RULE MATCH'}
                    {isIncorrect && 'ACCESS DENIED'}
                  </span>
                </button>
              )
            })}
          </div>

          <p
            className="compound-feedback"
            id="compound-feedback"
            role="status"
            aria-live="polite"
          >
            {feedbackMessage}
          </p>

          <div className="compound-keyboard" aria-label="모바일 가상 키보드">
            <button
              className="compound-key"
              type="button"
              aria-label="다음 신호로 가상 포커스 이동"
              disabled={controlsDisabled}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => handleVirtualFocus(1)}
            >
              TAB
            </button>
            <button
              className="compound-key"
              type="button"
              aria-label="이전 신호로 가상 포커스 이동"
              disabled={controlsDisabled}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => handleVirtualFocus(-1)}
            >
              SHIFT+TAB
            </button>
            <button
              className="compound-key compound-key--enter"
              type="button"
              aria-label="가상 포커스된 신호 판정"
              disabled={controlsDisabled}
              onPointerDown={(event) => event.preventDefault()}
              onClick={handleVirtualEnter}
            >
              ENTER
            </button>
          </div>
        </section>
      )}
    </div>
  )
}

export default LevelNine
