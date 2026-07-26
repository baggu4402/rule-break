import { useCallback, useEffect, useRef, useState } from 'react'
import {
  COLORS,
  ROUNDS,
  createRoundOptions,
  getColor,
  isCorrectSelection,
} from '../data/levelEightLogic.js'

const PHASES = {
  READY: 'ready',
  PLAYING: 'playing',
  TRANSITIONING: 'transitioning',
  COMPLETED: 'completed',
}

const SUCCESS_TRANSITION_DURATION = 650
const FAILURE_LOCK_DURATION = 750

function isEditableTarget(target) {
  return (
    target instanceof HTMLElement &&
    (target.matches('input, textarea, select') || target.isContentEditable)
  )
}

function LevelEight({ isCompleted, onFail, onComplete }) {
  const initialRoundIndex = isCompleted ? ROUNDS.length - 1 : 0
  const completedRef = useRef(isCompleted)
  const completionHandledRef = useRef(isCompleted)
  const inputLockedRef = useRef(isCompleted)
  const transitionTimerRef = useRef(null)
  const mountedRef = useRef(false)
  const onFailRef = useRef(onFail)
  const onCompleteRef = useRef(onComplete)
  const [phase, setPhase] = useState(
    isCompleted ? PHASES.COMPLETED : PHASES.READY,
  )
  const [currentRoundIndex, setCurrentRoundIndex] = useState(initialRoundIndex)
  const [options, setOptions] = useState(
    isCompleted ? createRoundOptions(initialRoundIndex) : [],
  )
  const [selectedOptionId, setSelectedOptionId] = useState(null)
  const [incorrectOptionId, setIncorrectOptionId] = useState(null)
  const [feedbackMessage, setFeedbackMessage] = useState(
    isCompleted ? '모든 판별이 일치했습니다.' : '단어와 색이 충돌합니다.',
  )
  const [isInputLocked, setIsInputLocked] = useState(isCompleted)
  const [colorAssistEnabled, setColorAssistEnabled] = useState(false)

  const round = ROUNDS[currentRoundIndex]
  const targetColor = getColor(round.targetColorId)
  const modeLabel = round.mode === 'word' ? '글자' : '표시 색'
  const modeParticle = round.mode === 'word' ? '가' : '이'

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

  const handleStart = () => {
    if (
      completedRef.current ||
      inputLockedRef.current ||
      phase !== PHASES.READY
    ) {
      return
    }

    const firstOptions = createRoundOptions(0)

    if (firstOptions.length !== COLORS.length) {
      return
    }

    setCurrentRoundIndex(0)
    setOptions(firstOptions)
    setSelectedOptionId(null)
    setIncorrectOptionId(null)
    setFeedbackMessage('문장의 기준을 확인하세요.')
    setPhase(PHASES.PLAYING)
  }

  const handleOptionSelect = useCallback(
    (option) => {
      if (
        completedRef.current ||
        inputLockedRef.current ||
        phase !== PHASES.PLAYING
      ) {
        return
      }

      const activeRound = ROUNDS[currentRoundIndex]
      inputLockedRef.current = true
      setIsInputLocked(true)
      setSelectedOptionId(option.id)
      clearTransitionTimer()

      if (!isCorrectSelection(option, activeRound)) {
        setIncorrectOptionId(option.id)
        setFeedbackMessage(
          activeRound.mode === 'word'
            ? '글자의 색에 방해받았습니다.'
            : '글자의 뜻에 방해받았습니다.',
        )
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
          setFeedbackMessage('문장의 기준을 확인하세요.')
        }, FAILURE_LOCK_DURATION)
        return
      }

      setIncorrectOptionId(null)
      setFeedbackMessage('기준을 정확히 구분했습니다.')
      setPhase(PHASES.TRANSITIONING)

      if (currentRoundIndex === ROUNDS.length - 1) {
        if (completionHandledRef.current) {
          return
        }

        completionHandledRef.current = true
        completedRef.current = true
        setPhase(PHASES.COMPLETED)
        setFeedbackMessage('모든 판별이 일치했습니다.')
        onCompleteRef.current()
        return
      }

      transitionTimerRef.current = window.setTimeout(() => {
        transitionTimerRef.current = null

        if (!mountedRef.current || completedRef.current) {
          return
        }

        const nextRoundIndex = currentRoundIndex + 1
        const nextOptions = createRoundOptions(nextRoundIndex)

        if (nextOptions.length !== COLORS.length) {
          return
        }

        inputLockedRef.current = false
        setIsInputLocked(false)
        setCurrentRoundIndex(nextRoundIndex)
        setOptions(nextOptions)
        setSelectedOptionId(null)
        setIncorrectOptionId(null)
        setFeedbackMessage('문장의 기준을 확인하세요.')
        setPhase(PHASES.PLAYING)
      }, SUCCESS_TRANSITION_DURATION)
    },
    [clearTransitionTimer, currentRoundIndex, phase],
  )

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
      clearTransitionTimer()
    }
  }, [clearTransitionTimer, isCompleted])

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

      if (!/^[1-4]$/.test(event.key)) {
        return
      }

      const optionIndex = Number(event.key) - 1

      if (
        optionIndex >= options.length ||
        phase !== PHASES.PLAYING
      ) {
        return
      }

      event.preventDefault()
      handleOptionSelect(options[optionIndex])
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [handleOptionSelect, isCompleted, options, phase])

  useEffect(() => clearTransitionTimer, [clearTransitionTimer])

  const controlsDisabled = phase !== PHASES.PLAYING || isInputLocked
  const showOptions = phase !== PHASES.READY

  return (
    <div className="level-eight" data-phase={phase}>
      <div className="stroop-intro">
        <p className="puzzle-instruction">
          지시가 글자를 말하는지, 표시 색을 말하는지 구분하세요.
        </p>
        {phase === PHASES.READY && (
          <>
            <p className="stroop-conflict">단어와 색이 충돌합니다.</p>
            <button
              className="primary-button stroop-start"
              type="button"
              onClick={handleStart}
            >
              판별 시작
            </button>
          </>
        )}
      </div>

      {showOptions && (
        <section className="stroop-console" aria-labelledby="stroop-round-instruction">
          <div className="stroop-console__status">
            <span>판별 {currentRoundIndex + 1} / {ROUNDS.length}</span>
            <span aria-hidden="true">KEYS / 1 2 3 4</span>
          </div>

          <div className="stroop-console__toolbar">
            <p className="stroop-assist-status" aria-live="polite">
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
            className="stroop-round-instruction"
            id="stroop-round-instruction"
            aria-live="polite"
          >
            <span className="stroop-round-instruction__mode">{modeLabel}</span>{modeParticle}
            {' “'}{targetColor.label}{'”'}인 항목을 선택하세요.
          </h3>

          <div className="stroop-options" aria-label="색상 판별 선택지">
            {options.map((option, optionIndex) => {
              const wordColor = getColor(option.wordColorId)
              const inkColor = getColor(option.inkColorId)
              const isSelected = selectedOptionId === option.id
              const isIncorrect = incorrectOptionId === option.id
              const isCorrect =
                isSelected &&
                !isIncorrect &&
                isCorrectSelection(option, round)
              const optionClasses = [
                'stroop-option',
                isCorrect ? 'is-correct' : '',
                isIncorrect ? 'is-incorrect' : '',
              ]
                .filter(Boolean)
                .join(' ')

              return (
                <button
                  className={optionClasses}
                  key={option.id}
                  type="button"
                  aria-label={`${optionIndex + 1}번 선택지, 글자 ${wordColor.label}, 표시 색 ${inkColor.label}`}
                  disabled={controlsDisabled}
                  onClick={() => handleOptionSelect(option)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      handleOptionSelect(option)
                    }
                  }}
                >
                  <span className="stroop-option__shortcut" aria-hidden="true">
                    {optionIndex + 1}
                  </span>
                  <span
                    className="stroop-option__word"
                    style={{ '--ink-color': inkColor.cssColor }}
                    aria-hidden="true"
                  >
                    {wordColor.label}
                  </span>
                  {colorAssistEnabled && (
                    <span className="stroop-option__ink-code" aria-hidden="true">
                      INK / {inkColor.shortCode}
                    </span>
                  )}
                  <span className="stroop-option__result" aria-hidden="true">
                    {isCorrect && '판별 일치'}
                    {isIncorrect && '기준 불일치'}
                  </span>
                </button>
              )
            })}
          </div>

          <p className="stroop-feedback" role="status" aria-live="polite">
            {feedbackMessage}
          </p>
          <p className="stroop-shortcut-help">키보드 선택: 1 2 3 4</p>
        </section>
      )}
    </div>
  )
}

export default LevelEight
