import React from 'react';
import { MotionConfig } from 'framer-motion';
import { useGameStore } from './store/useGameStore';
import { LevelMap } from './components/LevelMap/LevelMap';
import { GameWorkspace } from './components/GameWorkspace/GameWorkspace';
import { LoadingScreen } from './components/LoadingScreen/LoadingScreen';

export const App: React.FC = () => {
  const view = useGameStore((s) => s.view);

  return (
    <MotionConfig reducedMotion="user">
      <LoadingScreen />
      {view === 'workspace' ? <GameWorkspace /> : <LevelMap />}
    </MotionConfig>
  );
};

export default App;
