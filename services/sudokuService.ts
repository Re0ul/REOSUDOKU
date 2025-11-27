
import { Cell, Grid, Difficulty, DifficultyConfig } from '../types';

const BASE_GRID = [
  [1, 2, 3, 4, 5, 6, 7, 8, 9],
  [4, 5, 6, 7, 8, 9, 1, 2, 3],
  [7, 8, 9, 1, 2, 3, 4, 5, 6],
  [2, 3, 1, 5, 6, 4, 8, 9, 7],
  [5, 6, 4, 8, 9, 7, 2, 3, 1],
  [8, 9, 7, 2, 3, 1, 5, 6, 4],
  [3, 1, 2, 6, 4, 5, 9, 7, 8],
  [6, 4, 5, 9, 7, 8, 3, 1, 2],
  [9, 7, 8, 3, 1, 2, 6, 4, 5]
];

const shuffle = <T,>(array: T[]): T[] => {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
};

const generateSolvedGrid = (): number[][] => {
  let grid = BASE_GRID.map(row => [...row]);
  for (let i = 0; i < 9; i += 3) {
    const band = grid.slice(i, i + 3);
    const shuffledBand = shuffle(band);
    for (let j = 0; j < 3; j++) {
      grid[i + j] = shuffledBand[j];
    }
  }
  grid = grid[0].map((_, colIndex) => grid.map(row => row[colIndex]));
  for (let i = 0; i < 9; i += 3) {
    const band = grid.slice(i, i + 3);
    const shuffledBand = shuffle(band);
    for (let j = 0; j < 3; j++) {
      grid[i + j] = shuffledBand[j];
    }
  }
  grid = grid[0].map((_, colIndex) => grid.map(row => row[colIndex]));
  return grid;
};

export const generateSudoku = (difficulty: Difficulty): { initialGrid: Grid; solvedGrid: number[][] } => {
  const solvedNumbers = generateSolvedGrid();
  
  // Logic: More removed cells = Harder
  let attempts = 30; // Easy
  if (difficulty === 'Practice') attempts = 20;
  if (difficulty === 'Medium') attempts = 45; // Normal in UI
  if (difficulty === 'Hard') attempts = 58;

  const puzzleGrid: Grid = solvedNumbers.map((row, rIndex) =>
    row.map((val, cIndex) => ({
      value: val,
      isGiven: true,
      row: rIndex,
      col: cIndex,
      notes: []
    }))
  );

  for (let i = 0; i < attempts; i++) {
    const r = Math.floor(Math.random() * 9);
    const c = Math.floor(Math.random() * 9);
    if (puzzleGrid[r][c].value !== null) {
      puzzleGrid[r][c].value = null;
      puzzleGrid[r][c].isGiven = false;
    }
  }

  return { initialGrid: puzzleGrid, solvedGrid: solvedNumbers };
};

export const isValidMove = (grid: Grid, row: number, col: number, value: number): boolean => {
  for (let c = 0; c < 9; c++) {
    if (c !== col && grid[row][c].value === value) return false;
  }
  for (let r = 0; r < 9; r++) {
    if (r !== row && grid[r][col].value === value) return false;
  }
  const startRow = Math.floor(row / 3) * 3;
  const startCol = Math.floor(col / 3) * 3;
  for (let r = startRow; r < startRow + 3; r++) {
    for (let c = startCol; c < startCol + 3; c++) {
      if ((r !== row || c !== col) && grid[r][c].value === value) return false;
    }
  }
  return true;
};

export const getHint = (grid: Grid, solvedGrid: number[][]): { r: number, c: number, val: number } | null => {
  // Find empty cells
  const emptyCells = [];
  for(let r=0; r<9; r++) {
    for(let c=0; c<9; c++) {
      if(grid[r][c].value === null) emptyCells.push({r, c});
    }
  }
  
  if (emptyCells.length === 0) return null;
  const randomCell = emptyCells[Math.floor(Math.random() * emptyCells.length)];
  return {
    r: randomCell.r,
    c: randomCell.c,
    val: solvedGrid[randomCell.r][randomCell.c]
  };
};

// Persistence
const SAVE_KEY = 'reo_sudoku_save';

export interface SavedGameState {
  grid: Grid;
  solvedGrid: number[][];
  timer: number;
  mistakes: number;
  hintsUsed: number;
  difficultyConfig: DifficultyConfig;
  status: 'playing' | 'gameover' | 'menu';
}

export const saveGame = (state: SavedGameState) => {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error('Failed to save game', e);
  }
};

export const loadGame = (): SavedGameState | null => {
  try {
    const s = localStorage.getItem(SAVE_KEY);
    return s ? JSON.parse(s) : null;
  } catch (e) {
    return null;
  }
};

export const clearGame = () => {
  localStorage.removeItem(SAVE_KEY);
};
