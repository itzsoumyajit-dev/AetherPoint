import {
  BarChart3,
  CalendarCheck2,
  History,
  LayoutDashboard,
  MinusCircle,
  Settings,
  Users,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, getLocalTodayIso } from '../api/client';
import { DashboardShell, type NavItem } from '../components/layout/DashboardShell';
import { DashboardSkeleton } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { AdminOverviewResponse } from '../types';
import { DailyAttendanceTab } from './admin/DailyAttendanceTab';
import { HistoryTab } from './admin/HistoryTab';
import { OverviewTab } from './admin/OverviewTab';
import { PointManagementTab } from './admin/PointManagementTab';
import { ReportsTab } from './admin/ReportsTab';
import { SettingsTab } from './admin/SettingsTab';
import { UsersTab } from './admin/UsersTab';

const ADMIN_NAV: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'users', label: 'All Users', icon: Users },
  { id: 'attendance', label: 'Daily Attendance', icon: CalendarCheck2 },
  { id: 'points', label: 'Point Management', icon: MinusCircle },
  { id: 'history', label: 'History', icon: History },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const AdminDashboard: React.FC = () => {
  const { actor, logout } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [selectedDate, setSelectedDate] = useState(getLocalTodayIso());
  const [preselectedUserId, setPreselectedUserId] = useState<string | null>(null);
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);

  const fetchOverview = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const res = await apiRequest<AdminOverviewResponse>(
        `/api/admin/overview?date=${encodeURIComponent(selectedDate)}`
      );
      setOverview(res);
    } catch (err) {
      showToast('Failed to load overview', {
        description: err instanceof Error ? err.message : undefined,
        variant: 'error',
      });
    } finally {
      setLoadingOverview(false);
    }
  }, [selectedDate, showToast]);

  useEffect(() => {
    if (activeTab === 'overview') {
      fetchOverview();
    }
  }, [activeTab, fetchOverview]);

  const handleJumpToDeduct = (userId: string, date?: string) => {
    if (date) setSelectedDate(date);
    setPreselectedUserId(userId);
    setActiveTab('points');
  };

  if (!actor || actor.role !== 'ADMIN') return null;

  return (
    <DashboardShell
      actor={actor}
      navItems={ADMIN_NAV}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onLogout={logout}
      headerActions={
        <div className="flex items-center gap-2.5">
          <span className="hidden sm:inline text-xs font-medium text-[#77736F]">Active Date:</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-[#F3F1EC] border border-[#DAD6D0] text-xs font-mono text-[#202020] outline-none focus:bg-[#FDFCF9] focus:border-[#9F202B]"
          />
        </div>
      }
    >
      {activeTab === 'overview' &&
        (loadingOverview || !overview ? (
          <DashboardSkeleton />
        ) : (
          <OverviewTab
            data={overview}
            onJumpToDeduct={(userId) => handleJumpToDeduct(userId)}
            onNavigateTab={setActiveTab}
          />
        ))}

      {activeTab === 'users' && (
        <UsersTab
          selectedDate={selectedDate}
          onJumpToDeduct={handleJumpToDeduct}
          onDataChanged={fetchOverview}
        />
      )}

      {activeTab === 'attendance' && (
        <DailyAttendanceTab
          selectedDate={selectedDate}
          onChangeDate={setSelectedDate}
          onJumpToDeduct={handleJumpToDeduct}
          onDataChanged={fetchOverview}
        />
      )}

      {activeTab === 'points' && (
        <PointManagementTab
          selectedDate={selectedDate}
          onChangeDate={setSelectedDate}
          preselectedUserId={preselectedUserId}
          onDataChanged={fetchOverview}
        />
      )}

      {activeTab === 'history' && <HistoryTab onDataChanged={fetchOverview} />}

      {activeTab === 'reports' && <ReportsTab />}

      {activeTab === 'settings' && <SettingsTab />}
    </DashboardShell>
  );
};
