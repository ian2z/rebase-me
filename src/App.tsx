import React from 'react';
import { MotionConfig } from 'framer-motion';
import { useGameStore } from './store/useGameStore';
import { LevelMap } from './components/LevelMap/LevelMap';
import { GameWorkspace } from './components/GameWorkspace/GameWorkspace';

export const App: React.FC = () => {
  const view = useGameStore((s) => s.view);

  return (
    <MotionConfig reducedMotion="user">
      {view === 'workspace' ? <GameWorkspace /> : <LevelMap />}
    </MotionConfig>
  );
};

export default App;
