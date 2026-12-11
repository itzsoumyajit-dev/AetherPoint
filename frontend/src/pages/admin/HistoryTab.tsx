import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  History,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import type { AuditLogItem } from '../../types';

interface DeductionLedgerItem {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  date: string;
  dailyRemainingPoints: number;
  points: number;
  reason: string;
  isReversed: boolean;
  reversalReason: string | null;
  reversedAt: string | null;
  adminName: string;
  reversedByAdminName: string | null;
  createdAt: string;
}

interface HistoryTabProps {
  onDataChanged: () => void;
}

export const HistoryTab: React.FC<HistoryTabProps> = ({ onDataChanged }) => {
  const { showToast } = useToast();

  const [subTab, setSubTab] = useState<'ledger' | 'audit'>('ledger');

  // Ledger state
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerStatus, setLedgerStatus] = useState<'all' | 'active' | 'reversed'>('all');
  const [ledgerDate, setLedgerDate] = useState('');
  const [ledgerPage, setLedgerPage] = useState(1);
  const [ledgerData, setLedgerData] = useState<{
    pagination: { page: number; totalPages: number; total: number };
    deductions: DeductionLedgerItem[];
  } | null>(null);
  const [loadingLedger, setLoadingLedger] = useState(true);

  // Edit / Reverse modals
  const [editTarget, setEditTarget] = useState<DeductionLedgerItem | null>(null);
  const [editPoints, setEditPoints] = useState(1);
  const [editReason, setEditReason] = useState('');
  const [editAuditReason, setEditAuditReason] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [reverseTarget, setReverseTarget] = useState<DeductionLedgerItem | null>(null);
  const [reversalReason, setReversalReason] = useState('');
  const [reversing, setReversing] = useState(false);

  // Audit Log state
  const [auditSearch, setAuditSearch] = useState('');
  const [auditAction, setAuditAction] = useState('');
  const [auditPage, setAuditPage] = useState(1);
  const [auditData, setAuditData] = useState<{
    pagination: { page: number; totalPages: number; total: number };
    logs: AuditLogItem[];
  } | null>(null);
  const [loadingAudit, setLoadingAudit] = useState(false);

  const fetchLedger = useCallback(async () => {
    setLoadingLedger(true);
    try {
      const params = new URLSearchParams({
        search: ledgerSearch,
        status: ledgerStatus,
        date: ledgerDate,
        page: String(ledgerPage),
        limit: '12',
      });
      const res = await apiRequest<NonNullable<typeof ledgerData>>(`/api/admin/deductions?${params.toString()}`);
      setLedgerData(res);
    } catch (err) {
      showToast('Failed to load deduction history', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setLoadingLedger(false);
    }
  }, [ledgerSearch, ledgerStatus, ledgerDate, ledgerPage, showToast]);

  const fetchAudit = useCallback(async () => {
    setLoadingAudit(true);
    try {
      const params = new URLSearchParams({
        search: auditSearch,
        action: auditAction,
        page: String(auditPage),
        limit: '15',
      });
      const res = await apiRequest<NonNullable<typeof auditData>>(`/api/admin/audit-logs?${params.toString()}`);
      setAuditData(res);
    } catch (err) {
      showToast('Failed to load audit logs', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setLoadingAudit(false);
    }
  }, [auditSearch, auditAction, auditPage, showToast]);

  useEffect(() => {
    if (subTab === 'ledger') {
      const t = setTimeout(fetchLedger, 150);
      return () => clearTimeout(t);
    }
  }, [subTab, fetchLedger]);

  useEffect(() => {
    if (subTab === 'audit') {
      const t = setTimeout(fetchAudit, 150);
      return () => clearTimeout(t);
    }
  }, [subTab, fetchAudit]);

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
      showToast('Deduction corrected', { variant: 'success' });
      setEditTarget(null);
      fetchLedger();
      onDataChanged();
    } catch (err) {
      showToast('Edit rejected', {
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
      showToast('Reversal reason required', { variant: 'error' });
      return;
    }
    setReversing(true);
    try {
      await apiRequest(`/api/admin/deductions/${reverseTarget.id}/reverse`, {
        method: 'POST',
        body: JSON.stringify({ reversalReason: reversalReason.trim() }),
      });
      showToast('Deduction reversed & score restored', { variant: 'success' });
      setReverseTarget(null);
      fetchLedger();
      onDataChanged();
    } catch (err) {
      showToast('Reversal failed', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setReversing(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-2xl bg-[#FDFCF9] border border-[#DAD6D0] shadow-card">
          <button
            type="button"
            onClick={() => setSubTab('ledger')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all ${
              subTab === 'ledger'
                ? 'bg-[#9F202B] text-white shadow-sm'
                : 'text-[#77736F] hover:text-[#202020]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Deduction Ledger
          </button>
          <button
            type="button"
            onClick={() => setSubTab('audit')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all ${
              subTab === 'audit'
                ? 'bg-[#9F202B] text-white shadow-sm'
                : 'text-[#77736F] hover:text-[#202020]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Immutable Audit Trail
          </button>
        </div>
      </div>

      {subTab === 'ledger' ? (
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-[#DAD6D0] flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-[#77736F] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={ledgerSearch}
                onChange={(e) => {
                  setLedgerSearch(e.target.value);
                  setLedgerPage(1);
                }}
                placeholder="Search user, email, or reason..."
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-sm text-[#202020] placeholder:text-[#8E8983] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
              />
            </div>

            <input
              type="date"
              value={ledgerDate}
              onChange={(e) => {
                setLedgerDate(e.target.value);
                setLedgerPage(1);
              }}
              className="px-3 py-2 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-xs font-mono text-[#202020] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
            />
            {ledgerDate && (
              <button
                type="button"
                onClick={() => setLedgerDate('')}
                className="text-xs font-semibold text-[#9F202B] hover:underline"
              >
                Clear date
              </button>
            )}

            <select
              value={ledgerStatus}
              onChange={(e) => {
                setLedgerStatus(e.target.value as 'all' | 'active' | 'reversed');
                setLedgerPage(1);
              }}
              className="px-3 py-2 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-xs text-[#202020] outline-none"
            >
              <option value="all">All Deductions</option>
              <option value="active">Active Only</option>
              <option value="reversed">Reversed Only</option>
            </select>
          </div>

          {loadingLedger && !ledgerData ? (
            <div className="p-6 space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : !ledgerData || ledgerData.deductions.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={History}
                title="No deduction history matched"
                description="Try clearing the date filter or search query."
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#DAD6D0] text-[11px] uppercase tracking-wider text-[#77736F] bg-[#F3F1EC]/85">
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Member</th>
                      <th className="py-3 px-4">Points</th>
                      <th className="py-3 px-4">Reason</th>
                      <th className="py-3 px-4">Admin</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DAD6D0] text-sm">
                    {ledgerData.deductions.map((d) => (
                      <tr key={d.id} className="hover:bg-[#F3F1EC]/65">
                        <td className="py-3.5 px-4 font-mono text-xs text-[#77736F]">{d.date}</td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-[#202020]">{d.userName}</div>
                          <div className="text-[11px] text-[#77736F]">
                            {d.userEmail} · Day Score: {d.dailyRemainingPoints}/20
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-[#9F202B]">-{d.points}</td>
                        <td className="py-3.5 px-4 text-[#202020] max-w-xs">
                          <div className={d.isReversed ? 'line-through text-[#77736F]' : ''}>{d.reason}</div>
                          {d.isReversed && d.reversalReason && (
                            <div className="text-[11px] text-emerald-800 mt-0.5">
                              Reversed: {d.reversalReason}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#77736F]">{d.adminName}</td>
                        <td className="py-3.5 px-4">
                          {d.isReversed ? (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-900 border border-emerald-700/20">
                              Reversed
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F8ECEE] text-[#9F202B] border border-[#C45B64]/50">
                              Active
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {!d.isReversed && (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditTarget(d);
                                  setEditPoints(d.points);
                                  setEditReason(d.reason);
                                  setEditAuditReason('');
                                }}
                                className="p-1.5 rounded-lg bg-[#F3F1EC] hover:bg-[#FDFCF9] border border-[#DAD6D0] text-[#77736F] hover:text-[#202020]"
                                title="Edit deduction"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReverseTarget(d);
                                  setReversalReason('');
                                }}
                                className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-700/20 text-emerald-900"
                                title="Reverse deduction"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between px-4 py-3 border-t border-[#DAD6D0] text-xs text-[#77736F]">
                <span>
                  Page <strong className="text-[#202020]">{ledgerData.pagination.page}</strong> of{' '}
                  <strong className="text-[#202020]">{ledgerData.pagination.totalPages}</strong> ·{' '}
                  {ledgerData.pagination.total} entries
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={ledgerPage <= 1}
                    onClick={() => setLedgerPage((p) => p - 1)}
                    className="p-1.5 rounded-lg bg-[#F3F1EC] border border-[#DAD6D0] text-[#202020] disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={ledgerPage >= ledgerData.pagination.totalPages}
                    onClick={() => setLedgerPage((p) => p + 1)}
                    className="p-1.5 rounded-lg bg-[#F3F1EC] border border-[#DAD6D0] text-[#202020] disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-[#DAD6D0] flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-[#77736F] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => {
                  setAuditSearch(e.target.value);
                  setAuditPage(1);
                }}
                placeholder="Search audit logs..."
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-sm text-[#202020] placeholder:text-[#8E8983] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
              />
            </div>

            <select
              value={auditAction}
              onChange={(e) => {
                setAuditAction(e.target.value);
                setAuditPage(1);
              }}
              className="px-3 py-2 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-xs text-[#202020] outline-none"
            >
              <option value="">All Actions</option>
              <option value="DEDUCTION_CREATED">DEDUCTION_CREATED</option>
              <option value="DEDUCTION_UPDATED">DEDUCTION_UPDATED</option>
              <option value="DEDUCTION_REVERSED">DEDUCTION_REVERSED</option>
              <option value="RECORD_INITIALIZED">RECORD_INITIALIZED</option>
              <option value="USER_CREATED">USER_CREATED</option>
              <option value="USER_UPDATED">USER_UPDATED</option>
              <option value="USER_DEACTIVATED">USER_DEACTIVATED</option>
              <option value="USER_REACTIVATED">USER_REACTIVATED</option>
              <option value="USER_DELETED">USER_DELETED</option>
            </select>
          </div>

          {loadingAudit && !auditData ? (
            <div className="p-6 space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : !auditData || auditData.logs.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={ShieldCheck}
                title="No audit events found"
                description="Audit events are automatically recorded on every mutation."
              />
            </div>
          ) : (
            <>
              <div className="divide-y divide-[#DAD6D0]">
                {auditData.logs.map((log) => (
                  <div key={log.id} className="p-4 hover:bg-[#F3F1EC]/65 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-lg bg-[#F8ECEE] border border-[#C45B64]/50 font-mono text-[11px] font-semibold text-[#9F202B]">
                          {log.action}
                        </span>
                        {log.targetUser && (
                          <span className="text-xs font-semibold text-[#202020]">
                            {log.targetUser.name} ({log.targetUser.email})
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#4A4744]">{log.reason || 'System action recorded'}</p>
                      <p className="text-[11px] text-[#77736F]">
                        Actor: {log.admin?.name || log.actorType} · Entity: {log.entityType}
                      </p>
                    </div>
                    <div className="text-[11px] font-mono text-[#77736F] shrink-0">
                      {new Date(log.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between px-4 py-3 border-t border-[#DAD6D0] text-xs text-[#77736F]">
                <span>
                  Page <strong className="text-[#202020]">{auditData.pagination.page}</strong> of{' '}
                  <strong className="text-[#202020]">{auditData.pagination.totalPages}</strong> ·{' '}
                  {auditData.pagination.total} events
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={auditPage <= 1}
                    onClick={() => setAuditPage((p) => p - 1)}
                    className="p-1.5 rounded-lg bg-[#F3F1EC] border border-[#DAD6D0] text-[#202020] disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={auditPage >= auditData.pagination.totalPages}
                    onClick={() => setAuditPage((p) => p + 1)}
                    className="p-1.5 rounded-lg bg-[#F3F1EC] border border-[#DAD6D0] text-[#202020] disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Edit Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit Deduction"
        subtitle={editTarget ? `${editTarget.userName} · ${editTarget.date}` : ''}
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#202020] mb-1">Points (1–20)</label>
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
            <label className="block text-xs font-medium text-[#202020] mb-1">Reason</label>
            <input
              type="text"
              required
              value={editReason}
              onChange={(e) => setEditReason(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-sm text-[#202020] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#202020] mb-1">Audit Note</label>
            <input
              type="text"
              required
              value={editAuditReason}
              onChange={(e) => setEditAuditReason(e.target.value)}
              placeholder="Explain why this correction is being made"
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
              className="accent-button px-5 py-2 rounded-xl text-sm font-semibold text-white"
            >
              {savingEdit ? 'Saving...' : 'Save Edit'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reverse Dialog */}
      <ConfirmDialog
        open={Boolean(reverseTarget)}
        onClose={() => setReverseTarget(null)}
        onConfirm={handleReverse}
        loading={reversing}
        title="Reverse Deduction?"
        description={`Restore ${reverseTarget?.points} points to ${reverseTarget?.userName} on ${reverseTarget?.date}.`}
        confirmLabel="Reverse & Restore"
      >
        <input
          type="text"
          value={reversalReason}
          onChange={(e) => setReversalReason(e.target.value)}
          placeholder="Mandatory audit reversal reason..."
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-sm text-[#202020] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
        />
      </ConfirmDialog>
    </div>
  );
};
