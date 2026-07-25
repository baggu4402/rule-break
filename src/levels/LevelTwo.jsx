import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

const PROXIMITY_DISTANCE = 100
const MINIMUM_TRAVEL_DISTANCE = 96
const MOVE_COOLDOWN = 220
const AREA_PADDING = 14

function clamp(value, minimum, maximum) {
  return Math.min(Math.max(value, minimum), maximum)
}

function getMovementBounds(area, button) {
  const availableX = Math.max(0, area.clientWidth - button.offsetWidth)
  const availableY = Math.max(0, area.clientHeight - button.offsetHeight)
  const horizontalPadding = Math.min(AREA_PADDING, availableX / 2)
  const verticalPadding = Math.min(AREA_PADDING, availableY / 2)

  return {
    minX: horizontalPadding,
    maxX: availableX - horizontalPadding,
    minY: verticalPadding,
    maxY: availableY - verticalPadding,
  }
}

function LevelTwo({ isCompleted, onFail, onComplete }) {
  const areaRef = useRef(null)
  const buttonRef = useRef(null)
  const cooldownTimerRef = useRef(null)
  const cooldownActiveRef = useRef(false)
  const completionHandledRef = useRef(isCompleted)
  const completedRef = useRef(isCompleted)
  const keyboardFocusedRef = useRef(false)
  const positionRef = useRef({ x: 0, y: 0 })
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [isKeyboardFocused, setIsKeyboardFocused] = useState(false)
  const [feedbackMessage, setFeedbackMessage] = useState('')

  const updatePosition = useCallback((nextPosition) => {
    positionRef.current = nextPosition
    setPosition(nextPosition)
  }, [])

  const moveButton = useCallback(
    ({ force = false } = {}) => {
      if (
        completedRef.current ||
        (!force && keyboardFocusedRef.current) ||
        (!force && cooldownActiveRef.current)
      ) {
        return
      }

      const area = areaRef.current
      const button = buttonRef.current

      if (!area || !button) {
        return
      }

      const bounds = getMovementBounds(area, button)
      const currentPosition = positionRef.current
      let nextPosition = currentPosition
      let furthestPosition = currentPosition
      let furthestDistance = 0

      for (let attempt = 0; attempt < 12; attempt += 1) {
        const candidate = {
          x: Math.round(
            bounds.minX + Math.random() * (bounds.maxX - bounds.minX),
          ),
          y: Math.round(
            bounds.minY + Math.random() * (bounds.maxY - bounds.minY),
          ),
        }
        const distance = Math.hypot(
          candidate.x - currentPosition.x,
          candidate.y - currentPosition.y,
        )

        if (distance > furthestDistance) {
          furthestDistance = distance
          furthestPosition = candidate
        }

        if (distance >= MINIMUM_TRAVEL_DISTANCE) {
          nextPosition = candidate
          break
        }
      }

      if (nextPosition === currentPosition) {
        nextPosition = furthestPosition
      }

      updatePosition(nextPosition)
      cooldownActiveRef.current = true
      window.clearTimeout(cooldownTimerRef.current)
      cooldownTimerRef.current = window.setTimeout(() => {
        cooldownActiveRef.current = false
      }, MOVE_COOLDOWN)
    },
    [updatePosition],
  )

  const completeWithKeyboard = useCallback(() => {
    if (completedRef.current || completionHandledRef.current) {
      return
    }

    completionHandledRef.current = true
    setFeedbackMessage('키보드 입력을 확인했습니다.')
    onComplete()
  }, [onComplete])

  useEffect(() => {
    completedRef.current = isCompleted
  }, [isCompleted])

  useLayoutEffect(() => {
    const area = areaRef.current
    const button = buttonRef.current

    if (!area || !button) {
      return
    }

    const bounds = getMovementBounds(area, button)
    updatePosition({
      x: Math.round((bounds.minX + bounds.maxX) / 2),
      y: Math.round((bounds.minY + bounds.maxY) / 2),
    })
  }, [updatePosition])

  useEffect(() => {
    const area = areaRef.current

    if (!area) {
      return undefined
    }

    const handlePointerMove = (event) => {
      if (
        event.pointerType === 'touch' ||
        completedRef.current ||
        keyboardFocusedRef.current
      ) {
        return
      }

      const button = buttonRef.current

      if (!button) {
        return
      }

      const buttonRect = button.getBoundingClientRect()
      const horizontalDistance = Math.max(
        buttonRect.left - event.clientX,
        0,
        event.clientX - buttonRect.right,
      )
      const verticalDistance = Math.max(
        buttonRect.top - event.clientY,
        0,
        event.clientY - buttonRect.bottom,
      )

      if (
        Math.hypot(horizontalDistance, verticalDistance) <= PROXIMITY_DISTANCE
      ) {
        moveButton()
      }
    }

    area.addEventListener('pointermove', handlePointerMove)

    return () => {
      area.removeEventListener('pointermove', handlePointerMove)
    }
  }, [moveButton])

  useEffect(() => {
    const keepButtonInsideArea = () => {
      const area = areaRef.current
      const button = buttonRef.current

      if (!area || !button) {
        return
      }

      const bounds = getMovementBounds(area, button)
      const currentPosition = positionRef.current
      const nextPosition = {
        x: clamp(currentPosition.x, bounds.minX, bounds.maxX),
        y: clamp(currentPosition.y, bounds.minY, bounds.maxY),
      }

      if (
        nextPosition.x !== currentPosition.x ||
        nextPosition.y !== currentPosition.y
      ) {
        updatePosition(nextPosition)
      }
    }

    window.addEventListener('resize', keepButtonInsideArea)

    return () => {
      window.removeEventListener('resize', keepButtonInsideArea)
    }
  }, [updatePosition])

  useEffect(
    () => () => {
      window.clearTimeout(cooldownTimerRef.current)
    },
    [],
  )

  const handlePointerDown = (event) => {
    if (isCompleted) {
      return
    }

    event.preventDefault()
    keyboardFocusedRef.current = false
    setIsKeyboardFocused(false)
    buttonRef.current?.blur()
    setFeedbackMessage('포인터로는 잡을 수 없습니다.')
    onFail()
    moveButton({ force: true })
  }

  const handleKeyDown = (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') {
      return
    }

    event.preventDefault()
    completeWithKeyboard()
  }

  const handleSyntheticClick = (event) => {
    if (event.detail === 0) {
      completeWithKeyboard()
    }
  }

  const handleVirtualTab = () => {
    if (isCompleted) {
      return
    }

    buttonRef.current?.focus({ preventScroll: true })
    setFeedbackMessage('‘다음’ 버튼에 포커스했습니다.')
  }

  const handleVirtualEnter = () => {
    if (document.activeElement !== buttonRef.current) {
      setFeedbackMessage('먼저 TAB을 눌러 ‘다음’ 버튼에 포커스하세요.')
      return
    }

    completeWithKeyboard()
  }

  return (
    <div className="level-two">
      <p className="puzzle-instruction" id="level-two-instruction">
        다음 버튼을 누르세요.
      </p>

      <div
        className="escape-area"
        ref={areaRef}
        aria-label="버튼 이동 영역"
      >
        <button
          className="escape-button"
          ref={buttonRef}
          type="button"
          aria-label="다음"
          aria-describedby="level-two-instruction level-two-feedback"
          data-keyboard-focused={isKeyboardFocused || undefined}
          disabled={isCompleted}
          style={{ left: `${position.x}px`, top: `${position.y}px` }}
          onPointerDown={handlePointerDown}
          onKeyDown={handleKeyDown}
          onClick={handleSyntheticClick}
          onFocus={() => {
            keyboardFocusedRef.current = true
            setIsKeyboardFocused(true)
          }}
          onBlur={() => {
            keyboardFocusedRef.current = false
            setIsKeyboardFocused(false)
          }}
        >
          다음
        </button>
      </div>

      <div className="virtual-keyboard" aria-label="가상 키보드">
        <button
          className="keycap-button"
          type="button"
          disabled={isCompleted}
          onClick={handleVirtualTab}
        >
          TAB
        </button>
        <button
          className="keycap-button keycap-button--wide"
          type="button"
          disabled={isCompleted}
          onPointerDown={(event) => event.preventDefault()}
          onClick={handleVirtualEnter}
        >
          ENTER
        </button>
      </div>

      <p
        className="level-feedback"
        id="level-two-feedback"
        aria-live="polite"
      >
        {feedbackMessage}
      </p>
    </div>
  )
}

export default LevelTwo
