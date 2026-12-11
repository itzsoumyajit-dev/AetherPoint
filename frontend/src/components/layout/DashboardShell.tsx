import { AnimatePresence, motion } from 'framer-motion';
import { LogOut, Menu, ShieldCheck, Sparkles, UserCheck, X } from 'lucide-react';
import React, { useState } from 'react';
import type { AuthActor } from '../../types';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
}

interface DashboardShellProps {
  actor: AuthActor;
  navItems: NavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  onLogout: () => void;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export const DashboardShell: React.FC<DashboardShellProps> = ({
  actor,
  navItems,
  activeTab,
  onSelectTab,
  onLogout,
  headerActions,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeNav = navItems.find((item) => item.id === activeTab) ?? navItems[0];

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between p-4 bg-[#191919] text-neutral-100">
      <div>
        <div className="flex items-center justify-between px-2 py-2.5 mb-6">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-[#9F202B] flex items-center justify-center shadow-sm">
              <Sparkles className="w-4 h-4 text-[#FDFCF9]" />
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-tight text-[#FDFCF9]">AetherPoint</div>
              <div className="text-[10px] font-medium uppercase tracking-widest text-[#C45B64]">
                {actor.role === 'ADMIN' ? 'Admin Console' : 'Member Portal'}
              </div>
            </div>
          </div>
          {isMobile && (
            <button
              onClick={() => setMobileOpen(false)}
              className="p-1.5 rounded-xl bg-white/5 text-neutral-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  if (isMobile) setMobileOpen(false);
                }}
                className={`relative w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive ? 'text-[#FDFCF9]' : 'text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.05]'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId={isMobile ? 'mobile-nav-pill' : 'desktop-nav-pill'}
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-[#9F202B]/20 border border-[#9F202B]/45"
                  >
                    <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#9F202B]" />
                  </motion.div>
                )}
                <span className="relative z-10 flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-[#C45B64]' : 'text-neutral-400'}`} />
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span className="relative z-10 px-2 py-0.5 text-[10px] font-mono font-semibold rounded-full bg-[#9F202B]/25 text-[#C45B64] border border-[#9F202B]/45">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 pt-4 border-t border-white/10">
        <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-[#9F202B]/25 border border-[#9F202B]/50 flex items-center justify-center text-xs font-bold text-[#C45B64]">
              {actor.name
                .split(' ')
                .map((p) => p[0])
                .slice(0, 2)
                .join('')}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#FDFCF9] truncate">{actor.name}</p>
              <p className="text-[11px] text-neutral-400 truncate">{actor.email}</p>
            </div>
          </div>
          <div className="mt-2.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
            {actor.role === 'ADMIN' ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5 text-[#C45B64]" />
                <span>Full Administrative Access</span>
              </>
            ) : (
              <>
                <UserCheck className="w-3.5 h-3.5 text-[#C45B64]" />
                <span>Verified · Read-Only Access</span>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-neutral-300 hover:text-white hover:bg-[#9F202B]/25 border border-transparent hover:border-[#9F202B]/45 transition-all"
        >
          <LogOut className="w-4 h-4 text-[#C45B64]" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#E9E7E3]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#191919] border-r border-[#2B2B2B] z-30">
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              className="relative w-72 h-full bg-[#191919] border-r border-[#2B2B2B] z-10"
            >
              {renderSidebarContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 border-b border-[#DAD6D0] bg-[#FDFCF9]/95 backdrop-blur-sm shadow-[0_1px_4px_rgba(32,32,32,0.04)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-[#202020] hover:bg-[#E9E7E3]"
                aria-label="Open navigation"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-extrabold text-[#202020] tracking-tight truncate">
                  {activeNav?.label}
                </h1>
              </div>
            </div>

            {headerActions && <div className="flex items-center gap-2.5">{headerActions}</div>}
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};
