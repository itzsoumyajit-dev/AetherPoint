import { animate, useMotionValue, useTransform } from 'framer-motion';
import React, { useEffect, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  suffix?: string;
  prefix?: string;
  className?: string;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  decimals = 0,
  suffix = '',
  prefix = '',
  className = '',
}) => {
  const motionVal = useMotionValue(0);
  const rounded = useTransform(motionVal, (latest) => latest.toFixed(decimals));
  const [display, setDisplay] = useState(() => value.toFixed(decimals));

  useEffect(() => {
    const controls = animate(motionVal, value, {
      duration: 0.65,
      ease: [0.22, 1, 0.36, 1],
    });
    const unsubscribe = rounded.on('change', (v) => setDisplay(v));
    return () => {
      controls.stop();
      unsubscribe();
    };
  }, [value, motionVal, rounded]);

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
};
