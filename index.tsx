import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import SudokuGame from './components/SudokuGame';
import HiddenLayer from './components/HiddenChat/HiddenLayer';

const App = () => {
  const [unlocked, setUnlocked] = useState(false);

  return (
    <>
      {unlocked ? (
        <HiddenLayer onExit={() => setUnlocked(false)} />
      ) : (
        <SudokuGame onUnlock={() => setUnlocked(true)} />
      )}
    </>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<App />);