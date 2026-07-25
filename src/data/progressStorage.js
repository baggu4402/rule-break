export const PROGRESS_STORAGE_KEY = 'rule-break-progress-v1'
export const PROGRESS_STORAGE_VERSION = 1

export function createInitialProgress() {
  return {
    currentLevel: 1,
    unlockedLevel: 1,
    completedLevels: [],
    failCounts: {},
    hintUsed: {},
  }
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function clampLevel(level, totalLevels) {
  return Math.min(Math.max(level, 1), totalLevels)
}

function sanitizeCompletedLevels(completedLevels, totalLevels) {
  return [
    ...new Set(
      completedLevels.filter(
        (level) =>
          Number.isInteger(level) && level >= 1 && level <= totalLevels,
      ),
    ),
  ].sort((first, second) => first - second)
}

function sanitizeFailCounts(failCounts, totalLevels) {
  return Object.fromEntries(
    Object.entries(failCounts).filter(([level, count]) => {
      const levelNumber = Number(level)

      return (
        Number.isInteger(levelNumber) &&
        levelNumber >= 1 &&
        levelNumber <= totalLevels &&
        Number.isInteger(count) &&
        count >= 0
      )
    }),
  )
}

function sanitizeHintUsed(hintUsed, totalLevels) {
  return Object.fromEntries(
    Object.entries(hintUsed).filter(([level, isUsed]) => {
      const levelNumber = Number(level)

      return (
        Number.isInteger(levelNumber) &&
        levelNumber >= 1 &&
        levelNumber <= totalLevels &&
        typeof isUsed === 'boolean'
      )
    }),
  )
}

export function sanitizeProgress(savedProgress, totalLevels) {
  const safeTotalLevels = Math.max(1, totalLevels)

  const hasValidShape =
    isRecord(savedProgress) &&
    savedProgress.version === PROGRESS_STORAGE_VERSION &&
    Number.isInteger(savedProgress.currentLevel) &&
    Number.isInteger(savedProgress.unlockedLevel) &&
    Array.isArray(savedProgress.completedLevels) &&
    isRecord(savedProgress.failCounts) &&
    isRecord(savedProgress.hintUsed)

  if (!hasValidShape) {
    return createInitialProgress()
  }

  const completedLevels = sanitizeCompletedLevels(
    savedProgress.completedLevels,
    safeTotalLevels,
  )
  const highestCompletedLevel = completedLevels.at(-1) ?? 0
  const unlockedFromCompletions = Math.min(
    highestCompletedLevel + 1,
    safeTotalLevels,
  )
  const unlockedLevel = Math.max(
    clampLevel(savedProgress.unlockedLevel, safeTotalLevels),
    unlockedFromCompletions,
  )
  const currentLevel = Math.min(
    clampLevel(savedProgress.currentLevel, safeTotalLevels),
    unlockedLevel,
  )

  return {
    currentLevel,
    unlockedLevel,
    completedLevels,
    failCounts: sanitizeFailCounts(savedProgress.failCounts, safeTotalLevels),
    hintUsed: sanitizeHintUsed(savedProgress.hintUsed, safeTotalLevels),
  }
}

export function loadProgress(totalLevels) {
  try {
    const savedProgress = window.localStorage.getItem(PROGRESS_STORAGE_KEY)

    if (savedProgress === null) {
      return createInitialProgress()
    }

    return sanitizeProgress(JSON.parse(savedProgress), totalLevels)
  } catch {
    return createInitialProgress()
  }
}

export function saveProgress(progress) {
  try {
    window.localStorage.setItem(
      PROGRESS_STORAGE_KEY,
      JSON.stringify({
        version: PROGRESS_STORAGE_VERSION,
        currentLevel: progress.currentLevel,
        unlockedLevel: progress.unlockedLevel,
        completedLevels: progress.completedLevels,
        failCounts: progress.failCounts,
        hintUsed: progress.hintUsed,
      }),
    )
  } catch {
    // 저장소 접근이 제한돼도 메모리 상태로 게임을 계속 진행한다.
  }
}

export function clearProgress() {
  try {
    window.localStorage.removeItem(PROGRESS_STORAGE_KEY)
  } catch {
    // 저장소 접근이 제한돼도 React 상태 초기화는 계속 진행한다.
  }
}
