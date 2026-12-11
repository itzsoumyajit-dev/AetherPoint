import { BarChart3, Download, FileSpreadsheet } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest, downloadFile, getLocalTodayIso } from '../../api/client';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import type { ReportResponse } from '../../types';

export const ReportsTab: React.FC = () => {
  const { showToast } = useToast();

  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('monthly');
  const [date, setDate] = useState(getLocalTodayIso());
  const [month, setMonth] = useState(() => getLocalTodayIso().slice(0, 7));
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ period, date, month });
      const res = await apiRequest<ReportResponse>(`/api/admin/reports?${params.toString()}`);
      setReport(res);
    } catch (err) {
      showToast('Failed to load report', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [period, date, month, showToast]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams({ period, date, month });
      await downloadFile(`/api/admin/reports/export?${params.toString()}`, `aetherpoint-${period}-report.csv`);
      showToast('CSV report exported', { variant: 'success' });
    } catch (err) {
      showToast('CSV export failed', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="glass-card rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex p-1 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0]">
            {(['daily', 'weekly', 'monthly'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
                  period === p
                    ? 'bg-[#9F202B] text-white shadow-sm'
                    : 'text-[#77736F] hover:text-[#202020]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          {period === 'monthly' ? (
            <input
              type="month"
              value={month}
              onChange={(e) => e.target.value && setMonth(e.target.value)}
              className="px-3.5 py-2 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-xs font-mono text-[#202020] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
            />
          ) : (
            <input
              type="date"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className="px-3.5 py-2 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-xs font-mono text-[#202020] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
            />
          )}

          {report && (
            <span className="text-xs text-[#77736F] font-mono">Window: {report.rangeLabel}</span>
          )}
        </div>

        <button
          type="button"
          disabled={exporting}
          onClick={handleExportCsv}
          className="accent-button px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-2 self-start md:self-auto disabled:opacity-60"
        >
          <Download className="w-4 h-4" />
          {exporting ? 'Exporting...' : 'Export CSV Report'}
        </button>
      </div>

      {loading || !report ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28 w-full" />
            ))}
          </div>
          <Skeleton className="h-72 w-full" />
        </div>
      ) : (
        <>
          {/* Summary KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="glass-card glass-card-hover rounded-2xl p-5">
              <div className="text-xs font-semibold text-[#77736F]">Records Analyzed</div>
              <div className="text-3xl font-extrabold font-mono text-[#202020] mt-2">
                <AnimatedNumber value={report.summary.totalRecords} />
              </div>
              <div className="text-[11px] text-[#77736F] mt-1">
                {report.summary.totalUsersTracked} members tracked
              </div>
            </div>

            <div className="glass-card glass-card-hover rounded-2xl p-5">
              <div className="text-xs font-semibold text-[#77736F]">Average Score</div>
              <div className="text-3xl font-extrabold font-mono text-[#202020] mt-2">
                <AnimatedNumber value={report.summary.averageScore} decimals={2} suffix=" / 20" />
              </div>
              <div className="text-[11px] text-[#77736F] mt-1">Period average</div>
            </div>

            <div className="glass-card glass-card-hover rounded-2xl p-5">
              <div className="text-xs font-semibold text-[#77736F]">Total Points Deducted</div>
              <div className="text-3xl font-extrabold font-mono text-[#9F202B] mt-2">
                <AnimatedNumber value={report.summary.totalDeducted} prefix="-" />
              </div>
              <div className="text-[11px] text-[#77736F] mt-1">
                Total earned: {report.summary.totalEarned} pts
              </div>
            </div>

            <div className="glass-card glass-card-hover rounded-2xl p-5">
              <div className="text-xs font-semibold text-[#77736F]">20/20 Perfect Rate</div>
              <div className="text-3xl font-extrabold font-mono text-emerald-800 mt-2">
                <AnimatedNumber value={report.summary.perfectRate} decimals={1} suffix="%" />
              </div>
              <div className="text-[11px] text-[#77736F] mt-1">Zero-deduction days</div>
            </div>
          </div>

          {/* Chart & Top Reasons */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 glass-card rounded-2xl p-6">
              <h3 className="text-sm font-bold text-[#202020] mb-1">Score &amp; Deduction Distribution</h3>
              <p className="text-xs text-[#77736F] mb-4">Daily average score across {report.rangeLabel}</p>
              {report.dailySeries.length === 0 ? (
                <EmptyState
                  icon={BarChart3}
                  title="No records in this window"
                  description="Try choosing a different date or month."
                />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.dailySeries}>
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
                      <Bar dataKey="averageScore" name="Avg Score (/20)" fill="#202020" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="totalDeducted" name="Points Deducted" fill="#9F202B" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="lg:col-span-4 glass-card rounded-2xl p-6">
              <h3 className="text-sm font-bold text-[#202020] mb-1">Top Deduction Reasons</h3>
              <p className="text-xs text-[#77736F] mb-4">Most frequent point loss drivers</p>
              {report.topReasons.length === 0 ? (
                <EmptyState
                  icon={FileSpreadsheet}
                  title="No deductions in window"
                  description="All recorded members maintained 20/20 scores."
                />
              ) : (
                <div className="space-y-2.5">
                  {report.topReasons.map((r) => (
                    <div
                      key={r.reason}
                      className="p-3 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#202020] truncate">{r.reason}</div>
                        <div className="text-[11px] text-[#77736F]">{r.occurrences} occurrence(s)</div>
                      </div>
                      <span className="font-mono text-xs font-bold text-[#9F202B] shrink-0">-{r.totalPoints} pts</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* User Report Table */}
          <div className="glass-card rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#DAD6D0]">
              <h3 className="text-sm font-bold text-[#202020]">Member Performance Summary ({report.rangeLabel})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#DAD6D0] text-[11px] uppercase tracking-wider text-[#77736F] bg-[#F3F1EC]/85">
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Days</th>
                    <th className="py-3 px-4">Earned</th>
                    <th className="py-3 px-4">Deducted</th>
                    <th className="py-3 px-4">Avg Score</th>
                    <th className="py-3 px-4">Retention</th>
                    <th className="py-3 px-4">20/20 Days</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DAD6D0] text-sm">
                  {report.userRows.map((row) => (
                    <tr key={row.userId} className="hover:bg-[#F3F1EC]/65">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#202020]">{row.name}</div>
                        <div className="text-[11px] text-[#77736F]">{row.email}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#77736F]">{row.daysRecorded}</td>
                      <td className="py-3 px-4 font-mono text-xs text-emerald-800 font-semibold">
                        {row.totalEarned}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#9F202B]">-{row.totalDeducted}</td>
                      <td className="py-3 px-4 font-mono text-xs text-[#202020]">
                        {row.averageScore !== null ? `${row.averageScore}/20` : '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#202020]">
                        {row.retentionRate !== null ? `${row.retentionRate}%` : '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#77736F]">{row.perfectDays}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
