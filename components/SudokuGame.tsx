
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { generateSudoku, isValidMove, getHint, saveGame, loadGame, clearGame, SavedGameState } from '../services/sudokuService';
import { Grid, Difficulty, DifficultyConfig } from '../types';
import { RefreshCw, Play, Pause, Eraser, PenTool, AlertCircle, Lightbulb, Lock, Trophy, Save, RotateCcw, X, Plus } from 'lucide-react';

interface Props {
  onUnlock: () => void;
}

const MODES: DifficultyConfig[] = [
  { name: 'Practice', maxMistakes: -1, maxHints: -1 },
  { name: 'Easy', maxMistakes: 10, maxHints: 5 },
  { name: 'Medium', maxMistakes: 5, maxHints: 3 }, // Displayed as Normal
  { name: 'Hard', maxMistakes: 3, maxHints: 1 },
];

const SudokuGame: React.FC<Props> = ({ onUnlock }) => {
  const [gameState, setGameState] = useState<'menu' | 'playing' | 'gameover'>('menu');
  const [grid, setGrid] = useState<Grid>([]);
  const [solvedGrid, setSolvedGrid] = useState<number[][]>([]);
  const [selectedCell, setSelectedCell] = useState<{r: number, c: number} | null>(null);
  const [difficultyConfig, setDifficultyConfig] = useState<DifficultyConfig>(MODES[1]);
  
  const [timer, setTimer] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [noteMode, setNoteMode] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  
  const [showResumePrompt, setShowResumePrompt] = useState(false);
  const [showDifficultyMenu, setShowDifficultyMenu] = useState(true); // Default to true on load
  
  const tapCounter = useRef<{count: number, lastTap: number}>({ count: 0, lastTap: 0 });

  // Initial Load
  useEffect(() => {
    const saved = loadGame();
    if (saved && saved.status === 'playing') {
      // Load the game in background but show resume prompt
      setGrid(saved.grid);
      setSolvedGrid(saved.solvedGrid);
      setTimer(saved.timer);
      setMistakes(saved.mistakes);
      setHintsUsed(saved.hintsUsed);
      setDifficultyConfig(saved.difficultyConfig);
      setGameState('playing'); // Set state to playing but paused
      setIsPlaying(false);
      setShowResumePrompt(true);
      setShowDifficultyMenu(false);
    } else {
        // Generate a background game just for visuals if needed, or leave empty
        // For visual consistency, let's start an Easy game in background
        const { initialGrid, solvedGrid: solved } = generateSudoku('Easy');
        setGrid(initialGrid);
        setSolvedGrid(solved);
    }
  }, []);

  // Save State Effect
  useEffect(() => {
    if (gameState === 'playing' && grid.length > 0 && !showDifficultyMenu && !showResumePrompt) {
      saveGame({
        grid,
        solvedGrid,
        timer,
        mistakes,
        hintsUsed,
        difficultyConfig,
        status: gameState
      });
    }
  }, [grid, timer, mistakes, hintsUsed, gameState, difficultyConfig, solvedGrid, showDifficultyMenu, showResumePrompt]);

  const resumeGame = () => {
    setIsPlaying(true);
    setShowResumePrompt(false);
    setShowDifficultyMenu(false);
  };

  const startNewGame = (config: DifficultyConfig) => {
    const { initialGrid, solvedGrid: solved } = generateSudoku(config.name);
    setGrid(initialGrid);
    setSolvedGrid(solved);
    setDifficultyConfig(config);
    setTimer(0);
    setMistakes(0);
    setHintsUsed(0);
    setIsPlaying(true);
    setGameState('playing');
    setSelectedCell(null);
    setShowDifficultyMenu(false);
    setShowResumePrompt(false);
    clearGame(); 
  };

  useEffect(() => {
    let interval: any;
    if (gameState === 'playing' && isPlaying && !showDifficultyMenu && !showResumePrompt) {
      interval = setInterval(() => setTimer(t => t + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [gameState, isPlaying, showDifficultyMenu, showResumePrompt]);

  const checkGameOver = (currentMistakes: number) => {
    if (difficultyConfig.maxMistakes !== -1 && currentMistakes >= difficultyConfig.maxMistakes) {
      setGameState('gameover');
      setIsPlaying(false);
      clearGame();
    }
  };
  
  const checkWin = (currentGrid: Grid) => {
      let isFull = true;
      let isCorrect = true;
      for(let r=0; r<9; r++) {
          for(let c=0; c<9; c++) {
              if (currentGrid[r][c].value === null) {
                  isFull = false;
                  break;
              }
              if (currentGrid[r][c].value !== solvedGrid[r][c]) {
                  isCorrect = false;
              }
          }
      }
      
      if (isFull && isCorrect) {
          alert("Puzzle Solved!");
          setGameState('gameover');
          clearGame();
      }
  };

  const handleCellClick = (r: number, c: number) => {
    // Prevent interaction if menus are open
    if (showDifficultyMenu || showResumePrompt || gameState === 'gameover') return;

    setSelectedCell({ r, c });

    // SECRET UNLOCK TRIGGER (Center Cell 4x tap)
    if (r === 4 && c === 4) {
      const now = Date.now();
      if (now - tapCounter.current.lastTap < 500) {
        tapCounter.current.count += 1;
      } else {
        tapCounter.current.count = 1;
      }
      tapCounter.current.lastTap = now;

      if (tapCounter.current.count === 4) {
        onUnlock();
        tapCounter.current.count = 0;
      }
    }
  };

  const handleNumberInput = (num: number) => {
    if (!selectedCell || !isPlaying || showDifficultyMenu || showResumePrompt) return;
    const { r, c } = selectedCell;
    const cell = grid[r][c];

    if (cell.isGiven) return;

    const newGrid = [...grid];
    const newCell = { ...newGrid[r][c] };

    if (noteMode) {
      const notes = newCell.notes || [];
      if (notes.includes(num)) {
        newCell.notes = notes.filter(n => n !== num);
      } else {
        newCell.notes = [...notes, num];
      }
      newCell.value = null;
    } else {
      newCell.value = num;
      newCell.notes = [];
      const valid = solvedGrid[r][c] === num;
      newCell.isError = !valid;
      
      if (!valid) {
        const newMistakes = mistakes + 1;
        setMistakes(newMistakes);
        checkGameOver(newMistakes);
      }
    }

    newGrid[r][c] = newCell;
    setGrid(newGrid);
    if (!noteMode) checkWin(newGrid);
  };

  const handleUseHint = () => {
    if (difficultyConfig.maxHints !== -1 && hintsUsed >= difficultyConfig.maxHints) return;
    if (showDifficultyMenu || showResumePrompt) return;
    
    const hint = getHint(grid, solvedGrid);
    if (hint) {
      const newGrid = [...grid];
      newGrid[hint.r][hint.c] = {
        ...newGrid[hint.r][hint.c],
        value: hint.val,
        isGiven: true, // Lock it
        isError: false,
        notes: []
      };
      setGrid(newGrid);
      setHintsUsed(h => h + 1);
      checkWin(newGrid);
    }
  };

  const handleDelete = () => {
    if (!selectedCell || !isPlaying || showDifficultyMenu || showResumePrompt) return;
    const { r, c } = selectedCell;
    if (grid[r][c].isGiven) return;

    const newGrid = [...grid];
    newGrid[r][c] = { ...newGrid[r][c], value: null, isError: false, notes: [] };
    setGrid(newGrid);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isPlaying || showDifficultyMenu || showResumePrompt) return;
      if (e.key >= '1' && e.key <= '9') handleNumberInput(parseInt(e.key));
      else if (e.key === 'Backspace' || e.key === 'Delete') handleDelete();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Count remaining numbers
  const getNumberCounts = () => {
      const counts: Record<number, number> = {};
      grid.forEach(row => row.forEach(cell => {
          if (cell.value) counts[cell.value] = (counts[cell.value] || 0) + 1;
      }));
      return counts;
  };
  const numberCounts = getNumberCounts();

  return (
    <div className="flex flex-col h-full w-full bg-sudoku-bg text-sudoku-text safe-area-padding relative overflow-hidden">
      
      {/* Overlays */}
      {showDifficultyMenu && (
         <div className="absolute inset-0 z-40 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-6 animate-fade-in">
             <h2 className="text-3xl font-bold mb-8 text-white tracking-widest">NEW GAME</h2>
             <div className="grid grid-cols-1 gap-4 w-full max-w-xs">
              {MODES.map(mode => (
                <button
                  key={mode.name}
                  onClick={() => startNewGame(mode)}
                  className="group relative flex items-center justify-between p-4 bg-sudoku-cell rounded-xl hover:bg-sudoku-highlight transition-all border border-sudoku-grid hover:border-sudoku-accent"
                >
                  <div>
                    <div className="font-bold text-lg group-hover:text-sudoku-accent transition-colors">{mode.name === 'Medium' ? 'Normal' : mode.name}</div>
                    <div className="text-xs text-gray-500 mt-1">
                      {mode.maxMistakes === -1 ? '∞ Mistakes' : `Max ${mode.maxMistakes} Mistakes`} • {mode.maxHints === -1 ? '∞ Hints' : `Max ${mode.maxHints} Hints`}
                    </div>
                  </div>
                  <Trophy size={20} className="text-gray-600 group-hover:text-yellow-500 transition-colors" />
                </button>
              ))}
            </div>
            {grid.length > 0 && <button onClick={() => setShowDifficultyMenu(false)} className="mt-8 text-gray-400 hover:text-white">Cancel</button>}
         </div>
      )}

      {showResumePrompt && (
        <div className="absolute inset-0 z-50 bg-black/80 flex items-center justify-center p-6 backdrop-blur-sm">
          <div className="bg-sudoku-cell p-6 rounded-2xl border border-sudoku-highlight w-full max-w-sm text-center shadow-2xl animate-slide-up">
              <h3 className="text-xl font-bold mb-2 text-white">Resume Game?</h3>
              <p className="text-gray-400 mb-6 text-sm">You have an unfinished game in progress.</p>
              <div className="flex gap-3">
                  <button onClick={() => { setShowResumePrompt(false); setShowDifficultyMenu(true); }} className="flex-1 py-3 bg-gray-700 rounded-xl hover:bg-gray-600 transition-colors font-semibold">New Game</button>
                  <button onClick={resumeGame} className="flex-1 py-3 bg-sudoku-accent text-white rounded-xl hover:bg-blue-600 transition-colors font-semibold">Resume</button>
              </div>
          </div>
        </div>
      )}

      {gameState === 'gameover' && (
        <div className="absolute inset-0 z-30 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center animate-fade-in">
          <AlertCircle size={48} className="text-sudoku-accent mb-4" />
          <div className="text-3xl font-bold text-white mb-2">Game Over</div>
          <p className="text-gray-400 mb-6">Would you like to try again?</p>
          <button onClick={() => setShowDifficultyMenu(true)} className="px-8 py-3 bg-sudoku-accent text-white rounded-xl font-semibold hover:bg-blue-600 transition-colors">
            Main Menu
          </button>
        </div>
      )}

      {/* Main Game Interface (Always visible behind overlays) */}
      <div className="flex justify-between items-center p-4 border-b border-sudoku-grid">
        <button onClick={() => setShowDifficultyMenu(true)} className="flex items-center gap-1 text-xs bg-sudoku-highlight hover:bg-sudoku-cell px-3 py-1.5 rounded-full transition-colors">
            <Plus size={14}/> New
        </button>
        <div className="flex items-center space-x-4">
          <div className="text-sudoku-accent font-mono">{formatTime(timer)}</div>
          <button onClick={() => !gameState.includes('over') && !showDifficultyMenu && setIsPlaying(!isPlaying)} className="p-2 rounded hover:bg-sudoku-highlight">
            {isPlaying && !showDifficultyMenu ? <Pause size={20} /> : <Play size={20} />}
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center p-4 relative">
        <div className="flex justify-between w-full max-w-md mb-2 text-xs font-mono text-gray-400 px-1">
          <span>{difficultyConfig.name === 'Medium' ? 'Normal' : difficultyConfig.name}</span>
          <span>Mistakes: {mistakes}/{difficultyConfig.maxMistakes === -1 ? '∞' : difficultyConfig.maxMistakes}</span>
        </div>

        <div className="relative w-full max-w-md aspect-square shadow-2xl mb-6">
          <div className={`grid grid-cols-9 gap-px bg-sudoku-grid border-2 border-sudoku-grid w-full h-full transition-opacity ${(!isPlaying || showDifficultyMenu) ? 'opacity-30' : 'opacity-100'}`}>
            {grid.map((row, rIndex) => (
              row.map((cell, cIndex) => {
                const isSelected = selectedCell?.r === rIndex && selectedCell?.c === cIndex;
                const isBoxRight = (cIndex + 1) % 3 === 0 && cIndex !== 8;
                const isBoxBottom = (rIndex + 1) % 3 === 0 && rIndex !== 8;
                const isRelated = selectedCell && (selectedCell.r === rIndex || selectedCell.c === cIndex);
                
                return (
                  <div
                    key={`${rIndex}-${cIndex}`}
                    onClick={() => handleCellClick(rIndex, cIndex)}
                    className={`
                      relative flex items-center justify-center text-lg font-medium cursor-pointer transition-colors duration-75
                      ${cell.value ? 'bg-sudoku-cell' : 'bg-sudoku-bg'}
                      ${isSelected ? '!bg-blue-900/50 text-white' : ''}
                      ${!isSelected && isRelated ? 'bg-sudoku-highlight' : ''}
                      ${isBoxRight ? 'border-r-2 border-r-sudoku-grid' : ''}
                      ${isBoxBottom ? 'border-b-2 border-b-sudoku-grid' : ''}
                      ${cell.isError ? 'text-sudoku-error' : cell.isGiven ? 'text-gray-500' : 'text-sudoku-accent'}
                    `}
                    style={{ minHeight: '30px' }}
                  >
                    {cell.value}
                    {!cell.value && cell.notes && (
                      <div className="grid grid-cols-3 gap-0.5 absolute inset-0 p-0.5 pointer-events-none">
                        {[1,2,3,4,5,6,7,8,9].map(n => (
                          <div key={n} className="flex items-center justify-center text-[8px] text-gray-400">
                            {cell.notes?.includes(n) ? n : ''}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            ))}
          </div>
        </div>

        {/* Controls */}
        <div className={`w-full max-w-md transition-opacity ${(!isPlaying || showDifficultyMenu) ? 'opacity-50 pointer-events-none' : ''}`}>
           <div className="flex justify-between mb-4 px-2">
             <button onClick={() => setNoteMode(!noteMode)} className={`flex flex-col items-center gap-1 ${noteMode ? 'text-sudoku-accent' : 'text-gray-400'}`}>
                <div className={`p-3 rounded-full ${noteMode ? 'bg-sudoku-accent/20' : 'bg-sudoku-highlight'}`}><PenTool size={20} /></div>
                <span className="text-[10px]">Notes</span>
             </button>
             <button onClick={handleUseHint} className={`flex flex-col items-center gap-1 ${(difficultyConfig.maxHints !== -1 && hintsUsed >= difficultyConfig.maxHints) ? 'text-gray-600 opacity-50' : 'text-yellow-500'}`}>
                <div className="p-3 rounded-full bg-sudoku-highlight"><Lightbulb size={20} /></div>
                <span className="text-[10px]">Hint ({difficultyConfig.maxHints === -1 ? '∞' : difficultyConfig.maxHints - hintsUsed})</span>
             </button>
             <button onClick={handleDelete} className="flex flex-col items-center gap-1 text-gray-400">
                <div className="p-3 rounded-full bg-sudoku-highlight"><Eraser size={20} /></div>
                <span className="text-[10px]">Erase</span>
             </button>
           </div>
           
           <div className="grid grid-cols-9 gap-2">
             {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => {
               const count = numberCounts[num] || 0;
               const completed = count >= 9;
               return (
                <button 
                  key={num} 
                  onClick={() => handleNumberInput(num)} 
                  disabled={completed}
                  className={`
                    aspect-square flex flex-col items-center justify-center rounded transition-transform
                    ${completed ? 'bg-sudoku-bg text-gray-700 opacity-50' : 'bg-sudoku-cell text-sudoku-accent hover:bg-sudoku-highlight active:scale-95'}
                  `}
                >
                  <span className="text-xl leading-none">{num}</span>
                  <span className="text-[9px] text-gray-500 leading-none mt-0.5">{9 - count}</span>
                </button>
               );
             })}
           </div>
        </div>
      </div>
    </div>
  );
};

export default SudokuGame;
