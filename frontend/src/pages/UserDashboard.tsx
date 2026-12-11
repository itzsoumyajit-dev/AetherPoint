import { motion } from 'framer-motion';
import {
  Award,
  BarChart3,
  Calendar as CalendarIcon,
  Flame,
  History,
  LayoutDashboard,
  Lock,
  Search,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest, getLocalTodayIso } from '../api/client';
import { DashboardShell, type NavItem } from '../components/layout/DashboardShell';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { AttendanceCalendar } from '../components/ui/AttendanceCalendar';
import { EmptyState } from '../components/ui/EmptyState';
import { ScoreBadge } from '../components/ui/ScoreBadge';
import { ScoreProgressBar } from '../components/ui/ScoreProgressBar';
import { DashboardSkeleton } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { UserDashboardResponse } from '../types';

const USER_NAV: NavItem[] = [
  { id: 'overview', label: 'My Overview', icon: LayoutDashboard },
  { id: 'calendar', label: 'Swear Word Calendar', icon: CalendarIcon },
  { id: 'deductions', label: 'Deduction Log', icon: History },
  { id: 'performance', label: 'Monthly Performance', icon: BarChart3 },
];

export const UserDashboard: React.FC = () => {
  const { actor, logout } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [selectedDate, setSelectedDate] = useState(getLocalTodayIso());
  const [month, setMonth] = useState(() => getLocalTodayIso().slice(0, 7));
  const [data, setData] = useState<UserDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [deductionSearch, setDeductionSearch] = useState('');
  const [deductionFilter, setDeductionFilter] = useState<'all' | 'active' | 'reversed'>('all');

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<UserDashboardResponse>(
        `/api/user/dashboard?date=${encodeURIComponent(selectedDate)}&month=${encodeURIComponent(month)}`
      );
      setData(res);
    } catch (err) {
      showToast('Failed to load your dashboard', {
        description: err instanceof Error ? err.message : 'Please try refreshing.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [selectedDate, month, showToast]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const selectedCalendarRecord = useMemo(() => {
    if (!data) return null;
    return data.calendarRecords.find((r) => r.date === selectedDate) ?? null;
  }, [data, selectedDate]);

  const monthDailyChart = useMemo(() => {
    if (!data) return [];
    return data.calendarRecords.map((r) => ({
      date: r.date.slice(5),
      score: r.remainingPoints,
      deducted: r.totalDeducted,
    }));
  }, [data]);

  const filteredDeductions = useMemo(() => {
    if (!data) return [];
    return data.deductions.filter((d) => {
      if (deductionFilter === 'active' && d.isReversed) return false;
      if (deductionFilter === 'reversed' && !d.isReversed) return false;
      if (deductionSearch.trim()) {
        const q = deductionSearch.toLowerCase();
        return d.reason.toLowerCase().includes(q) || d.date.includes(q);
      }
      return true;
    });
  }, [data, deductionSearch, deductionFilter]);

  if (!actor || actor.role !== 'USER') return null;

  return (
    <DashboardShell
      actor={actor}
      navItems={USER_NAV}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onLogout={logout}
      headerActions={
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-[#77736F] text-xs font-medium">
            <Lock className="w-3.5 h-3.5 text-[#202020]" />
            Read-Only Verified View
          </span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              const v = e.target.value;
              if (v) {
                setSelectedDate(v);
                setMonth(v.slice(0, 7));
              }
            }}
            className="px-3 py-1.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-xs font-mono text-[#202020] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
          />
        </div>
      }
    >
      {loading || !data ? (
        <DashboardSkeleton />
      ) : (
        <>
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Hero Score Banner */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass-card rounded-3xl p-6 sm:p-8 relative overflow-hidden"
              >
                <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-7 space-y-4">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#9F202B]">
                        Daily Score · {data.selectedDate}
                      </span>
                      <ScoreBadge
                        remainingPoints={data.todayRecord.remainingPoints}
                        recorded={data.todayRecord.recorded}
                      />
                    </div>
                    <div className="flex items-baseline gap-3">
                      <span className="text-6xl sm:text-7xl font-extrabold font-mono tracking-tight text-[#202020]">
                        <AnimatedNumber value={data.todayRecord.remainingPoints} />
                      </span>
                      <span className="text-2xl font-mono font-semibold text-[#77736F]">/ 20</span>
                    </div>
                    <ScoreProgressBar remainingPoints={data.todayRecord.remainingPoints} heightClass="h-3" />
                    <div className="flex flex-wrap items-center gap-6 text-xs text-[#77736F] pt-1">
                      <span>
                        Starting Allocation: <strong className="text-[#202020] font-mono">20 pts</strong>
                      </span>
                      <span>
                        Deducted on {data.selectedDate}:{' '}
                        <strong className="text-[#9F202B] font-mono">-{data.todayRecord.totalDeducted} pts</strong>
                      </span>
                      <span>
                        Status:{' '}
                        <strong className="text-[#202020]">
                          {data.todayRecord.recorded ? 'Recorded' : 'Awaiting Record'}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="lg:col-span-5 rounded-2xl bg-[#F3F1EC] border border-[#DAD6D0] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#202020]">Deductions on {data.selectedDate}</span>
                      <span className="text-[11px] font-mono text-[#77736F]">
                        {data.todayRecord.deductions.length} item(s)
                      </span>
                    </div>
                    {data.todayRecord.deductions.length === 0 ? (
                      <div className="py-5 text-center text-xs text-emerald-800 flex flex-col items-center gap-1.5">
                        <Sparkles className="w-4 h-4" />
                        No point deductions recorded for this date.
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                        {data.todayRecord.deductions.map((d) => (
                          <div
                            key={d.id}
                            className={`p-2.5 rounded-xl border text-xs ${
                              d.isReversed
                                ? 'bg-[#FDFCF9] border-[#DAD6D0] text-[#77736F] line-through'
                                : 'bg-[#F8ECEE] border-[#C45B64]/50 text-[#202020]'
                            }`}
                          >
                            <div className="flex items-center justify-between font-semibold">
                              <span>{d.reason}</span>
                              <span className="font-mono text-[#9F202B]">-{d.points} pts</span>
                            </div>
                            <div className="text-[10px] text-[#77736F] mt-1">
                              By {d.adminName}
                              {d.isReversed && d.reversalReason ? ` · Reversed: ${d.reversalReason}` : ''}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>

              {/* 4 KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[
                  {
                    label: 'Total Points Earned',
                    value: data.stats.totalPointsEarned,
                    sub: `Across ${data.stats.recordedDaysCount} recorded days`,
                    icon: Award,
                    accent: 'text-[#202020] bg-[#F3F1EC] border-[#DAD6D0]',
                  },
                  {
                    label: 'Average Daily Score',
                    value: data.stats.averageScore,
                    decimals: 1,
                    suffix: ' / 20',
                    sub: `Total deducted: ${data.stats.totalDeductedAllTime} pts`,
                    icon: TrendingUp,
                    accent: 'text-[#9F202B] bg-[#F8ECEE] border-[#C45B64]/50',
                  },
                  {
                    label: 'Perfect 20/20 Days',
                    value: data.stats.perfectDaysCount,
                    sub: `${
                      data.stats.recordedDaysCount > 0
                        ? Math.round((data.stats.perfectDaysCount / data.stats.recordedDaysCount) * 100)
                        : 100
                    }% perfection rate`,
                    icon: Sparkles,
                    accent: 'text-emerald-800 bg-emerald-50 border-emerald-700/20',
                  },
                  {
                    label: 'Current 20/20 Streak',
                    value: data.stats.perfectStreak,
                    suffix: ' days',
                    sub: 'Consecutive full-point days',
                    icon: Flame,
                    accent: 'text-[#202020] bg-[#F3F1EC] border-[#DAD6D0]',
                  },
                ].map((kpi, idx) => {
                  const Icon = kpi.icon;
                  return (
                    <motion.div
                      key={kpi.label}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.06 }}
                      className="glass-card glass-card-hover rounded-2xl p-5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#77736F]">{kpi.label}</span>
                        <div className={`p-2 rounded-xl border ${kpi.accent}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                      </div>
                      <div className="text-3xl sm:text-4xl font-extrabold font-mono tracking-tight text-[#202020] mt-3">
                        <AnimatedNumber value={kpi.value} decimals={kpi.decimals ?? 0} suffix={kpi.suffix ?? ''} />
                      </div>
                      <p className="text-[11px] text-[#77736F] mt-1">{kpi.sub}</p>
                    </motion.div>
                  );
                })}
              </div>

              {/* Monthly Trend Chart & Recent Deductions */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 glass-card rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-sm font-bold text-[#202020]">Daily Score Trajectory ({data.month})</h3>
                      <p className="text-xs text-[#77736F]">Your daily remaining score out of 20</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('calendar')}
                      className="text-xs text-[#9F202B] hover:text-[#841922] font-semibold"
                    >
                      Open Calendar →
                    </button>
                  </div>
                  {monthDailyChart.length === 0 ? (
                    <EmptyState
                      icon={CalendarIcon}
                      title="No records this month"
                      description="Once daily swear word records exist for this month, your score curve will render here."
                    />
                  ) : (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={monthDailyChart}>
                          <defs>
                            <linearGradient id="userScoreGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#9F202B" stopOpacity={0.32} />
                              <stop offset="65%" stopColor="#C45B64" stopOpacity={0.1} />
                              <stop offset="95%" stopColor="#FDFCF9" stopOpacity={0.0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#DAD6D0" strokeOpacity={0.65} />
                          <XAxis dataKey="date" stroke="#77736F" fontSize={11} />
                          <YAxis domain={[0, 20]} stroke="#77736F" fontSize={11} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#FDFCF9',
                              border: '1px solid #DAD6D0',
                              borderRadius: '12px',
                              fontSize: '12px',
                              color: '#202020',
                              boxShadow: '0 8px 24px rgba(32,32,32,0.1)',
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey="score"
                            name="Remaining Points"
                            stroke="#9F202B"
                            strokeWidth={2.75}
                            fill="url(#userScoreGrad)"
                            activeDot={{ r: 5, fill: '#9F202B', stroke: '#FDFCF9', strokeWidth: 2 }}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 glass-card rounded-2xl p-6 flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-sm font-bold text-[#202020]">Recent Deductions</h3>
                      <p className="text-xs text-[#77736F]">Latest point adjustments &amp; reasons</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('deductions')}
                      className="text-xs text-[#9F202B] hover:text-[#841922] font-semibold"
                    >
                      View all →
                    </button>
                  </div>

                  {data.deductions.length === 0 ? (
                    <EmptyState
                      icon={Sparkles}
                      title="Clean Record"
                      description="You have zero point deductions on file."
                    />
                  ) : (
                    <div className="space-y-2.5 overflow-y-auto max-h-64 pr-1">
                      {data.deductions.slice(0, 6).map((d) => (
                        <div
                          key={d.id}
                          className="p-3 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#202020] truncate">{d.reason}</div>
                            <div className="text-[11px] text-[#77736F] mt-0.5">
                              {d.date} · By {d.adminName}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-lg text-xs font-mono font-bold shrink-0 ${
                              d.isReversed
                                ? 'bg-[#FDFCF9] text-[#77736F] border border-[#DAD6D0] line-through'
                                : 'bg-[#F8ECEE] text-[#9F202B] border border-[#C45B64]/50'
                            }`}
                          >
                            -{d.points}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'calendar' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 glass-card rounded-2xl p-6">
                <AttendanceCalendar
                  month={month}
                  records={data.calendarRecords}
                  selectedDate={selectedDate}
                  onSelectDate={(iso) => setSelectedDate(iso)}
                  onChangeMonth={(nextMonth) => setMonth(nextMonth)}
                />
              </div>

              <div className="lg:col-span-4 glass-card rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-[#77736F]">Selected Date</div>
                    <div className="text-lg font-bold text-[#202020] font-mono">{selectedDate}</div>
                  </div>
                  <ScoreBadge
                    remainingPoints={selectedCalendarRecord ? selectedCalendarRecord.remainingPoints : 20}
                    recorded={Boolean(selectedCalendarRecord)}
                  />
                </div>

                {!selectedCalendarRecord ? (
                  <EmptyState
                    icon={CalendarIcon}
                    title="No Record Logged"
                    description="No swear word or point record exists for this date."
                  />
                ) : (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] space-y-2.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-[#77736F]">Starting Points</span>
                        <span className="font-mono font-semibold text-[#202020]">20</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-[#77736F]">Total Deducted</span>
                        <span className="font-mono font-semibold text-[#9F202B]">
                          -{selectedCalendarRecord.totalDeducted}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm pt-2 border-t border-[#DAD6D0]">
                        <span className="font-semibold text-[#202020]">Remaining Score</span>
                        <span className="font-mono font-bold text-[#202020]">
                          {selectedCalendarRecord.remainingPoints} / 20
                        </span>
                      </div>
                      <ScoreProgressBar remainingPoints={selectedCalendarRecord.remainingPoints} />
                    </div>

                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-[#202020]">Deduction Breakdown</div>
                      {selectedCalendarRecord.deductions.length === 0 ? (
                        <p className="text-xs text-emerald-800 py-3">Perfect 20/20 day — no deductions.</p>
                      ) : (
                        selectedCalendarRecord.deductions.map((d) => (
                          <div
                            key={d.id}
                            className="p-3 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-xs space-y-1"
                          >
                            <div className="flex justify-between font-semibold">
                              <span className={d.isReversed ? 'line-through text-[#77736F]' : 'text-[#202020]'}>
                                {d.reason}
                              </span>
                              <span className="font-mono text-[#9F202B]">-{d.points}</span>
                            </div>
                            <div className="text-[11px] text-[#77736F]">By {d.adminName}</div>
                            {d.isReversed && (
                              <div className="text-[11px] text-emerald-800">
                                Reversed: {d.reversalReason || 'Correction applied'}
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'deductions' && (
            <div className="glass-card rounded-2xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[#77736F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={deductionSearch}
                    onChange={(e) => setDeductionSearch(e.target.value)}
                    placeholder="Filter by reason or YYYY-MM-DD..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-sm text-[#202020] placeholder:text-[#8E8983] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
                  />
                </div>
                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0]">
                  {(['all', 'active', 'reversed'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setDeductionFilter(f)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                        deductionFilter === f
                          ? 'bg-[#9F202B] text-white'
                          : 'text-[#77736F] hover:text-[#202020]'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {filteredDeductions.length === 0 ? (
                <EmptyState
                  icon={TrendingDown}
                  title="No matching deductions"
                  description="Try adjusting your search or filter criteria."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#DAD6D0] text-[11px] uppercase tracking-wider text-[#77736F]">
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Points</th>
                        <th className="py-3 px-4">Reason</th>
                        <th className="py-3 px-4">Issued By</th>
                        <th className="py-3 px-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DAD6D0] text-sm">
                      {filteredDeductions.map((d) => (
                        <tr key={d.id} className="hover:bg-[#F3F1EC]/70 transition-colors">
                          <td className="py-3.5 px-4 font-mono text-xs text-[#77736F]">{d.date}</td>
                          <td className="py-3.5 px-4 font-mono font-bold text-[#9F202B]">-{d.points}</td>
                          <td className="py-3.5 px-4 text-[#202020]">
                            <div>{d.reason}</div>
                            {d.isReversed && d.reversalReason && (
                              <div className="text-[11px] text-emerald-800 mt-0.5">
                                Reversal note: {d.reversalReason}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#77736F]">{d.adminName}</td>
                          <td className="py-3.5 px-4">
                            {d.isReversed ? (
                              <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-900 border border-emerald-700/20">
                                Reversed
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F8ECEE] text-[#9F202B] border border-[#C45B64]/50">
                                Applied
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'performance' && (
            <div className="space-y-6">
              <div className="glass-card rounded-2xl p-6">
                <h3 className="text-sm font-bold text-[#202020] mb-1">Monthly Earned vs Deducted Points</h3>
                <p className="text-xs text-[#77736F] mb-5">Last 6 months aggregate performance</p>
                {data.monthlyPerformance.length === 0 ? (
                  <EmptyState
                    icon={BarChart3}
                    title="No monthly history yet"
                    description="Monthly analytics will appear once swear word records exist."
                  />
                ) : (
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.monthlyPerformance}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#DAD6D0" strokeOpacity={0.65} />
                        <XAxis dataKey="month" stroke="#77736F" fontSize={12} />
                        <YAxis stroke="#77736F" fontSize={12} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#FDFCF9',
                            border: '1px solid #DAD6D0',
                            borderRadius: '12px',
                            fontSize: '12px',
                            color: '#202020',
                          }}
                        />
                        <Bar dataKey="totalEarned" name="Points Earned" fill="#202020" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="totalDeducted" name="Points Deducted" fill="#9F202B" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="glass-card rounded-2xl p-6 overflow-x-auto">
                <h3 className="text-sm font-bold text-[#202020] mb-4">Monthly Breakdown</h3>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#DAD6D0] text-[11px] uppercase tracking-wider text-[#77736F]">
                      <th className="py-3 px-4">Month</th>
                      <th className="py-3 px-4">Days Recorded</th>
                      <th className="py-3 px-4">Total Earned</th>
                      <th className="py-3 px-4">Total Deducted</th>
                      <th className="py-3 px-4">Average Score</th>
                      <th className="py-3 px-4">20/20 Days</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DAD6D0] text-sm">
                    {data.monthlyPerformance.map((m) => (
                      <tr key={m.month} className="hover:bg-[#F3F1EC]/70">
                        <td className="py-3 px-4 font-mono font-semibold text-[#202020]">{m.month}</td>
                        <td className="py-3 px-4 font-mono text-[#77736F]">{m.daysRecorded}</td>
                        <td className="py-3 px-4 font-mono text-emerald-800 font-semibold">{m.totalEarned}</td>
                        <td className="py-3 px-4 font-mono text-[#9F202B]">-{m.totalDeducted}</td>
                        <td className="py-3 px-4 font-mono text-[#202020]">{m.averageScore} / 20</td>
                        <td className="py-3 px-4 font-mono text-[#77736F]">{m.perfectDays}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </DashboardShell>
  );
};
