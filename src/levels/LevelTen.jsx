import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ARCHIVE_FRAGMENTS,
  getFinalCommand,
  getInitialFragmentOrder,
  isFragmentOrderCorrect,
} from '../data/fragments.js'

const PHASES = {
  READY: 'ready',
  ARRANGING: 'arranging',
  ORDER_VERIFIED: 'orderVerified',
  PASSWORD: 'password',
  ENDING: 'ending',
}

const ORDER_FAILURE_LOCK = 700
const ORDER_SUCCESS_DELAY = 520
const COMMAND_FAILURE_LOCK = 650
const COMMAND_MAX_LENGTH = 12

function getCommandValidationMessage(command) {
  const trimmedCommand = command.trim()

  if (trimmedCommand.length === 0) {
    return '영문 명령어를 입력하세요.'
  }

  if (trimmedCommand.length > COMMAND_MAX_LENGTH) {
    return '명령어가 너무 깁니다.'
  }

  if (!/^[A-Za-z]+$/.test(trimmedCommand)) {
    return '영문 알파벳만 사용할 수 있습니다.'
  }

  return ''
}

function LevelTen({ isCompleted, onFail, onComplete, completedLevels }) {
  const completedLevelSet = new Set(
    Array.isArray(completedLevels)
      ? completedLevels.filter(Number.isInteger)
      : [],
  )
  const unlockedFragments = ARCHIVE_FRAGMENTS.filter((fragment) =>
    completedLevelSet.has(fragment.sourceLevel),
  )
  const hasAllFragments =
    unlockedFragments.length === ARCHIVE_FRAGMENTS.length
  const completedRef = useRef(isCompleted)
  const completionHandledRef = useRef(isCompleted)
  const inputLockedRef = useRef(isCompleted)
  const phaseRef = useRef(
    isCompleted ? PHASES.ENDING : PHASES.READY,
  )
  const fragmentsRef = useRef([])
  const unlockTimerRef = useRef(null)
  const focusFrameRef = useRef(null)
  const mountedRef = useRef(false)
  const cardRefs = useRef(new Map())
  const commandInputRef = useRef(null)
  const onFailRef = useRef(onFail)
  const onCompleteRef = useRef(onComplete)
  const [phase, setPhase] = useState(
    isCompleted ? PHASES.ENDING : PHASES.READY,
  )
  const [fragments, setFragments] = useState([])
  const [feedbackMessage, setFeedbackMessage] = useState(
    hasAllFragments
      ? '아카이브에 네 개의 손상된 기록이 남아 있습니다.'
      : '필요한 기록이 모두 복원되지 않았습니다.',
  )
  const [commandInput, setCommandInput] = useState('')
  const [isInputLocked, setIsInputLocked] = useState(isCompleted)
  const [selectedFragmentId, setSelectedFragmentId] = useState(null)
  const [commandHasError, setCommandHasError] = useState(false)

  useEffect(() => {
    onFailRef.current = onFail
    onCompleteRef.current = onComplete
  }, [onFail, onComplete])

  const clearUnlockTimer = useCallback(() => {
    if (unlockTimerRef.current !== null) {
      window.clearTimeout(unlockTimerRef.current)
      unlockTimerRef.current = null
    }
  }, [])

  const focusFragmentCard = useCallback((sourceLevel) => {
    window.cancelAnimationFrame(focusFrameRef.current)
    focusFrameRef.current = window.requestAnimationFrame(() => {
      focusFrameRef.current = null
      cardRefs.current.get(sourceLevel)?.focus({ preventScroll: true })
    })
  }, [])

  const handleStart = () => {
    if (
      phaseRef.current !== PHASES.READY ||
      completedRef.current ||
      inputLockedRef.current ||
      !hasAllFragments
    ) {
      return
    }

    const initialFragments = getInitialFragmentOrder(unlockedFragments)

    if (initialFragments.length !== ARCHIVE_FRAGMENTS.length) {
      return
    }

    fragmentsRef.current = initialFragments
    phaseRef.current = PHASES.ARRANGING
    setFragments(initialFragments)
    setSelectedFragmentId(null)
    setFeedbackMessage('기록의 출처를 기준으로 순서를 복원하세요.')
    setPhase(PHASES.ARRANGING)
  }

  const moveFragment = useCallback(
    (sourceLevel, destinationIndex) => {
      if (
        phaseRef.current !== PHASES.ARRANGING ||
        inputLockedRef.current ||
        completedRef.current
      ) {
        return
      }

      const currentFragments = fragmentsRef.current
      const currentIndex = currentFragments.findIndex(
        (fragment) => fragment.sourceLevel === sourceLevel,
      )

      if (currentIndex === -1) {
        return
      }

      const safeDestination = Math.min(
        Math.max(destinationIndex, 0),
        currentFragments.length - 1,
      )

      if (safeDestination === currentIndex) {
        return
      }

      const nextFragments = [...currentFragments]
      const [movedFragment] = nextFragments.splice(currentIndex, 1)
      nextFragments.splice(safeDestination, 0, movedFragment)
      fragmentsRef.current = nextFragments
      setFragments(nextFragments)
      setSelectedFragmentId(sourceLevel)
      setFeedbackMessage(
        `레벨 ${sourceLevel} 기록을 ${safeDestination + 1}번째 위치로 이동했습니다.`,
      )
      focusFragmentCard(sourceLevel)
    },
    [focusFragmentCard],
  )

  const handleCardKeyDown = (event, fragment, fragmentIndex) => {
    const destinations = {
      ArrowLeft: fragmentIndex - 1,
      ArrowRight: fragmentIndex + 1,
      Home: 0,
      End: fragmentsRef.current.length - 1,
    }
    const destination = destinations[event.key]

    if (destination === undefined) {
      return
    }

    event.preventDefault()
    moveFragment(fragment.sourceLevel, destination)
  }

  const handleOrderCheck = () => {
    if (
      phaseRef.current !== PHASES.ARRANGING ||
      inputLockedRef.current ||
      completedRef.current
    ) {
      return
    }

    inputLockedRef.current = true
    setIsInputLocked(true)
    clearUnlockTimer()

    if (!isFragmentOrderCorrect(fragmentsRef.current)) {
      setFeedbackMessage('기록의 시간 순서가 맞지 않습니다.')
      onFailRef.current()
      unlockTimerRef.current = window.setTimeout(() => {
        unlockTimerRef.current = null

        if (!mountedRef.current || completedRef.current) {
          return
        }

        inputLockedRef.current = false
        setIsInputLocked(false)
      }, ORDER_FAILURE_LOCK)
      return
    }

    phaseRef.current = PHASES.ORDER_VERIFIED
    setSelectedFragmentId(null)
    setFeedbackMessage('기록 연결이 복원되었습니다.')
    setPhase(PHASES.ORDER_VERIFIED)
    unlockTimerRef.current = window.setTimeout(() => {
      unlockTimerRef.current = null

      if (!mountedRef.current || completedRef.current) {
        return
      }

      inputLockedRef.current = false
      phaseRef.current = PHASES.PASSWORD
      setIsInputLocked(false)
      setFeedbackMessage('복원된 기록에서 최종 명령어를 입력하세요.')
      setPhase(PHASES.PASSWORD)
      window.cancelAnimationFrame(focusFrameRef.current)
      focusFrameRef.current = window.requestAnimationFrame(() => {
        focusFrameRef.current = null
        commandInputRef.current?.focus({ preventScroll: true })
      })
    }, ORDER_SUCCESS_DELAY)
  }

  const releaseCommandLock = useCallback(() => {
    clearUnlockTimer()
    unlockTimerRef.current = window.setTimeout(() => {
      unlockTimerRef.current = null

      if (!mountedRef.current || completedRef.current) {
        return
      }

      inputLockedRef.current = false
      setIsInputLocked(false)
      commandInputRef.current?.focus({ preventScroll: true })
      commandInputRef.current?.select()
    }, COMMAND_FAILURE_LOCK)
  }, [clearUnlockTimer])

  const handleCommandSubmit = (event) => {
    event.preventDefault()

    if (
      phaseRef.current !== PHASES.PASSWORD ||
      inputLockedRef.current ||
      completedRef.current
    ) {
      return
    }

    inputLockedRef.current = true
    setIsInputLocked(true)
    setCommandHasError(false)
    const validationMessage = getCommandValidationMessage(commandInput)

    if (validationMessage) {
      setCommandHasError(true)
      setFeedbackMessage(validationMessage)
      onFailRef.current()
      releaseCommandLock()
      return
    }

    const normalizedCommand = commandInput.trim().toUpperCase()
    const finalCommand = getFinalCommand(fragmentsRef.current)

    if (normalizedCommand !== finalCommand) {
      setCommandHasError(true)
      setFeedbackMessage('명령어가 기록과 일치하지 않습니다.')
      onFailRef.current()
      releaseCommandLock()
      return
    }

    if (completionHandledRef.current) {
      return
    }

    completionHandledRef.current = true
    completedRef.current = true
    phaseRef.current = PHASES.ENDING
    setFeedbackMessage('최종 규칙이 해제되었습니다.')
    setPhase(PHASES.ENDING)
    onCompleteRef.current()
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
      phaseRef.current = PHASES.ENDING
      clearUnlockTimer()
    }
  }, [clearUnlockTimer, isCompleted])

  useEffect(
    () => () => {
      clearUnlockTimer()
      window.cancelAnimationFrame(focusFrameRef.current)
      cardRefs.current.clear()
    },
    [clearUnlockTimer],
  )

  if (phase === PHASES.ENDING) {
    return null
  }

  const cardsLocked = phase !== PHASES.ARRANGING || isInputLocked
  const showArchive = phase !== PHASES.READY
  const showCombinedFragments =
    phase === PHASES.ORDER_VERIFIED || phase === PHASES.PASSWORD

  return (
    <div className="level-ten" data-phase={phase}>
      <div className="archive-intro">
        <p className="puzzle-instruction">
          이전 기록을 올바른 순서로 복원하고 최종 명령어를 입력하세요.
        </p>

        {phase === PHASES.READY && (
          <>
            <p className="archive-warning">
              아카이브에 네 개의 손상된 기록이 남아 있습니다.
            </p>
            <ul className="archive-readiness" aria-label="기록 조각 복원 상태">
              {ARCHIVE_FRAGMENTS.map((fragment) => {
                const isUnlocked = completedLevelSet.has(fragment.sourceLevel)

                return (
                  <li
                    className={isUnlocked ? 'is-unlocked' : 'is-locked'}
                    key={fragment.sourceLevel}
                  >
                    <span>LEVEL {String(fragment.sourceLevel).padStart(2, '0')}</span>
                    <strong>{isUnlocked ? '기록 감지됨' : '잠김'}</strong>
                  </li>
                )
              })}
            </ul>
            {!hasAllFragments && (
              <p className="archive-missing" role="status">
                필요한 기록이 모두 복원되지 않았습니다.
              </p>
            )}
            <button
              className="primary-button archive-start"
              type="button"
              disabled={!hasAllFragments}
              onClick={handleStart}
            >
              아카이브 복원
            </button>
          </>
        )}
      </div>

      {showArchive && (
        <section className="archive-console" aria-labelledby="archive-status-title">
          <div className="archive-console__header">
            <span>ARCHIVE / RECOVERY</span>
            <span>{phase === PHASES.ARRANGING ? 'MANUAL SORT' : 'SEQUENCE LINKED'}</span>
          </div>
          <h3 id="archive-status-title">
            {phase === PHASES.ARRANGING
              ? '기록의 출처를 기준으로 순서를 복원하세요.'
              : '기록 연결이 복원되었습니다.'}
          </h3>

          <div
            className={`archive-fragments${showCombinedFragments ? ' is-linked' : ''}`}
            aria-label="아카이브 기록 카드"
          >
            {fragments.map((fragment, fragmentIndex) => {
              const isSelected = selectedFragmentId === fragment.sourceLevel

              return (
                <article
                  className={`archive-card${isSelected ? ' is-selected' : ''}`}
                  key={fragment.sourceLevel}
                  ref={(card) => {
                    if (card) {
                      cardRefs.current.set(fragment.sourceLevel, card)
                    } else {
                      cardRefs.current.delete(fragment.sourceLevel)
                    }
                  }}
                  tabIndex={cardsLocked ? -1 : 0}
                  aria-label={`${fragmentIndex + 1}번째 기록 카드, 출처 레벨 ${fragment.sourceLevel}, 조각 ${fragment.letter}`}
                  onFocus={() => setSelectedFragmentId(fragment.sourceLevel)}
                  onKeyDown={(event) =>
                    handleCardKeyDown(event, fragment, fragmentIndex)
                  }
                >
                  <div className="archive-card__header">
                    <span>POSITION {fragmentIndex + 1}</span>
                    <span aria-hidden="true">{fragment.symbol}</span>
                  </div>
                  <p className="archive-card__source">
                    SOURCE / LEVEL {String(fragment.sourceLevel).padStart(2, '0')}
                  </p>
                  <strong className="archive-card__letter" aria-hidden="true">
                    {fragment.letter}
                  </strong>
                  <p className="archive-card__log">{fragment.log}</p>
                  <div className="archive-card__controls">
                    <button
                      type="button"
                      aria-label={`레벨 ${fragment.sourceLevel} 기록을 왼쪽으로 이동`}
                      disabled={cardsLocked || fragmentIndex === 0}
                      onClick={() =>
                        moveFragment(fragment.sourceLevel, fragmentIndex - 1)
                      }
                    >
                      ← 왼쪽
                    </button>
                    <button
                      type="button"
                      aria-label={`레벨 ${fragment.sourceLevel} 기록을 오른쪽으로 이동`}
                      disabled={
                        cardsLocked || fragmentIndex === fragments.length - 1
                      }
                      onClick={() =>
                        moveFragment(fragment.sourceLevel, fragmentIndex + 1)
                      }
                    >
                      오른쪽 →
                    </button>
                  </div>
                </article>
              )
            })}
          </div>

          {showCombinedFragments && (
            <div
              className="archive-command-slots"
              aria-label="정렬된 기록 조각"
            >
              {fragments.map((fragment) => (
                <span key={fragment.sourceLevel}>{fragment.letter}</span>
              ))}
            </div>
          )}

          {phase === PHASES.ARRANGING && (
            <button
              className="archive-verify-button"
              type="button"
              disabled={isInputLocked}
              onClick={handleOrderCheck}
            >
              순서 확인
            </button>
          )}

          {phase === PHASES.PASSWORD && (
            <form className="archive-command-form" onSubmit={handleCommandSubmit}>
              <label htmlFor="final-command">최종 명령어</label>
              <div className="archive-command-form__controls">
                <input
                  id="final-command"
                  ref={commandInputRef}
                  type="text"
                  value={commandInput}
                  maxLength={COMMAND_MAX_LENGTH}
                  autoComplete="off"
                  spellCheck="false"
                  aria-invalid={commandHasError}
                  aria-describedby="archive-feedback archive-command-help"
                  disabled={isInputLocked}
                  onChange={(event) => {
                    setCommandInput(event.target.value.slice(0, COMMAND_MAX_LENGTH))
                    setCommandHasError(false)
                  }}
                />
                <button
                  className="primary-button"
                  type="submit"
                  disabled={isInputLocked}
                >
                  규칙 해제
                </button>
              </div>
              <p id="archive-command-help">영문 알파벳, 최대 12자</p>
            </form>
          )}

          <p
            className="archive-feedback"
            id="archive-feedback"
            role="status"
            aria-live="polite"
          >
            {feedbackMessage}
          </p>
        </section>
      )}
    </div>
  )
}

export default LevelTen
