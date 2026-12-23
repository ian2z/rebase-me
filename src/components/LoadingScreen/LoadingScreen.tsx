import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface LoadingScreenProps {
  minDurationMs?: number;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  minDurationMs = 1100,
}) => {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, minDurationMs);
    return () => window.clearTimeout(timer);
  }, [minDurationMs]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="loading-screen"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-canvas"
          aria-label="Loading"
        >
          <div className="relative flex flex-col items-center">
            {/* Subtle expanding ring pulse behind the logo */}
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: [0.9, 1.18, 0.9], opacity: [0.18, 0.04, 0.18] }}
              transition={{
                duration: 2.2,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              className="pointer-events-none absolute -inset-6 rounded-full border border-gh-blue/30"
            />

            {/* Animated logo */}
            <motion.img
              src="/logo-rebase-me.png"
              alt="REBASE ME"
              initial={{ opacity: 0, scale: 0.92, y: 6 }}
              animate={{
                opacity: 1,
                scale: [1, 1.03, 1],
                y: 0,
              }}
              transition={{
                opacity: { duration: 0.35, ease: 'easeOut' },
                y: { duration: 0.35, ease: 'easeOut' },
                scale: {
                  duration: 1.8,
                  repeat: Infinity,
                  ease: 'easeInOut',
                },
              }}
              className="relative h-28 w-auto select-none object-contain sm:h-32"
              draggable={false}
            />

            {/* Minimal hairline loading bar */}
            <div className="mt-6 h-[2px] w-44 overflow-hidden bg-elevated">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{
                  duration: minDurationMs / 1000,
                  ease: [0.22, 1, 0.36, 1],
                }}
                style={{ transformOrigin: 'left center' }}
                className="h-full w-full bg-gradient-to-r from-gh-blue via-gh-green to-gh-green"
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
