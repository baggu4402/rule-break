import { useEffect, useReducer, useRef } from 'react'
import {
  clearProgress,
  createInitialProgress,
  loadProgress,
  saveProgress,
} from '../data/progressStorage.js'

function createGameProgressReducer(totalLevels) {
  return function gameProgressReducer(state, action) {
    switch (action.type) {
      case 'fail-level': {
        if (state.completedLevels.includes(action.levelId)) {
          return state
        }

        return {
          ...state,
          failCounts: {
            ...state.failCounts,
            [action.levelId]: (state.failCounts[action.levelId] ?? 0) + 1,
          },
        }
      }

      case 'use-hint': {
        if (state.hintUsed[action.levelId]) {
          return state
        }

        return {
          ...state,
          hintUsed: {
            ...state.hintUsed,
            [action.levelId]: true,
          },
        }
      }

      case 'complete-level': {
        if (state.completedLevels.includes(action.levelId)) {
          return state
        }

        return {
          ...state,
          completedLevels: [...state.completedLevels, action.levelId],
          unlockedLevel: Math.max(
            state.unlockedLevel,
            Math.min(action.levelId + 1, totalLevels),
          ),
        }
      }

      case 'go-to-level': {
        const canOpenLevel =
          action.levelId >= 1 &&
          action.levelId <= totalLevels &&
          action.levelId <= state.unlockedLevel

        return canOpenLevel
          ? { ...state, currentLevel: action.levelId }
          : state
      }

      case 'reset-progress':
        return createInitialProgress()

      default:
        return state
    }
  }
}

export function useGameProgress(totalLevels) {
  const [state, dispatch] = useReducer(
    createGameProgressReducer(totalLevels),
    totalLevels,
    loadProgress,
  )
  const skipNextSave = useRef(false)

  useEffect(() => {
    if (skipNextSave.current) {
      skipNextSave.current = false
      return
    }

    saveProgress(state)
  }, [state])

  const resetProgress = () => {
    skipNextSave.current = true
    clearProgress()
    dispatch({ type: 'reset-progress' })
  }

  return {
    ...state,
    failLevel: (levelId) => dispatch({ type: 'fail-level', levelId }),
    revealHint: (levelId) => dispatch({ type: 'use-hint', levelId }),
    completeLevel: (levelId) => dispatch({ type: 'complete-level', levelId }),
    goToLevel: (levelId) => dispatch({ type: 'go-to-level', levelId }),
    resetProgress,
  }
}
