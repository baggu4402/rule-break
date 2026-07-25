import { useCallback, useEffect, useRef, useState } from 'react'

const PHASES = {
  READY: 'ready',
  SHOWING: 'showing',
  INPUT: 'input',
  ROUND_SUCCESS: 'roundSuccess',
  FAILED: 'failed',
  COMPLETED: 'completed',
}

const PADS = [
  { id: 0, name: '원', symbol: '●' },
  { id: 1, name: '삼각형', symbol: '▲' },
  { id: 2, name: '사각형', symbol: '■' },
  { id: 3, name: '마름모', symbol: '◆' },
]

const ROUND_LENGTHS = [3, 4, 5]
const START_DELAY = 500
const ACTIVE_DURATION = 450
const BETWEEN_PAD_DELAY = 200
const INPUT_START_DELAY = 300
const FAILURE_REPLAY_DELAY = 900
const NEXT_ROUND_DELAY = 700
const INPUT_FLASH_DURATION = 200

function generateSequence(length) {
  const nextSequence = []

  while (nextSequence.length < length) {
    const nextPad = Math.floor(Math.random() * PADS.length)

    if (nextPad !== nextSequence.at(-1)) {
      nextSequence.push(nextPad)
    }
  }

  return nextSequence
}

function LevelFour({ isCompleted, onFail, onComplete }) {
  const initialPhase = isCompleted ? PHASES.COMPLETED : PHASES.READY
  const initialRound = isCompleted ? ROUND_LENGTHS.length : 1
  const timersRef = useRef(new Set())
  const mountedRef = useRef(false)
  const playbackIdRef = useRef(0)
  const inputLockedRef = useRef(true)
  const inputIndexRef = useRef(0)
  const roundRef = useRef(initialRound)
  const sequenceRef = useRef([])
  const phaseRef = useRef(initialPhase)
  const completedRef = useRef(isCompleted)
  const completionHandledRef = useRef(isCompleted)
  const flashIdRef = useRef(0)
  const resumeModeRef = useRef(null)
  const onFailRef = useRef(onFail)
  const onCompleteRef = useRef(onComplete)
  const [round, setRound] = useState(initialRound)
  const [sequence, setSequence] = useState([])
  const [userInput, setUserInput] = useState(
    isCompleted ? Array(ROUND_LENGTHS.at(-1)).fill(null) : [],
  )
  const [phase, setPhase] = useState(initialPhase)
  const [activePad, setActivePad] = useState(null)
  const [correctPad, setCorrectPad] = useState(null)
  const [wrongPad, setWrongPad] = useState(null)
  const [feedbackMessage, setFeedbackMessage] = useState(
    isCompleted
      ? '모든 순서를 기억했습니다.'
      : '준비되면 신호를 확인하세요.',
  )

  useEffect(() => {
    onFailRef.current = onFail
    onCompleteRef.current = onComplete
  }, [onFail, onComplete])

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((timerId) => window.clearTimeout(timerId))
    timersRef.current.clear()
  }, [])

  const schedule = useCallback((callback, delay) => {
    const timerId = window.setTimeout(() => {
      timersRef.current.delete(timerId)

      if (mountedRef.current) {
        callback()
      }
    }, delay)

    timersRef.current.add(timerId)
    return timerId
  }, [])

  const invalidatePlayback = useCallback(() => {
    playbackIdRef.current += 1
    clearTimers()
    return playbackIdRef.current
  }, [clearTimers])

  const transitionTo = useCallback((nextPhase) => {
    phaseRef.current = nextPhase
    setPhase(nextPhase)
  }, [])

  const playSequence = useCallback(
    (roundSequence, initialDelay = 0) => {
      const playbackId = invalidatePlayback()
      sequenceRef.current = roundSequence
      inputLockedRef.current = true
      inputIndexRef.current = 0
      setSequence(roundSequence)
      setUserInput([])
      setActivePad(null)
      setCorrectPad(null)
      setWrongPad(null)
      setFeedbackMessage('신호 재생 중')
      transitionTo(PHASES.SHOWING)

      const isCurrentPlayback = () =>
        mountedRef.current &&
        playbackIdRef.current === playbackId &&
        !completedRef.current &&
        !document.hidden

      const beginInput = () => {
        if (!isCurrentPlayback()) {
          return
        }

        inputLockedRef.current = false
        inputIndexRef.current = 0
        setUserInput([])
        setFeedbackMessage('같은 순서로 선택하세요.')
        transitionTo(PHASES.INPUT)
      }

      const showPad = (sequenceIndex) => {
        if (!isCurrentPlayback()) {
          return
        }

        setActivePad(roundSequence[sequenceIndex])
        schedule(() => {
          if (!isCurrentPlayback()) {
            return
          }

          setActivePad(null)

          if (sequenceIndex + 1 < roundSequence.length) {
            schedule(
              () => showPad(sequenceIndex + 1),
              BETWEEN_PAD_DELAY,
            )
            return
          }

          schedule(beginInput, INPUT_START_DELAY)
        }, ACTIVE_DURATION)
      }

      schedule(() => showPad(0), initialDelay)
    },
    [invalidatePlayback, schedule, transitionTo],
  )

  const advanceRound = useCallback(() => {
    if (completedRef.current) {
      return
    }

    const nextRound = roundRef.current + 1
    const nextSequence = generateSequence(ROUND_LENGTHS[nextRound - 1])
    roundRef.current = nextRound
    sequenceRef.current = nextSequence
    setRound(nextRound)
    setSequence(nextSequence)
    setUserInput([])
    playSequence(nextSequence)
  }, [playSequence])

  const completeLevel = useCallback(() => {
    if (completedRef.current || completionHandledRef.current) {
      return
    }

    completionHandledRef.current = true
    completedRef.current = true
    inputLockedRef.current = true
    invalidatePlayback()
    setActivePad(null)
    setCorrectPad(null)
    setWrongPad(null)
    setFeedbackMessage('모든 순서를 기억했습니다.')
    transitionTo(PHASES.COMPLETED)
    onCompleteRef.current()
  }, [invalidatePlayback, transitionTo])

  const handlePadInput = useCallback(
    (padId) => {
      if (
        completedRef.current ||
        inputLockedRef.current ||
        phaseRef.current !== PHASES.INPUT
      ) {
        return
      }

      const expectedPad = sequenceRef.current[inputIndexRef.current]
      flashIdRef.current += 1
      const flashId = flashIdRef.current

      if (padId !== expectedPad) {
        inputLockedRef.current = true
        inputIndexRef.current = 0
        onFailRef.current()
        setUserInput([])
        setCorrectPad(null)
        setWrongPad(padId)
        setFeedbackMessage('순서가 어긋났습니다. 다시 확인하세요.')
        transitionTo(PHASES.FAILED)
        schedule(() => {
          if (flashIdRef.current === flashId) {
            setWrongPad(null)
          }
        }, INPUT_FLASH_DURATION)
        schedule(
          () => playSequence(sequenceRef.current),
          FAILURE_REPLAY_DELAY,
        )
        return
      }

      const nextInputIndex = inputIndexRef.current + 1
      inputIndexRef.current = nextInputIndex
      setUserInput((currentInput) => [...currentInput, padId])
      setWrongPad(null)
      setCorrectPad(padId)
      schedule(() => {
        if (flashIdRef.current === flashId) {
          setCorrectPad(null)
        }
      }, INPUT_FLASH_DURATION)

      if (nextInputIndex < sequenceRef.current.length) {
        return
      }

      inputLockedRef.current = true

      if (roundRef.current === ROUND_LENGTHS.length) {
        completeLevel()
        return
      }

      setFeedbackMessage('순서를 기억했습니다.')
      transitionTo(PHASES.ROUND_SUCCESS)
      schedule(advanceRound, NEXT_ROUND_DELAY)
    },
    [advanceRound, completeLevel, playSequence, schedule, transitionTo],
  )

  const handleStart = () => {
    if (
      completedRef.current ||
      phaseRef.current !== PHASES.READY ||
      !inputLockedRef.current
    ) {
      return
    }

    const firstSequence = generateSequence(ROUND_LENGTHS[0])
    roundRef.current = 1
    sequenceRef.current = firstSequence
    setRound(1)
    setSequence(firstSequence)
    playSequence(firstSequence, START_DELAY)
  }

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
      inputLockedRef.current = true
      invalidatePlayback()
    }
  }, [invalidatePlayback])

  useEffect(() => {
    completedRef.current = isCompleted

    if (isCompleted) {
      completionHandledRef.current = true
      inputLockedRef.current = true
      invalidatePlayback()
    }
  }, [invalidatePlayback, isCompleted])

  useEffect(() => {
    if (isCompleted) {
      return undefined
    }

    const handleKeyDown = (event) => {
      if (
        phaseRef.current !== PHASES.INPUT ||
        inputLockedRef.current ||
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      ) {
        return
      }

      const padIndex = Number(event.key) - 1

      if (padIndex >= 0 && padIndex < PADS.length) {
        event.preventDefault()
        handlePadInput(padIndex)
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [handlePadInput, isCompleted])

  useEffect(() => {
    if (isCompleted) {
      return undefined
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        const currentPhase = phaseRef.current

        if (
          currentPhase === PHASES.SHOWING ||
          currentPhase === PHASES.INPUT ||
          currentPhase === PHASES.FAILED
        ) {
          resumeModeRef.current = 'replay'
          inputLockedRef.current = true
          inputIndexRef.current = 0
          invalidatePlayback()
          setActivePad(null)
          setCorrectPad(null)
          setWrongPad(null)
          setUserInput([])
          setFeedbackMessage('신호를 다시 준비합니다.')
          transitionTo(PHASES.SHOWING)
        } else if (currentPhase === PHASES.ROUND_SUCCESS) {
          resumeModeRef.current = 'advance'
          inputLockedRef.current = true
          invalidatePlayback()
        }

        return
      }

      const resumeMode = resumeModeRef.current
      resumeModeRef.current = null

      if (resumeMode === 'replay' && sequenceRef.current.length > 0) {
        playSequence(sequenceRef.current, INPUT_START_DELAY)
      } else if (resumeMode === 'advance') {
        advanceRound()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [
    advanceRound,
    invalidatePlayback,
    isCompleted,
    playSequence,
    transitionTo,
  ])

  const targetLength = sequence.length || ROUND_LENGTHS[round - 1]
  const canAcceptInput = phase === PHASES.INPUT && !isCompleted

  return (
    <div className="level-four" data-phase={phase}>
      <p className="puzzle-instruction">빛난 순서를 기억하세요.</p>

      <div className="memory-status" aria-live="polite">
        <span>라운드 {round} / {ROUND_LENGTHS.length}</span>
        <span>입력 {userInput.length} / {targetLength}</span>
      </div>

      <div className="memory-grid" aria-label="순서 기억 도형 패드">
        {PADS.map((pad, index) => {
          const padClasses = [
            'memory-pad',
            activePad === pad.id ? 'is-active' : '',
            correctPad === pad.id ? 'is-correct' : '',
            wrongPad === pad.id ? 'is-wrong' : '',
          ]
            .filter(Boolean)
            .join(' ')

          return (
            <button
              className={padClasses}
              data-pad-index={pad.id}
              key={pad.id}
              type="button"
              aria-label={`${index + 1}번 ${pad.name} 패드`}
              disabled={!canAcceptInput}
              onClick={() => handlePadInput(pad.id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  handlePadInput(pad.id)
                }
              }}
            >
              <span className="memory-pad__shortcut" aria-hidden="true">
                {index + 1}
              </span>
              <span className="memory-pad__shape" aria-hidden="true">
                {pad.symbol}
              </span>
              <span className="memory-pad__name">{pad.name}</span>
            </button>
          )
        })}
      </div>

      <p className="memory-feedback" role="status" aria-live="polite">
        {feedbackMessage}
      </p>

      {phase === PHASES.READY && !isCompleted && (
        <button
          className="primary-button memory-start"
          type="button"
          onClick={handleStart}
        >
          시작
        </button>
      )}

      <p className="memory-shortcuts">키보드: 1 2 3 4</p>
    </div>
  )
}

export default LevelFour
