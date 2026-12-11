import { motion } from 'framer-motion';
import {
  Edit3,
  Minus,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../../api/client';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { ScoreBadge } from '../../components/ui/ScoreBadge';
import { ScoreProgressBar } from '../../components/ui/ScoreProgressBar';
import { Skeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import type { AttendanceRow, DeductionItem } from '../../types';

interface PointManagementTabProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  preselectedUserId: string | null;
  onDataChanged: () => void;
}

const PRESET_REASONS = [
  'Late Arrival',
  'Missed Daily Standup',
  'Unannounced Extended Break',
  'Incomplete Sprint Notes',
  'Delayed PR Review SLA',
];

export const PointManagementTab: React.FC<PointManagementTabProps> = ({
  selectedDate,
  onChangeDate,
  preselectedUserId,
  onDataChanged,
}) => {
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(preselectedUserId);

  // Deduction Form Controls
  const [deductAmount, setDeductAmount] = useState(1);
  const [reason, setReason] = useState('');
  const [confirmCreateOpen, setConfirmCreateOpen] = useState(false);
  const [submittingDeduct, setSubmittingDeduct] = useState(false);

  // Edit Deduction Modal
  const [editTarget, setEditTarget] = useState<DeductionItem | null>(null);
  const [editPoints, setEditPoints] = useState(1);
  const [editReason, setEditReason] = useState('');
  const [editAuditReason, setEditAuditReason] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Reverse Deduction Dialog
  const [reverseTarget, setReverseTarget] = useState<DeductionItem | null>(null);
  const [reversalReason, setReversalReason] = useState('');
  const [reversing, setReversing] = useState(false);

  const fetchRows = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ rows: AttendanceRow[] }>(
        `/api/admin/attendance?date=${encodeURIComponent(selectedDate)}`
      );
      setRows(res.rows);
      setSelectedUserId((prev) => {
        if (preselectedUserId && res.rows.some((r) => r.user.id === preselectedUserId)) {
          return preselectedUserId;
        }
        if (prev && res.rows.some((r) => r.user.id === prev)) {
          return prev;
        }
        return res.rows[0]?.user.id ?? null;
      });
    } catch (err) {
      showToast('Failed to load users for point management', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [selectedDate, preselectedUserId, showToast]);

  useEffect(() => {
    fetchRows();
  }, [fetchRows]);

  useEffect(() => {
    if (preselectedUserId) {
      setSelectedUserId(preselectedUserId);
    }
  }, [preselectedUserId]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.user.name.toLowerCase().includes(q) ||
        r.user.email.toLowerCase().includes(q)
    );
  }, [rows, search]);

  const selectedRow = useMemo(
    () => rows.find((r) => r.user.id === selectedUserId) ?? null,
    [rows, selectedUserId]
  );

  const maxDeductible = selectedRow ? selectedRow.record.remainingPoints : 20;

  useEffect(() => {
    if (maxDeductible === 0) {
      setDeductAmount(0);
    } else {
      setDeductAmount((cur) => Math.max(1, Math.min(cur || 1, maxDeductible)));
    }
  }, [maxDeductible, selectedUserId]);

  const handleConfirmDeduction = async () => {
    if (!selectedRow) return;
    setSubmittingDeduct(true);
    try {
      await apiRequest('/api/admin/deductions', {
        method: 'POST',
        body: JSON.stringify({
          userId: selectedRow.user.id,
          date: selectedDate,
          points: deductAmount,
          reason: reason.trim(),
        }),
      });
      showToast('Point deduction confirmed', {
        description: `Deducted ${deductAmount} pt(s) from ${selectedRow.user.name}.`,
        variant: 'success',
      });
      setConfirmCreateOpen(false);
      setReason('');
      setDeductAmount(1);
      await fetchRows();
      onDataChanged();
    } catch (err) {
      showToast('Deduction rejected', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSubmittingDeduct(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      await apiRequest(`/api/admin/deductions/${editTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          points: editPoints,
          reason: editReason.trim(),
          auditReason: editAuditReason.trim(),
        }),
      });
      showToast('Deduction updated with audit log', { variant: 'success' });
      setEditTarget(null);
      await fetchRows();
      onDataChanged();
    } catch (err) {
      showToast('Failed to update deduction', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleReverse = async () => {
    if (!reverseTarget) return;
    if (reversalReason.trim().length < 2) {
      showToast('Please enter a reversal reason', { variant: 'error' });
      return;
    }
    setReversing(true);
    try {
      await apiRequest(`/api/admin/deductions/${reverseTarget.id}/reverse`, {
        method: 'POST',
        body: JSON.stringify({ reversalReason: reversalReason.trim() }),
      });
      showToast('Deduction reversed & points restored', { variant: 'success' });
      setReverseTarget(null);
      setReversalReason('');
      await fetchRows();
      onDataChanged();
    } catch (err) {
      showToast('Failed to reverse deduction', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setReversing(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left User Selector */}
      <div className="lg:col-span-4 glass-card rounded-2xl p-4 flex flex-col gap-3 max-h-[760px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#77736F]">Select Member</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && onChangeDate(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-xs font-mono text-[#202020] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
          />
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#77736F] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or email..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-xs text-[#202020] placeholder:text-[#8E8983] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {loading && rows.length === 0 ? (
            <div className="space-y-2">
              {[0, 1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : filteredRows.length === 0 ? (
            <EmptyState icon={UserCheck} title="No users matched" description="Try another search query." />
          ) : (
            filteredRows.map((row) => {
              const active = row.user.id === selectedUserId;
              return (
                <motion.button
                  key={row.user.id}
                  type="button"
                  whileHover={{ x: 2 }}
                  onClick={() => setSelectedUserId(row.user.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                    active
                      ? 'bg-[#F8ECEE] border-[#9F202B]/55 shadow-sm'
                      : 'bg-[#F3F1EC] border-[#DAD6D0] hover:bg-[#FDFCF9] hover:border-[#C2BDB4]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#202020] truncate">{row.user.name}</div>
                    <div className="text-[11px] text-[#77736F] truncate">{row.user.email}</div>
                  </div>
                  <span
                    className={`font-mono text-xs font-bold px-2 py-0.5 rounded-lg border ${
                      row.record.remainingPoints === 20
                        ? 'text-emerald-900 bg-emerald-50 border-emerald-700/20'
                        : row.record.remainingPoints === 0
                        ? 'text-[#9F202B] bg-[#F8ECEE] border-[#9F202B]/40'
                        : 'text-[#841922] bg-[#FDFCF9] border-[#C45B64]/50'
                    }`}
                  >
                    {row.record.remainingPoints}/20
                  </span>
                </motion.button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Interactive Deduction Console */}
      <div className="lg:col-span-8 space-y-5">
        {!selectedRow ? (
          <div className="glass-card rounded-2xl p-8">
            <EmptyState
              icon={UserCheck}
              title="Select a user to manage points"
              description="Choose any active team member on the left to deduct points or review deductions."
            />
          </div>
        ) : (
          <>
            <motion.div
              key={`${selectedRow.user.id}-${selectedDate}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-card rounded-3xl p-6 sm:p-7 space-y-6 relative overflow-hidden"
            >
              {/* User Header & Live Score */}
              <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#DAD6D0]">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-xl sm:text-2xl font-extrabold text-[#202020] tracking-tight">
                      {selectedRow.user.name}
                    </h2>
                    <ScoreBadge
                      remainingPoints={selectedRow.record.remainingPoints}
                      recorded={selectedRow.record.recorded}
                    />
                  </div>
                  <p className="text-xs text-[#77736F] mt-1">
                    {selectedRow.user.email} ·{' '}
                    <span className="font-mono text-[#202020] font-semibold">{selectedDate}</span>
                  </p>
                </div>

                <div className="flex items-center gap-6">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#77736F]">Starting Score</div>
                    <div className="text-xl font-bold font-mono text-[#202020]">20 / 20</div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#77736F]">Remaining</div>
                    <div className="text-4xl font-extrabold font-mono text-[#202020]">
                      <AnimatedNumber value={selectedRow.record.remainingPoints} />
                      <span className="text-base text-[#77736F]"> / 20</span>
                    </div>
                  </div>
                </div>
              </div>

              <ScoreProgressBar remainingPoints={selectedRow.record.remainingPoints} heightClass="h-3" />

              {/* Deduction Stepper & Controls */}
              {maxDeductible === 0 ? (
                <div className="p-4 rounded-2xl bg-[#F8ECEE] border border-[#C45B64]/50 flex items-center gap-3 text-xs text-[#841922]">
                  <ShieldAlert className="w-5 h-5 text-[#9F202B] shrink-0" />
                  <span>
                    {selectedRow.user.name} already has <strong>0/20</strong> points remaining on {selectedDate}.
                    Scores cannot go below 0. Reverse an existing deduction below if an adjustment is needed.
                  </span>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
                    <div className="space-y-3">
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#202020]">
                        Deduct Points
                      </label>

                      {/* [-] value [+] Stepper */}
                      <div className="flex items-center gap-3">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.92 }}
                          disabled={deductAmount <= 1}
                          onClick={() => setDeductAmount((v) => Math.max(1, v - 1))}
                          className="h-11 w-11 rounded-xl bg-[#F3F1EC] hover:bg-[#E9E7E3] border border-[#DAD6D0] flex items-center justify-center text-[#202020] disabled:opacity-40"
                          aria-label="Decrease deduction"
                        >
                          <Minus className="w-4 h-4" />
                        </motion.button>

                        <input
                          type="number"
                          min={1}
                          max={maxDeductible}
                          value={deductAmount}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            if (Number.isNaN(val)) {
                              setDeductAmount(1);
                            } else {
                              setDeductAmount(Math.max(1, Math.min(maxDeductible, val)));
                            }
                          }}
                          className="w-20 h-11 text-center font-mono text-xl font-bold rounded-xl bg-[#FDFCF9] border border-[#9F202B]/55 text-[#202020] outline-none focus:ring-2 focus:ring-[#9F202B]/15"
                        />

                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.92 }}
                          disabled={deductAmount >= maxDeductible}
                          onClick={() => setDeductAmount((v) => Math.min(maxDeductible, v + 1))}
                          className="h-11 w-11 rounded-xl bg-[#F3F1EC] hover:bg-[#E9E7E3] border border-[#DAD6D0] flex items-center justify-center text-[#202020] disabled:opacity-40"
                          aria-label="Increase deduction"
                        >
                          <Plus className="w-4 h-4" />
                        </motion.button>
                      </div>

                      {/* Quick 1..5 Presets */}
                      <div className="flex flex-wrap items-center gap-2">
                        {[1, 2, 3, 4, 5].map((preset) => {
                          const disabled = preset > maxDeductible;
                          const active = deductAmount === preset;
                          return (
                            <button
                              key={preset}
                              type="button"
                              disabled={disabled}
                              onClick={() => setDeductAmount(preset)}
                              className={`px-3.5 py-1.5 rounded-xl font-mono text-xs font-bold border transition-all disabled:opacity-30 ${
                                active
                                  ? 'bg-[#9F202B] border-[#9F202B] text-white shadow-sm'
                                  : 'bg-[#F3F1EC] border-[#DAD6D0] text-[#202020] hover:bg-[#FDFCF9]'
                              }`}
                            >
                              -{preset}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Live Projection Card */}
                    <div className="p-4 rounded-2xl bg-[#F3F1EC] border border-[#DAD6D0] space-y-2.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[#77736F]">
                        Live Score Projection
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-[#77736F]">Current Remaining</span>
                        <span className="font-mono font-bold text-[#202020]">{selectedRow.record.remainingPoints}/20</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-[#77736F]">Proposed Deduction</span>
                        <span className="font-mono font-bold text-[#9F202B]">-{deductAmount} pts</span>
                      </div>
                      <div className="pt-2 border-t border-[#DAD6D0] flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#202020]">New Score After Save</span>
                        <span className="font-mono text-lg font-extrabold text-[#202020]">
                          {Math.max(0, selectedRow.record.remainingPoints - deductAmount)} / 20
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Reason Input + Quick Chips */}
                  <div className="space-y-2.5">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#202020]">
                      Deduction Reason
                    </label>
                    <input
                      type="text"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="e.g. Late Arrival, Missed Standup..."
                      className="w-full px-4 py-3 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] focus:bg-[#FDFCF9] focus:border-[#9F202B] outline-none text-sm text-[#202020] placeholder:text-[#8E8983]"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {PRESET_REASONS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setReason(preset)}
                          className="px-2.5 py-1 rounded-lg bg-[#F3F1EC] hover:bg-[#F8ECEE] border border-[#DAD6D0] hover:border-[#C45B64] text-[11px] text-[#4A4744] hover:text-[#9F202B] transition-colors"
                        >
                          + {preset}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-end pt-1">
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.98 }}
                      disabled={reason.trim().length < 2 || deductAmount < 1}
                      onClick={() => setConfirmCreateOpen(true)}
                      className="accent-button px-6 py-3 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-45 disabled:pointer-events-none"
                    >
                      Confirm Deduction (-{deductAmount} pts)
                    </motion.button>
                  </div>
                </div>
              )}
            </motion.div>

            {/* Deductions for Selected User & Date */}
            <div className="glass-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#202020]">
                    Deductions on {selectedDate} for {selectedRow.user.name}
                  </h3>
                  <p className="text-xs text-[#77736F]">
                    Edit or reverse incorrect deductions — every change creates an immutable audit record.
                  </p>
                </div>
              </div>

              {selectedRow.record.deductions.length === 0 ? (
                <EmptyState
                  icon={Sparkles}
                  title="No deductions logged for this date"
                  description="This member holds a clean 20/20 score on the selected date."
                />
              ) : (
                <div className="space-y-2.5">
                  {selectedRow.record.deductions.map((d) => (
                    <div
                      key={d.id}
                      className="p-4 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono text-xs font-bold px-2 py-0.5 rounded-lg border ${
                              d.isReversed
                                ? 'bg-[#FDFCF9] text-[#77736F] border-[#DAD6D0] line-through'
                                : 'bg-[#F8ECEE] text-[#9F202B] border-[#C45B64]/50'
                            }`}
                          >
                            -{d.points} pts
                          </span>
                          <span className={`text-sm font-semibold ${d.isReversed ? 'line-through text-[#77736F]' : 'text-[#202020]'}`}>
                            {d.reason}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#77736F]">
                          Issued by {d.adminName} · {new Date(d.createdAt).toLocaleString()}
                        </div>
                        {d.isReversed && (
                          <div className="text-[11px] text-emerald-800 font-medium">
                            Reversed by {d.reversedByAdminName || 'Admin'}: {d.reversalReason}
                          </div>
                        )}
                      </div>

                      {!d.isReversed && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditTarget(d);
                              setEditPoints(d.points);
                              setEditReason(d.reason);
                              setEditAuditReason('');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#FDFCF9] hover:bg-[#E9E7E3] border border-[#DAD6D0] text-xs font-medium text-[#202020] inline-flex items-center gap-1.5"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReverseTarget(d);
                              setReversalReason('');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-700/20 text-xs font-medium text-emerald-900 inline-flex items-center gap-1.5"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Reverse
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Confirm New Deduction Dialog */}
      <ConfirmDialog
        open={confirmCreateOpen}
        onClose={() => setConfirmCreateOpen(false)}
        onConfirm={handleConfirmDeduction}
        loading={submittingDeduct}
        tone="warning"
        title="Confirm Point Deduction"
        description={
          selectedRow
            ? `Deduct ${deductAmount} point(s) from ${selectedRow.user.name} on ${selectedDate}? Remaining score will update immediately from ${selectedRow.record.remainingPoints}/20 to ${Math.max(
                0,
                selectedRow.record.remainingPoints - deductAmount
              )}/20.`
            : ''
        }
        confirmLabel="Confirm & Save Deduction"
      >
        <div className="p-3 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-xs text-[#77736F]">
          <span>Reason:</span> <strong className="text-[#202020]">{reason}</strong>
        </div>
      </ConfirmDialog>

      {/* Edit Deduction Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit Deduction Record"
        subtitle="Changes are logged in the immutable audit trail."
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#202020] mb-1">Adjusted Points (1–20)</label>
            <input
              type="number"
              min={1}
              max={20}
              required
              value={editPoints}
              onChange={(e) => setEditPoints(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-sm text-[#202020] font-mono outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#202020] mb-1">Deduction Reason</label>
            <input
              type="text"
              required
              value={editReason}
              onChange={(e) => setEditReason(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-sm text-[#202020] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#202020] mb-1">Audit Note (Why is this edited?)</label>
            <input
              type="text"
              required
              value={editAuditReason}
              onChange={(e) => setEditAuditReason(e.target.value)}
              placeholder="e.g. Adjusted from 3 to 1 after manager review"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-sm text-[#202020] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="px-4 py-2 rounded-xl text-sm text-[#202020] bg-[#F3F1EC] border border-[#DAD6D0]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="accent-button px-5 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingEdit ? 'Saving...' : 'Save Correction'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reverse Deduction Confirmation */}
      <ConfirmDialog
        open={Boolean(reverseTarget)}
        onClose={() => setReverseTarget(null)}
        onConfirm={handleReverse}
        loading={reversing}
        tone="accent"
        title="Reverse Deduction?"
        description={`Reversing this -${reverseTarget?.points} pt deduction will restore the points back to ${selectedRow?.user.name}'s score for ${selectedDate}.`}
        confirmLabel="Reverse & Restore Points"
      >
        <div>
          <label className="block text-xs font-medium text-[#202020] mb-1.5">Audit Reversal Reason</label>
          <input
            type="text"
            value={reversalReason}
            onChange={(e) => setReversalReason(e.target.value)}
            placeholder="e.g. Approved medical exception / incorrect entry"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-sm text-[#202020] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
          />
        </div>
      </ConfirmDialog>
    </div>
  );
};
