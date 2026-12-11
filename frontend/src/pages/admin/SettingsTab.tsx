import { KeyRound, ShieldCheck, UserCog } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export const SettingsTab: React.FC = () => {
  const { actor, refreshSession } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(actor?.name ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (actor) setName(actor.name);
  }, [actor]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiRequest('/api/admin/settings/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name }),
      });
      await refreshSession();
      showToast('Profile updated', { variant: 'success' });
    } catch (err) {
      showToast('Update failed', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      await apiRequest('/api/admin/settings/password', {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      showToast('Administrator password updated', { variant: 'success' });
    } catch (err) {
      showToast('Password update failed', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-6 space-y-6">
        <form onSubmit={handleSaveProfile} className="glass-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#F8ECEE] border border-[#C45B64]/50 text-[#9F202B]">
              <UserCog className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#202020]">Administrator Profile</h3>
              <p className="text-xs text-[#77736F]">Update your display name shown in audit logs</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#202020] mb-1">Display Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-sm text-[#202020] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#202020] mb-1">Email</label>
            <input
              type="text"
              disabled
              value={actor?.email ?? ''}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-sm text-[#77736F]"
            />
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="accent-button px-5 py-2.5 rounded-xl text-xs font-semibold text-white disabled:opacity-60"
          >
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        <form onSubmit={handlePasswordChange} className="glass-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-[#202020]">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#202020]">Security &amp; Password</h3>
              <p className="text-xs text-[#77736F]">Rotate your administrator sign-in credentials</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#202020] mb-1">Current Password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-sm text-[#202020] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#202020] mb-1">New Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-sm text-[#202020] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
            />
          </div>

          <button
            type="submit"
            disabled={savingPassword}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-[#191919] hover:bg-[#2C2C2C] text-white transition-colors disabled:opacity-60"
          >
            {savingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>

      <div className="lg:col-span-6">
        <div className="glass-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-700/20 text-emerald-800">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#202020]">System Governance Invariants</h3>
              <p className="text-xs text-[#77736F]">Backend-enforced rules protecting score integrity</p>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            {[
              { label: 'Daily Starting Points', value: '20 points / user / day' },
              { label: 'Score Bounds', value: 'Strictly 0 ≤ score ≤ 20 (PostgreSQL + Transactional Guard)' },
              { label: 'Duplicate Daily Records', value: 'Blocked via unique constraint (userId, date)' },
              { label: 'Normal User Permissions', value: 'Read-only self-scoped after PIN verification' },
              { label: 'Audit Logging', value: 'Mandatory for deductions, edits, reversals, and user changes' },
            ].map((item) => (
              <div
                key={item.label}
                className="p-3.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] flex flex-col sm:flex-row sm:items-center justify-between gap-1"
              >
                <span className="font-semibold text-[#202020]">{item.label}</span>
                <span className="font-mono text-[#9F202B] font-semibold">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
