import { CalendarCheck, MinusCircle, PlusCircle, Search, Sparkles } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { EmptyState } from '../../components/ui/EmptyState';
import { ScoreBadge } from '../../components/ui/ScoreBadge';
import { ScoreProgressBar } from '../../components/ui/ScoreProgressBar';
import { Skeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import type { AttendanceRow } from '../../types';

interface DailyAttendanceTabProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  onJumpToDeduct: (userId: string, date?: string) => void;
  onDataChanged: () => void;
}

interface AttendanceResponse {
  date: string;
  summary: {
    totalActiveUsers: number;
    recorded: number;
    unrecorded: number;
    perfect: number;
    deducted: number;
    zero: number;
  };
  rows: AttendanceRow[];
}

export const DailyAttendanceTab: React.FC<DailyAttendanceTabProps> = ({
  selectedDate,
  onChangeDate,
  onJumpToDeduct,
  onDataChanged,
}) => {
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'recorded' | 'unrecorded' | 'perfect' | 'deducted' | 'zero'>('all');
  const [data, setData] = useState<AttendanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [initializing, setInitializing] = useState(false);

  const fetchAttendance = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        date: selectedDate,
        search,
        filter,
      });
      const res = await apiRequest<AttendanceResponse>(`/api/admin/attendance?${params.toString()}`);
      setData(res);
    } catch (err) {
      showToast('Failed to load daily swear word records', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [selectedDate, search, filter, showToast]);

  useEffect(() => {
    const t = setTimeout(fetchAttendance, 150);
    return () => clearTimeout(t);
  }, [fetchAttendance]);

  const handleInitializeAll = async () => {
    setInitializing(true);
    try {
      const res = await apiRequest<{ createdCount: number; alreadyExisted: number }>('/api/admin/attendance/initialize', {
        method: 'POST',
        body: JSON.stringify({ date: selectedDate }),
      });
      showToast('Daily records synchronized', {
        description:
          res.createdCount > 0
            ? `Created ${res.createdCount} new 20/20 record(s) for ${selectedDate}.`
            : `All active members already have records for ${selectedDate}.`,
        variant: 'success',
      });
      fetchAttendance();
      onDataChanged();
    } catch (err) {
      showToast('Initialization failed', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setInitializing(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Controls & Date Summary */}
      <div className="glass-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#77736F] mb-1">
                Target Date
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => e.target.value && onChangeDate(e.target.value)}
                className="px-3.5 py-2 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-sm text-[#202020] font-mono outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
              />
            </div>

            <div className="flex-1 min-w-[220px]">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#77736F] mb-1">
                Search Member
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#77736F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name or email..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-sm text-[#202020] placeholder:text-[#8E8983] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={initializing}
            onClick={handleInitializeAll}
            className="accent-button px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-2 self-start lg:self-end disabled:opacity-60"
          >
            <PlusCircle className="w-4 h-4" />
            {initializing ? 'Initializing...' : `Initialize Missing 20/20 Records`}
          </button>
        </div>

        {/* Filter Pills */}
        {data && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#DAD6D0]">
            {[
              { id: 'all', label: `All (${data.summary.totalActiveUsers})` },
              { id: 'recorded', label: `Recorded (${data.summary.recorded})` },
              { id: 'unrecorded', label: `Not Recorded (${data.summary.unrecorded})` },
              { id: 'perfect', label: `20/20 Full (${data.summary.perfect})` },
              { id: 'deducted', label: `Deducted (${data.summary.deducted})` },
              { id: 'zero', label: `0/20 Depleted (${data.summary.zero})` },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilter(pill.id as typeof filter)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  filter === pill.id
                    ? 'bg-[#9F202B] text-white shadow-sm'
                    : 'bg-[#F3F1EC] text-[#77736F] hover:text-[#202020] border border-[#DAD6D0]'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Attendance List */}
      <div className="glass-card rounded-2xl overflow-hidden">
        {loading && !data ? (
          <div className="p-6 space-y-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : !data || data.rows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={CalendarCheck}
              title="No swear word records match"
              description="Adjust your filter or initialize daily 20-point records for this date."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DAD6D0] text-[11px] uppercase tracking-wider text-[#77736F] bg-[#F3F1EC]/85">
                  <th className="py-3.5 px-4">Member</th>
                  <th className="py-3.5 px-4 w-56">Point Meter</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Deductions</th>
                  <th className="py-3.5 px-4 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DAD6D0] text-sm">
                {data.rows.map((row) => (
                  <tr key={row.user.id} className="hover:bg-[#F3F1EC]/65 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#202020]">{row.user.name}</div>
                      <div className="text-[11px] text-[#77736F]">{row.user.email}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs font-mono">
                          <span className="text-[#202020] font-bold">{row.record.remainingPoints} / 20</span>
                          <span className="text-[#9F202B] font-semibold">
                            {row.record.totalDeducted > 0 ? `-${row.record.totalDeducted}` : '0'}
                          </span>
                        </div>
                        <ScoreProgressBar remainingPoints={row.record.remainingPoints} heightClass="h-1.5" />
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <ScoreBadge
                        remainingPoints={row.record.remainingPoints}
                        recorded={row.record.recorded}
                        size="sm"
                      />
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#77736F]">
                      {row.record.deductions.length === 0 ? (
                        <span className="inline-flex items-center gap-1 text-emerald-800 font-medium">
                          <Sparkles className="w-3.5 h-3.5" /> Clean
                        </span>
                      ) : (
                        <span>
                          {row.record.deductions.filter((d) => !d.isReversed).length} active ·{' '}
                          {row.record.deductions.filter((d) => d.isReversed).length} reversed
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onJumpToDeduct(row.user.id, selectedDate)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8ECEE] hover:bg-[#9F202B] text-[#9F202B] hover:text-white border border-[#C45B64]/50 text-xs font-semibold transition-colors"
                      >
                        <MinusCircle className="w-3.5 h-3.5" />
                        Deduct / Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
