import GameHeader from './components/GameHeader.jsx'
import HintPanel from './components/HintPanel.jsx'
import LevelComplete from './components/LevelComplete.jsx'
import PuzzlePanel from './components/PuzzlePanel.jsx'
import { getLevel, levels } from './data/levels.js'
import { useGameProgress } from './hooks/useGameProgress.js'
import LevelOne from './levels/LevelOne.jsx'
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
  } = useGameProgress(levels.length)

  const level = getLevel(currentLevel)
  const isCompleted = completedLevels.includes(currentLevel)
  const nextLevel = getLevel(currentLevel + 1)

  const levelContent = {
    1: (
      <LevelOne
        isCompleted={isCompleted}
        onFail={() => failLevel(currentLevel)}
        onComplete={() => completeLevel(currentLevel)}
      />
    ),
  }

  return (
    <div className="app-shell">
      <GameHeader
        currentLevel={currentLevel}
        completedCount={completedLevels.length}
        totalLevels={levels.length}
      />

      <main className="game-main">
        <PuzzlePanel
          levelNumber={currentLevel}
          title={level.title}
          failCount={failCounts[currentLevel] ?? 0}
        >
          {levelContent[currentLevel]}
        </PuzzlePanel>

        <HintPanel
          hint={level.hint}
          isHintUsed={Boolean(hintUsed[currentLevel])}
          onRequestHint={() => revealHint(currentLevel)}
        />

        {isCompleted && (
          <LevelComplete
            hasNextLevel={Boolean(nextLevel)}
            onNextLevel={() => goToLevel(currentLevel + 1)}
          />
        )}
      </main>

      <footer className="game-footer">
        <span>OBSERVE</span>
        <span>QUESTION</span>
        <span>BREAK THE RULE</span>
      </footer>
    </div>
  )
}

export default App
