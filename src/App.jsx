import GameHeader from './components/GameHeader.jsx'
import GameEnding from './components/GameEnding.jsx'
import HintPanel from './components/HintPanel.jsx'
import LevelComplete from './components/LevelComplete.jsx'
import PuzzlePanel from './components/PuzzlePanel.jsx'
import { getLevel, levels } from './data/levels.js'
import { useGameProgress } from './hooks/useGameProgress.js'
import LevelOne from './levels/LevelOne.jsx'
import LevelTwo from './levels/LevelTwo.jsx'
import LevelThree from './levels/LevelThree.jsx'
import LevelFour from './levels/LevelFour.jsx'
import LevelFive from './levels/LevelFive.jsx'
import LevelSix from './levels/LevelSix.jsx'
import LevelSeven from './levels/LevelSeven.jsx'
import LevelEight from './levels/LevelEight.jsx'
import LevelNine from './levels/LevelNine.jsx'
import LevelTen from './levels/LevelTen.jsx'
import './App.css'

function App() {
  const {
    currentLevel,
    completedLevels,
    failCounts,
    hintUsed,
    failLevel,
    revealHint,
    completeLevel,
    goToLevel,
    resetProgress,
  } = useGameProgress(levels.length)

  const level = getLevel(currentLevel)
  const isCompleted = completedLevels.includes(currentLevel)
  const nextLevel = getLevel(currentLevel + 1)
  const isGameEnding = currentLevel === 10 && isCompleted

  const levelContent = {
    1: (
      <LevelOne
        isCompleted={isCompleted}
        onFail={() => failLevel(currentLevel)}
        onComplete={() => completeLevel(currentLevel)}
      />
    ),
    2: (
      <LevelTwo
        isCompleted={isCompleted}
        onFail={() => failLevel(currentLevel)}
        onComplete={() => completeLevel(currentLevel)}
      />
    ),
    3: (
      <LevelThree
        isCompleted={isCompleted}
        onFail={() => failLevel(currentLevel)}
        onComplete={() => completeLevel(currentLevel)}
      />
    ),
    4: (
      <LevelFour
        isCompleted={isCompleted}
        onFail={() => failLevel(currentLevel)}
        onComplete={() => completeLevel(currentLevel)}
      />
    ),
    5: (
      <LevelFive
        isCompleted={isCompleted}
        onFail={() => failLevel(currentLevel)}
        onComplete={() => completeLevel(currentLevel)}
      />
    ),
    6: (
      <LevelSix
        isCompleted={isCompleted}
        onFail={() => failLevel(currentLevel)}
        onComplete={() => completeLevel(currentLevel)}
      />
    ),
    7: (
      <LevelSeven
        isCompleted={isCompleted}
        onFail={() => failLevel(currentLevel)}
        onComplete={() => completeLevel(currentLevel)}
      />
    ),
    8: (
      <LevelEight
        isCompleted={isCompleted}
        onFail={() => failLevel(currentLevel)}
        onComplete={() => completeLevel(currentLevel)}
      />
    ),
    9: (
      <LevelNine
        isCompleted={isCompleted}
        onFail={() => failLevel(currentLevel)}
        onComplete={() => completeLevel(currentLevel)}
      />
    ),
    10: (
      <LevelTen
        isCompleted={isCompleted}
        onFail={() => failLevel(currentLevel)}
        onComplete={() => completeLevel(currentLevel)}
        completedLevels={completedLevels}
        failCounts={failCounts}
        hintUsed={hintUsed}
      />
    ),
  }

  const hintPanel = (
    <HintPanel
      hint={level.hint}
      isHintUsed={Boolean(hintUsed[currentLevel])}
      onRequestHint={() => revealHint(currentLevel)}
    />
  )

  const handleResetProgress = () => {
    const shouldReset = window.confirm(
      '모든 진행 상황과 기록을 초기화할까요?',
    )

    if (shouldReset) {
      resetProgress()
    }
  }

  return (
    <div className="app-shell">
      <GameHeader
        currentLevel={currentLevel}
        completedCount={completedLevels.length}
        totalLevels={levels.length}
      />

      <main className="game-main">
        {!isGameEnding && (
          <>
            <PuzzlePanel
              levelNumber={currentLevel}
              title={level.title}
              failCount={failCounts[currentLevel] ?? 0}
              utility={currentLevel === 6 ? hintPanel : null}
            >
              {levelContent[currentLevel]}
            </PuzzlePanel>

            {currentLevel !== 6 && hintPanel}
          </>
        )}

        {isGameEnding ? (
          <GameEnding
            completedLevels={completedLevels}
            failCounts={failCounts}
            hintUsed={hintUsed}
            totalLevels={levels.length}
            onRestart={resetProgress}
          />
        ) : isCompleted ? (
          <LevelComplete
            hasNextLevel={Boolean(nextLevel)}
            onNextLevel={() => goToLevel(currentLevel + 1)}
          />
        ) : null}
      </main>

      <footer className="game-footer">
        <div className="game-footer__motto" aria-hidden="true">
          <span>OBSERVE</span>
          <span>QUESTION</span>
          <span>BREAK THE RULE</span>
        </div>
        <button
          className="reset-button"
          type="button"
          onClick={handleResetProgress}
        >
          진행 초기화
        </button>
      </footer>
    </div>
  )
}

export default App
