import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import React from 'react';
import type { DeductionItem } from '../../types';

export interface CalendarDayRecord {
  id: string;
  date: string;
  startingPoints: number;
  totalDeducted: number;
  remainingPoints: number;
  deductions: DeductionItem[];
}

interface AttendanceCalendarProps {
  month: string; // YYYY-MM
  records: CalendarDayRecord[];
  selectedDate: string | null;
  onSelectDate: (isoDate: string) => void;
  onChangeMonth: (nextMonth: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function shiftMonth(monthStr: string, delta: number): string {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(monthStr: string): string {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1, 1));
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export const AttendanceCalendar: React.FC<AttendanceCalendarProps> = ({
  month,
  records,
  selectedDate,
  onSelectDate,
  onChangeMonth,
}) => {
  const [year, mon] = month.split('-').map(Number);
  const firstDayOfWeek = new Date(Date.UTC(year, mon - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, mon, 0)).getUTCDate();

  const recordMap = new Map<string, CalendarDayRecord>();
  for (const r of records) {
    recordMap.set(r.date, r);
  }

  const cells: Array<{ day: number | null; iso: string | null }> = [];
  for (let i = 0; i < firstDayOfWeek; i++) {
    cells.push({ day: null, iso: null });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${month}-${String(day).padStart(2, '0')}`;
    cells.push({ day, iso });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(month, -1))}
            className="p-2 rounded-xl bg-[#F3F1EC] hover:bg-[#E9E7E3] border border-[#DAD6D0] text-[#202020] transition-colors"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="min-w-[150px] text-center text-sm font-bold text-[#202020] tracking-tight">
            {formatMonthLabel(month)}
          </span>
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(month, 1))}
            className="p-2 rounded-xl bg-[#F3F1EC] hover:bg-[#E9E7E3] border border-[#DAD6D0] text-[#202020] transition-colors"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#77736F]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-700" />
            20/20 Full
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#C45B64]" />
            1–19/20 Deducted
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#9F202B]" />
            0/20 Depleted
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#C5C0B8]" />
            Not recorded
          </span>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-2 text-center">
        {WEEKDAYS.map((wd) => (
          <div key={wd} className="text-[11px] font-semibold uppercase tracking-wider text-[#77736F] py-1">
            {wd}
          </div>
        ))}

        {cells.map((cell, idx) => {
          if (!cell.day || !cell.iso) {
            return <div key={`empty-${idx}`} className="h-16 sm:h-[72px] rounded-xl bg-[#F3F1EC]/50" />;
          }

          const rec = recordMap.get(cell.iso);
          const isSelected = selectedDate === cell.iso;

          let toneClass =
            'bg-[#F3F1EC] border-[#DAD6D0] text-[#77736F] hover:border-[#C2BDB4] hover:bg-[#FDFCF9]';
          let scoreText = '—';
          let dotClass = 'bg-[#C5C0B8]';

          if (rec) {
            if (rec.remainingPoints === 20) {
              toneClass =
                'bg-emerald-50/90 border-emerald-700/25 text-emerald-950 hover:border-emerald-700/45 hover:bg-emerald-50';
              scoreText = '20/20';
              dotClass = 'bg-emerald-700';
            } else if (rec.remainingPoints === 0) {
              toneClass =
                'bg-[#F8ECEE] border-[#9F202B]/45 text-[#9F202B] hover:border-[#9F202B]/70 hover:bg-[#F5E2E5]';
              scoreText = '0/20';
              dotClass = 'bg-[#9F202B]';
            } else {
              toneClass =
                'bg-[#FBF3F4] border-[#C45B64]/50 text-[#202020] hover:border-[#9F202B]/55 hover:bg-[#F8ECEE]';
              scoreText = `${rec.remainingPoints}/20`;
              dotClass = 'bg-[#C45B64]';
            }
          }

          return (
            <motion.button
              key={cell.iso}
              type="button"
              whileHover={{ y: -2, scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onSelectDate(cell.iso!)}
              className={`relative h-16 sm:h-[72px] rounded-xl border p-2 flex flex-col justify-between text-left transition-colors ${toneClass} ${
                isSelected ? 'ring-2 ring-[#9F202B] ring-offset-2 ring-offset-[#FDFCF9]' : ''
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-xs font-semibold">{cell.day}</span>
                <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
              </div>
              <div className="font-mono text-[11px] sm:text-xs font-bold tabular-nums tracking-tight">
                {scoreText}
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};
