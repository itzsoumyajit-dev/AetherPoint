import { motion } from 'framer-motion';
import React from 'react';

interface ScoreProgressBarProps {
  remainingPoints: number;
  maxPoints?: number;
  heightClass?: string;
}

export const ScoreProgressBar: React.FC<ScoreProgressBarProps> = ({
  remainingPoints,
  maxPoints = 20,
  heightClass = 'h-2.5',
}) => {
  const pct = Math.max(0, Math.min(100, (remainingPoints / maxPoints) * 100));

  const barFill =
    remainingPoints === 20
      ? 'bg-gradient-to-r from-[#202020] to-[#3A3735]'
      : remainingPoints >= 12
      ? 'bg-gradient-to-r from-[#9F202B] to-[#C45B64]'
      : 'bg-[#9F202B]';

  return (
    <div className={`w-full rounded-full bg-[#E5E2DC] overflow-hidden ${heightClass}`}>
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ type: 'spring', stiffness: 120, damping: 20 }}
        className={`h-full rounded-full ${barFill}`}
      />
    </div>
  );
};
