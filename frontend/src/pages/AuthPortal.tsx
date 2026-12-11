import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Lock,
  Search,
  Shield,
  Sparkles,
  User as UserIcon,
  Users,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { PublicUserStub } from '../types';

export const AuthPortal: React.FC = () => {
  const { loginAdmin, verifyUser } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<'user' | 'admin'>('user');

  // Normal User Search & Identity Verification
  const [searchQuery, setSearchQuery] = useState('');
  const [userResults, setUserResults] = useState<PublicUserStub[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedUser, setSelectedUser] = useState<PublicUserStub | null>(null);
  const [pin, setPin] = useState('');
  const [verifyingUser, setVerifyingUser] = useState(false);

  // Admin Login
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [loggingInAdmin, setLoggingInAdmin] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await apiRequest<{ users: PublicUserStub[] }>(
          `/api/auth/users/search?q=${encodeURIComponent(searchQuery)}`
        );
        if (active) setUserResults(res.users);
      } catch {
        // Ignore transient search errors
      } finally {
        if (active) setSearching(false);
      }
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const handleUserVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setVerifyingUser(true);
    try {
      await verifyUser(selectedUser.id, pin);
      showToast(`Welcome back, ${selectedUser.name}`, {
        description: 'Identity verified. Loading your personal 20-point dashboard.',
        variant: 'success',
      });
    } catch (err) {
      showToast('Verification failed', {
        description: err instanceof Error ? err.message : 'Check your PIN and try again.',
        variant: 'error',
      });
    } finally {
      setVerifyingUser(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingInAdmin(true);
    try {
      await loginAdmin(adminEmail, adminPassword);
      showToast('Administrator authenticated', {
        description: 'Secure session established.',
        variant: 'success',
      });
    } catch (err) {
      showToast('Authentication failed', {
        description: err instanceof Error ? err.message : 'Invalid credentials.',
        variant: 'error',
      });
    } finally {
      setLoggingInAdmin(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#E9E7E3] flex flex-col justify-center px-4 py-10 sm:px-6 lg:px-8 relative overflow-hidden">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Hero Column */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-5 space-y-6"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FDFCF9] border border-[#DAD6D0] text-[#202020] text-xs font-semibold shadow-sm">
            <Sparkles className="w-3.5 h-3.5 text-[#9F202B]" />
            Daily 20-Point Swear Word Intelligence
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#202020] leading-tight">
              Precision <span className="text-[#9F202B]">Swear Word &amp; Point</span> Governance.
            </h1>
            <p className="text-sm text-[#77736F] leading-relaxed">
              Every member begins each day with <span className="text-[#202020] font-semibold">20/20 points</span>.
              Track daily deductions, inspect transparent audit logs, and review calendar analytics in real time.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            {[
              {
                title: 'Role-Isolated Access Control',
                desc: 'Admins govern points & records; members verify identity for private read-only visibility.',
              },
              {
                title: 'Immutable Audit Trail',
                desc: 'Every deduction, edit, and reversal records timestamp, actor, and reason.',
              },
              {
                title: 'Zero-Boundary Integrity',
                desc: 'Server-enforced invariants ensure scores always stay strictly within 0 to 20.',
              },
            ].map((item, i) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 + i * 0.08 }}
                className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FDFCF9] border border-[#DAD6D0] shadow-card"
              >
                <CheckCircle2 className="w-4 h-4 text-[#9F202B] mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-[#202020]">{item.title}</div>
                  <div className="text-[11px] text-[#77736F] mt-0.5">{item.desc}</div>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Right Interactive Auth Card */}
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, delay: 0.08 }}
          className="lg:col-span-7 glass-card rounded-3xl p-6 sm:p-8"
        >
          {/* Role Switcher */}
          <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-[#F3F1EC] border border-[#DAD6D0] mb-6">
            {[
              { id: 'user', label: 'Normal User', icon: Users },
              { id: 'admin', label: 'Admin Console', icon: Shield },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id as 'user' | 'admin')}
                  className={`relative py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                    active ? 'text-[#FDFCF9]' : 'text-[#77736F] hover:text-[#202020]'
                  }`}
                >
                  {active && (
                    <motion.div
                      layoutId="auth-tab-pill"
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      className="absolute inset-0 rounded-xl bg-[#191919] shadow-sm"
                    />
                  )}
                  <Icon className={`relative z-10 w-4 h-4 ${active ? 'text-[#C45B64]' : ''}`} />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            {mode === 'user' ? (
              <motion.div
                key="user-auth"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.2 }}
                className="space-y-5"
              >
                <div>
                  <h2 className="text-lg font-bold text-[#202020]">Find Your Profile &amp; Verify Identity</h2>
                  <p className="text-xs text-[#77736F] mt-1">
                    Search your name, then enter your personal PIN to view your scores.
                  </p>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-[#77736F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSelectedUser(null);
                      setPin('');
                    }}
                    placeholder="Search your name..."
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] focus:bg-[#FDFCF9] focus:border-[#9F202B] focus:ring-2 focus:ring-[#9F202B]/12 outline-none text-sm text-[#202020] placeholder:text-[#8E8983] transition-all"
                  />
                </div>

                {!selectedUser ? (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {searching ? (
                      <div className="text-xs text-[#77736F] py-6 text-center">Searching directory...</div>
                    ) : userResults.length === 0 ? (
                      <div className="text-xs text-[#77736F] py-6 text-center rounded-xl border border-dashed border-[#DAD6D0] bg-[#F3F1EC]/70">
                        {searchQuery.trim()
                          ? `No active members matched "${searchQuery}".`
                          : 'No registered members yet. Sign in as Admin to add users.'}
                      </div>
                    ) : (
                      userResults.map((u) => (
                        <motion.button
                          key={u.id}
                          type="button"
                          whileHover={{ x: 3 }}
                          onClick={() => {
                            setSelectedUser(u);
                            setPin('');
                          }}
                          className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F3F1EC] hover:bg-[#F8ECEE] border border-[#DAD6D0] hover:border-[#C45B64] text-left transition-all group"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="h-9 w-9 rounded-xl bg-[#FDFCF9] border border-[#DAD6D0] flex items-center justify-center text-xs font-bold text-[#202020] shrink-0">
                              {u.name
                                .split(' ')
                                .map((n) => n[0])
                                .slice(0, 2)
                                .join('')}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-[#202020] truncate">{u.name}</div>
                              <div className="text-[11px] text-[#77736F] truncate">Verified Member</div>
                            </div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-[#77736F] group-hover:text-[#9F202B] transition-colors shrink-0" />
                        </motion.button>
                      ))
                    )}
                  </div>
                ) : (
                  <motion.form
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    onSubmit={handleUserVerify}
                    className="space-y-4 p-4 rounded-2xl bg-[#F8ECEE]/75 border border-[#C45B64]/55"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-[#FDFCF9] border border-[#C45B64]/50 flex items-center justify-center text-[#9F202B]">
                          <UserIcon className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-[#202020]">{selectedUser.name}</div>
                          <div className="text-xs text-[#77736F]">Identity Verification</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedUser(null)}
                        className="text-xs font-semibold text-[#9F202B] hover:text-[#841922] underline"
                      >
                        Change
                      </button>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#202020] mb-1.5">
                        Personal Verification PIN
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-[#77736F] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="password"
                          required
                          autoFocus
                          value={pin}
                          onChange={(e) => setPin(e.target.value)}
                          placeholder="Enter your personal PIN"
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FDFCF9] border border-[#DAD6D0] focus:border-[#9F202B] outline-none text-sm text-[#202020] placeholder:text-[#8E8983]"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-3">
                      <button
                        type="submit"
                        disabled={verifyingUser}
                        className="accent-button px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-all disabled:opacity-60"
                      >
                        {verifyingUser ? 'Verifying...' : 'Verify & Open Dashboard'}
                      </button>
                    </div>
                  </motion.form>
                )}

                <div className="flex items-center gap-2 text-[11px] text-[#77736F] pt-1">
                  <Lock className="w-3.5 h-3.5 text-[#77736F]" />
                  Read-only personal portal. Normal users cannot modify or view other members’ records.
                </div>
              </motion.div>
            ) : (
              <motion.form
                key="admin-auth"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.2 }}
                onSubmit={handleAdminLogin}
                className="space-y-4"
              >
                <div>
                  <h2 className="text-lg font-bold text-[#202020]">Administrator Sign-In</h2>
                  <p className="text-xs text-[#77736F] mt-1">
                    Access user management, daily 20-point deductions, audit history, and CSV reports.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#202020] mb-1.5">Admin Email</label>
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="Enter administrator email"
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] focus:bg-[#FDFCF9] focus:border-[#9F202B] focus:ring-2 focus:ring-[#9F202B]/12 outline-none text-sm text-[#202020] placeholder:text-[#8E8983]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#202020] mb-1.5">Password</label>
                  <input
                    type="password"
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Enter administrator password"
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] focus:bg-[#FDFCF9] focus:border-[#9F202B] focus:ring-2 focus:ring-[#9F202B]/12 outline-none text-sm text-[#202020] placeholder:text-[#8E8983]"
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={loggingInAdmin}
                    className="accent-button px-6 py-2.5 rounded-xl text-sm font-semibold text-white transition-all disabled:opacity-60"
                  >
                    {loggingInAdmin ? 'Signing in...' : 'Sign In as Admin'}
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
};
