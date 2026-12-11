import React from 'react';

interface ScoreBadgeProps {
  remainingPoints: number;
  recorded: boolean;
  size?: 'sm' | 'md';
}

export const ScoreBadge: React.FC<ScoreBadgeProps> = ({ remainingPoints, recorded, size = 'md' }) => {
  const padding = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';

  if (!recorded) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-[#DAD6D0] bg-[#F3F1EC] text-[#77736F] font-medium ${padding}`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-[#A5A09A]" />
        Not recorded
      </span>
    );
  }

  if (remainingPoints === 20) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-emerald-700/20 bg-emerald-50/90 text-emerald-900 font-semibold font-mono tabular-nums ${padding}`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-700" />
        20/20 · Full
      </span>
    );
  }

  if (remainingPoints === 0) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-[#9F202B]/40 bg-[#F8ECEE] text-[#9F202B] font-semibold font-mono tabular-nums ${padding}`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-[#9F202B]" />
        0/20 · Depleted
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-[#C45B64]/50 bg-[#FBF3F4] text-[#841922] font-semibold font-mono tabular-nums ${padding}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-[#C45B64]" />
      {remainingPoints}/20 · Deducted
    </span>
  );
};
