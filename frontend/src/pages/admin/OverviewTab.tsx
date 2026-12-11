import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CalendarCheck2,
  MinusCircle,
  TrendingUp,
  Users,
} from 'lucide-react';
import React from 'react';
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
import { AnimatedNumber } from '../../components/ui/AnimatedNumber';
import { EmptyState } from '../../components/ui/EmptyState';
import { ScoreProgressBar } from '../../components/ui/ScoreProgressBar';
import type { AdminOverviewResponse } from '../../types';

interface OverviewTabProps {
  data: AdminOverviewResponse;
  onJumpToDeduct: (userId: string) => void;
  onNavigateTab: (tab: string) => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({ data, onJumpToDeduct, onNavigateTab }) => {
  const kpis = [
    {
      label: 'Total Users',
      value: data.kpis.totalUsers,
      sub: `${data.kpis.activeUsers} active accounts`,
      icon: Users,
      tone: 'text-[#202020] bg-[#F3F1EC] border-[#DAD6D0]',
    },
    {
      label: "Today's Average Score",
      value: data.kpis.todayAverageScore,
      decimals: 1,
      suffix: ' / 20',
      sub:
        data.kpis.todayRecordsCount > 0
          ? `${data.kpis.perfectScoreUsersToday} perfect 20/20 today`
          : 'No records logged yet',
      icon: TrendingUp,
      tone: 'text-[#202020] bg-[#F3F1EC] border-[#DAD6D0]',
    },
    {
      label: 'Total Points Deducted',
      value: data.kpis.todayTotalDeducted,
      sub: `On ${data.date}`,
      icon: MinusCircle,
      tone: 'text-[#9F202B] bg-[#F8ECEE] border-[#C45B64]/50',
    },
    {
      label: "Today's Records",
      value: data.kpis.todayRecordsCount,
      sub: `Out of ${data.kpis.activeUsers} active members`,
      icon: CalendarCheck2,
      tone: 'text-[#202020] bg-[#F3F1EC] border-[#DAD6D0]',
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi, idx) => {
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
                <div className={`p-2 rounded-xl border ${kpi.tone}`}>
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

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-[#202020]">14-Day User Performance Trend</h3>
              <p className="text-xs text-[#77736F]">Daily average score across recorded members (max 20)</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('reports')}
              className="text-xs text-[#9F202B] hover:text-[#841922] flex items-center gap-1 font-semibold"
            >
              Full Reports <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-72">
            {data.performanceChart.every((p) => p.recordsCount === 0) ? (
              <EmptyState
                icon={TrendingUp}
                title="No performance data yet"
                description="Once members have daily swear word records, their 14-day score curve will appear here."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.performanceChart}>
                  <defs>
                    <linearGradient id="adminAvgGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#9F202B" stopOpacity={0.32} />
                      <stop offset="65%" stopColor="#C45B64" stopOpacity={0.1} />
                      <stop offset="95%" stopColor="#FDFCF9" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DAD6D0" strokeOpacity={0.65} />
                  <XAxis dataKey="label" stroke="#77736F" fontSize={11} />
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
                    dataKey="averageScore"
                    name="Avg Score (/20)"
                    stroke="#9F202B"
                    strokeWidth={2.75}
                    fill="url(#adminAvgGrad)"
                    activeDot={{ r: 5, fill: '#9F202B', stroke: '#FDFCF9', strokeWidth: 2 }}
                    connectNulls
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 glass-card rounded-2xl p-6 flex flex-col">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-[#202020]">14-Day Points Deducted</h3>
            <p className="text-xs text-[#77736F]">Daily total deductions over the past 2 weeks</p>
          </div>
          <div className="flex-1 h-72">
            {data.performanceChart.every((p) => p.totalDeducted === 0) ? (
              <EmptyState
                icon={MinusCircle}
                title="No deductions recorded"
                description="Daily deduction totals will chart here whenever points are deducted."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.performanceChart}>
                  <defs>
                    <linearGradient id="adminDeductBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#9F202B" />
                      <stop offset="100%" stopColor="#C45B64" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DAD6D0" strokeOpacity={0.65} />
                  <XAxis dataKey="label" stroke="#77736F" fontSize={11} />
                  <YAxis stroke="#77736F" fontSize={11} />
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
                  <Bar dataKey="totalDeducted" name="Points Deducted" fill="url(#adminDeductBar)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Activity & Attention Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-[#202020]">Recent Deduction Activity</h3>
              <p className="text-xs text-[#77736F]">Latest point adjustments across the organization</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('history')}
              className="text-xs text-[#9F202B] hover:text-[#841922] font-semibold"
            >
              Audit History →
            </button>
          </div>

          {data.recentDeductions.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No recent deductions"
              description="Point deductions logged by administrators will appear here in real time."
            />
          ) : (
            <div className="space-y-2.5">
              {data.recentDeductions.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] flex items-center justify-between gap-4 hover:border-[#C2BDB4] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#202020] truncate">{item.userName}</span>
                      <span className="text-[11px] text-[#77736F] truncate">{item.userEmail}</span>
                      {item.isReversed && (
                        <span className="px-2 py-0.5 text-[10px] rounded-full bg-emerald-50 text-emerald-900 border border-emerald-700/20 font-semibold">
                          Reversed
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#4A4744] truncate mt-0.5">{item.reason}</p>
                    <p className="text-[11px] text-[#77736F] mt-0.5">
                      {item.date} · By {item.adminName}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-xl font-mono text-xs font-bold shrink-0 ${
                      item.isReversed
                        ? 'bg-[#FDFCF9] text-[#77736F] border border-[#DAD6D0] line-through'
                        : 'bg-[#F8ECEE] text-[#9F202B] border border-[#C45B64]/50'
                    }`}
                  >
                    -{item.points} pts
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-[#202020]">Today's Point Deductions</h3>
              <p className="text-xs text-[#77736F]">Members below 20/20 on {data.date}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('points')}
              className="text-xs text-[#9F202B] hover:text-[#841922] font-semibold"
            >
              Manage Points →
            </button>
          </div>

          {data.attentionNeeded.length === 0 ? (
            <EmptyState
              icon={AlertTriangle}
              title="All Members at 20/20"
              description="No members have deductions recorded for the selected date."
            />
          ) : (
            <div className="space-y-3">
              {data.attentionNeeded.map((u) => (
                <div
                  key={u.userId}
                  className="p-3.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#202020] truncate">{u.name}</div>
                      <div className="text-[11px] text-[#77736F] truncate">{u.email}</div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-sm font-extrabold text-[#9F202B]">{u.remainingPoints}/20</span>
                      <button
                        type="button"
                        onClick={() => onJumpToDeduct(u.userId)}
                        className="px-2.5 py-1 rounded-lg bg-[#FDFCF9] hover:bg-[#9F202B] text-[#9F202B] hover:text-white border border-[#C45B64]/50 text-[11px] font-semibold transition-colors"
                      >
                        Adjust
                      </button>
                    </div>
                  </div>
                  <ScoreProgressBar remainingPoints={u.remainingPoints} heightClass="h-1.5" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
