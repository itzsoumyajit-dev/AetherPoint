export type Role = 'ADMIN' | 'USER';

export interface AdminActor {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN';
  adminRole?: string;
}

export interface UserActor {
  id: string;
  name: string;
  email: string;
  role: 'USER';
}

export type AuthActor = AdminActor | UserActor;

export interface PublicUserStub {
  id: string;
  name: string;
}

export interface DeductionItem {
  id: string;
  points: number;
  reason: string;
  isReversed: boolean;
  reversalReason: string | null;
  reversedAt?: string | null;
  adminName: string;
  reversedByAdminName?: string | null;
  createdAt: string;
  date?: string;
}

export interface DailyRecordView {
  id: string | null;
  date: string;
  recorded: boolean;
  startingPoints: number;
  totalDeducted: number;
  remainingPoints: number;
  deductions: DeductionItem[];
}

export interface UserDashboardResponse {
  user: {
    id: string;
    name: string;
    email: string;
    isActive: boolean;
    createdAt: string;
  };
  selectedDate: string;
  month: string;
  daysInMonth: number;
  todayRecord: DailyRecordView;
  stats: {
    totalPointsEarned: number;
    totalPossiblePoints: number;
    totalDeductedAllTime: number;
    recordedDaysCount: number;
    averageScore: number;
    perfectDaysCount: number;
    zeroDaysCount: number;
    perfectStreak: number;
  };
  calendarRecords: Array<{
    id: string;
    date: string;
    startingPoints: number;
    totalDeducted: number;
    remainingPoints: number;
    deductions: DeductionItem[];
  }>;
  monthlyPerformance: Array<{
    month: string;
    daysRecorded: number;
    totalEarned: number;
    totalDeducted: number;
    perfectDays: number;
    averageScore: number;
  }>;
  deductions: Array<DeductionItem & { date: string }>;
}

export interface AdminOverviewResponse {
  date: string;
  kpis: {
    totalUsers: number;
    activeUsers: number;
    todayRecordsCount: number;
    todayAverageScore: number;
    todayTotalDeducted: number;
    perfectScoreUsersToday: number;
  };
  performanceChart: Array<{
    date: string;
    label: string;
    averageScore: number | null;
    totalDeducted: number;
    recordsCount: number;
  }>;
  recentDeductions: Array<{
    id: string;
    userId: string;
    userName: string;
    userEmail: string;
    date: string;
    points: number;
    reason: string;
    isReversed: boolean;
    adminName: string;
    createdAt: string;
  }>;
  attentionNeeded: Array<{
    userId: string;
    name: string;
    email: string;
    remainingPoints: number;
    totalDeducted: number;
  }>;
}

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  createdAt: string;
  selectedDateRecord: {
    id: string | null;
    recorded: boolean;
    startingPoints: number;
    totalDeducted: number;
    remainingPoints: number;
  };
  lifetimeStats: {
    recordsCount: number;
    totalEarned: number;
    totalDeducted: number;
    averageScore: number;
  };
}

export interface AttendanceRow {
  user: {
    id: string;
    name: string;
    email: string;
  };
  status: 'unrecorded' | 'perfect' | 'deducted' | 'zero';
  record: DailyRecordView;
}

export interface AuditLogItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actorType: string;
  previousState: Record<string, unknown> | null;
  newState: Record<string, unknown> | null;
  reason: string | null;
  createdAt: string;
  admin: { name: string; email: string } | null;
  targetUser: { name: string; email: string } | null;
}

export interface ReportResponse {
  period: 'daily' | 'weekly' | 'monthly';
  rangeLabel: string;
  summary: {
    totalRecords: number;
    totalUsersTracked: number;
    totalEarned: number;
    totalDeducted: number;
    averageScore: number;
    perfectRate: number;
  };
  dailySeries: Array<{
    date: string;
    label: string;
    records: number;
    averageScore: number;
    totalDeducted: number;
  }>;
  topReasons: Array<{
    reason: string;
    occurrences: number;
    totalPoints: number;
  }>;
  userRows: Array<{
    userId: string;
    name: string;
    email: string;
    daysRecorded: number;
    totalStarting: number;
    totalDeducted: number;
    totalEarned: number;
    perfectDays: number;
    zeroDays: number;
    averageScore: number | null;
    retentionRate: number | null;
  }>;
}
