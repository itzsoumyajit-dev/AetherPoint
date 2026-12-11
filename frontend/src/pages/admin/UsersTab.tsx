import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Power,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { AttendanceCalendar, type CalendarDayRecord } from '../../components/ui/AttendanceCalendar';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { ScoreBadge } from '../../components/ui/ScoreBadge';
import { Skeleton } from '../../components/ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import type { AdminUserItem } from '../../types';

interface UsersTabProps {
  selectedDate: string;
  onJumpToDeduct: (userId: string, date?: string) => void;
  onDataChanged: () => void;
}

interface UsersResponse {
  date: string;
  pagination: { page: number; limit: number; total: number; totalPages: number };
  users: AdminUserItem[];
}

export const UsersTab: React.FC<UsersTabProps> = ({ selectedDate, onJumpToDeduct, onDataChanged }) => {
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<UsersResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Add / Edit Modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUserItem | null>(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    pin: '',
  });
  const [savingUser, setSavingUser] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<AdminUserItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Calendar Inspector Modal
  const [calendarUser, setCalendarUser] = useState<AdminUserItem | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(() => selectedDate.slice(0, 7));
  const [calendarRecords, setCalendarRecords] = useState<CalendarDayRecord[]>([]);
  const [calendarDay, setCalendarDay] = useState<string>(selectedDate);
  const [loadingCalendar, setLoadingCalendar] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        search,
        status: statusFilter,
        date: selectedDate,
        page: String(page),
        limit: '10',
      });
      const res = await apiRequest<UsersResponse>(`/api/admin/users?${params.toString()}`);
      setData(res);
    } catch (err) {
      showToast('Failed to load users', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, selectedDate, page, showToast]);

  useEffect(() => {
    const t = setTimeout(fetchUsers, 150);
    return () => clearTimeout(t);
  }, [fetchUsers]);

  const openCreateModal = () => {
    setEditingUser(null);
    setForm({
      name: '',
      email: '',
      pin: '',
    });
    setUserModalOpen(true);
  };

  const openEditModal = (u: AdminUserItem) => {
    setEditingUser(u);
    setForm({
      name: u.name,
      email: u.email,
      pin: '',
    });
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUser(true);
    try {
      if (editingUser) {
        const payload: Record<string, string> = {
          name: form.name,
          email: form.email,
        };
        if (form.pin.trim()) payload.pin = form.pin.trim();
        await apiRequest(`/api/admin/users/${editingUser.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showToast('User updated', { description: `${form.name} details saved.`, variant: 'success' });
      } else {
        await apiRequest('/api/admin/users', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        showToast('User created', { description: `${form.name} added to AetherPoint.`, variant: 'success' });
      }
      setUserModalOpen(false);
      fetchUsers();
      onDataChanged();
    } catch (err) {
      showToast('Failed to save user', {
        description: err instanceof Error ? err.message : 'Check input fields.',
        variant: 'error',
      });
    } finally {
      setSavingUser(false);
    }
  };

  const handleToggleActive = async (u: AdminUserItem) => {
    try {
      await apiRequest(`/api/admin/users/${u.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      showToast(u.isActive ? 'User deactivated' : 'User reactivated', {
        description: `${u.name} is now ${u.isActive ? 'inactive' : 'active'}.`,
        variant: 'success',
      });
      fetchUsers();
      onDataChanged();
    } catch (err) {
      showToast('Status update failed', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/admin/users/${deleteTarget.id}`, { method: 'DELETE' });
      showToast('User permanently removed', {
        description: `${deleteTarget.name} was deleted.`,
        variant: 'success',
      });
      setDeleteTarget(null);
      fetchUsers();
      onDataChanged();
    } catch (err) {
      showToast('Failed to delete user', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setDeleting(false);
    }
  };

  const loadUserCalendar = useCallback(
    async (userId: string, monthStr: string) => {
      setLoadingCalendar(true);
      try {
        const res = await apiRequest<{ records: CalendarDayRecord[] }>(
          `/api/admin/users/${userId}/calendar?month=${encodeURIComponent(monthStr)}`
        );
        setCalendarRecords(res.records);
      } catch (err) {
        showToast('Failed to load calendar', {
          description: err instanceof Error ? err.message : undefined,
          variant: 'error',
        });
      } finally {
        setLoadingCalendar(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (calendarUser) {
      loadUserCalendar(calendarUser.id, calendarMonth);
    }
  }, [calendarUser, calendarMonth, loadUserCalendar]);

  const selectedCalDayRec = calendarRecords.find((r) => r.date === calendarDay) ?? null;

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="glass-card rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-[#77736F] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name or email..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-sm text-[#202020] placeholder:text-[#8E8983] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | 'active' | 'inactive');
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-xs text-[#202020] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Deactivated Only</option>
          </select>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="accent-button px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-2 transition-all self-start lg:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          Add New User
        </button>
      </div>

      {/* Table */}
      <div className="glass-card rounded-2xl overflow-hidden">
        {loading && !data ? (
          <div className="p-6 space-y-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : !data || data.users.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No users found"
              description="Try clearing your filters or add a new team member."
              action={
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="accent-button px-4 py-2 rounded-xl text-xs font-semibold text-white"
                >
                  Add User
                </button>
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#DAD6D0] text-[11px] uppercase tracking-wider text-[#77736F] bg-[#F3F1EC]/85">
                    <th className="py-3.5 px-4">Member</th>
                    <th className="py-3.5 px-4">Score ({data.date})</th>
                    <th className="py-3.5 px-4">Lifetime Avg</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DAD6D0] text-sm">
                  {data.users.map((u) => (
                    <tr key={u.id} className="hover:bg-[#F3F1EC]/65 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] flex items-center justify-center text-xs font-bold text-[#202020] shrink-0">
                            {u.name
                              .split(' ')
                              .map((p) => p[0])
                              .slice(0, 2)
                              .join('')}
                          </div>
                          <div>
                            <div className="font-semibold text-[#202020]">{u.name}</div>
                            <div className="text-[11px] text-[#77736F]">{u.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <ScoreBadge
                          remainingPoints={u.selectedDateRecord.remainingPoints}
                          recorded={u.selectedDateRecord.recorded}
                          size="sm"
                        />
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#202020]">
                        {u.lifetimeStats.averageScore} / 20{' '}
                        <span className="text-[#77736F] font-normal">({u.lifetimeStats.recordsCount}d)</span>
                      </td>
                      <td className="py-3.5 px-4">
                        {u.isActive ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-900 border border-emerald-700/20">
                            Active
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F3F1EC] text-[#77736F] border border-[#DAD6D0]">
                            Deactivated
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setCalendarUser(u);
                              setCalendarMonth(selectedDate.slice(0, 7));
                              setCalendarDay(selectedDate);
                            }}
                            title="View Calendar History"
                            className="p-2 rounded-lg bg-[#F3F1EC] hover:bg-[#FDFCF9] text-[#77736F] hover:text-[#202020] border border-[#DAD6D0] transition-colors"
                          >
                            <Calendar className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            title="Edit User"
                            className="p-2 rounded-lg bg-[#F3F1EC] hover:bg-[#FDFCF9] text-[#77736F] hover:text-[#202020] border border-[#DAD6D0] transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(u)}
                            title={u.isActive ? 'Deactivate User' : 'Reactivate User'}
                            className="p-2 rounded-lg bg-[#F3F1EC] hover:bg-[#FDFCF9] text-[#77736F] hover:text-[#202020] border border-[#DAD6D0] transition-colors"
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(u)}
                            title="Delete User"
                            className="p-2 rounded-lg bg-[#F3F1EC] hover:bg-[#F8ECEE] text-[#77736F] hover:text-[#9F202B] border border-[#DAD6D0] hover:border-[#C45B64]/60 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between px-4 py-3 border-t border-[#DAD6D0] text-xs text-[#77736F]">
              <span>
                Page <strong className="text-[#202020]">{data.pagination.page}</strong> of{' '}
                <strong className="text-[#202020]">{data.pagination.totalPages}</strong> · {data.pagination.total} users
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg bg-[#F3F1EC] border border-[#DAD6D0] text-[#202020] disabled:opacity-40 hover:bg-[#E9E7E3]"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={page >= data.pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="p-1.5 rounded-lg bg-[#F3F1EC] border border-[#DAD6D0] text-[#202020] disabled:opacity-40 hover:bg-[#E9E7E3]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Add/Edit User Modal */}
      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title={editingUser ? `Edit ${editingUser.name}` : 'Register New User'}
        subtitle={
          editingUser
            ? 'Update member details or assign a new identity verification PIN.'
            : 'Every new member automatically receives 20 points per day.'
        }
      >
        <form onSubmit={handleSaveUser} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#202020] mb-1">Full Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Full name"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-sm text-[#202020] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#202020] mb-1">Email Address</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="name@company.io"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-sm text-[#202020] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#202020] mb-1">
              {editingUser ? 'Reset Verification PIN (leave blank to keep current)' : 'Identity Verification PIN'}
            </label>
            <input
              type="password"
              required={!editingUser}
              minLength={4}
              value={form.pin}
              onChange={(e) => setForm({ ...form, pin: e.target.value })}
              placeholder={editingUser ? '••••' : 'Min 4 characters'}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-sm text-[#202020] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setUserModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm text-[#202020] bg-[#F3F1EC] hover:bg-[#E9E7E3] border border-[#DAD6D0]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingUser}
              className="accent-button px-5 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingUser ? 'Saving...' : editingUser ? 'Save Changes' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteUser}
        tone="danger"
        loading={deleting}
        title="Permanently Delete User?"
        description={`This will permanently remove ${deleteTarget?.name} (${deleteTarget?.email}) and their daily records. Consider deactivating instead if you want to preserve historical score records.`}
        confirmLabel="Delete Permanently"
      />

      {/* User Calendar Inspector Modal */}
      <Modal
        open={Boolean(calendarUser)}
        onClose={() => setCalendarUser(null)}
        title={calendarUser ? `${calendarUser.name} · Swear Word Calendar` : ''}
        subtitle={calendarUser ? calendarUser.email : ''}
        maxWidthClass="max-w-4xl"
      >
        {loadingCalendar ? (
          <Skeleton className="h-72 w-full" />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7">
              <AttendanceCalendar
                month={calendarMonth}
                records={calendarRecords}
                selectedDate={calendarDay}
                onSelectDate={(d) => setCalendarDay(d)}
                onChangeMonth={(m) => setCalendarMonth(m)}
              />
            </div>
            <div className="lg:col-span-5 rounded-2xl bg-[#F3F1EC] border border-[#DAD6D0] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-[#202020]">{calendarDay}</span>
                <ScoreBadge
                  remainingPoints={selectedCalDayRec ? selectedCalDayRec.remainingPoints : 20}
                  recorded={Boolean(selectedCalDayRec)}
                  size="sm"
                />
              </div>
              {selectedCalDayRec ? (
                <div className="space-y-2 text-xs">
                  <div className="text-[#77736F]">
                    Remaining: <strong className="text-[#202020] font-mono">{selectedCalDayRec.remainingPoints}/20</strong> ·
                    Deducted: <strong className="text-[#9F202B] font-mono">-{selectedCalDayRec.totalDeducted}</strong>
                  </div>
                  {selectedCalDayRec.deductions.map((d) => (
                    <div key={d.id} className="p-2.5 rounded-xl bg-[#FDFCF9] border border-[#DAD6D0]">
                      <div className="flex justify-between font-semibold">
                        <span className={d.isReversed ? 'line-through text-[#77736F]' : 'text-[#202020]'}>
                          {d.reason}
                        </span>
                        <span className="font-mono text-[#9F202B]">-{d.points}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#77736F]">No record logged on this date yet.</p>
              )}

              {calendarUser?.isActive && (
                <button
                  type="button"
                  onClick={() => {
                    const id = calendarUser.id;
                    setCalendarUser(null);
                    onJumpToDeduct(id, calendarDay);
                  }}
                  className="w-full accent-button py-2 rounded-xl text-xs font-semibold text-white mt-2"
                >
                  Manage Points for {calendarDay}
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
