import { useReducer } from 'react'

const initialState = {
  currentLevel: 1,
  unlockedLevel: 1,
  completedLevels: [],
  failCounts: {},
  hintUsed: {},
}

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

      default:
        return state
    }
  }
}

export function useGameProgress(totalLevels) {
  const [state, dispatch] = useReducer(
    createGameProgressReducer(totalLevels),
    initialState,
  )

  return {
    ...state,
    failLevel: (levelId) => dispatch({ type: 'fail-level', levelId }),
    revealHint: (levelId) => dispatch({ type: 'use-hint', levelId }),
    completeLevel: (levelId) => dispatch({ type: 'complete-level', levelId }),
    goToLevel: (levelId) => dispatch({ type: 'go-to-level', levelId }),
  }
}
