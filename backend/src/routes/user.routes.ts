import { Router } from 'express';
import {
  DAILY_STARTING_POINTS,
  formatDateOnly,
  getMonthBounds,
  getTodayDateString,
  parseDateOnly,
} from '../lib/date.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireUser } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/error.js';

export const userRouter = Router();

userRouter.use(requireAuth, requireUser);

userRouter.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const userId = req.auth!.sub;
    const dateParam = typeof req.query.date === 'string' ? req.query.date : getTodayDateString();
    const monthParam = typeof req.query.month === 'string' ? req.query.month : dateParam.slice(0, 7);

    let targetDateObj: Date;
    let targetIso: string;
    let monthBounds: ReturnType<typeof getMonthBounds>;
    try {
      const parsed = parseDateOnly(dateParam);
      targetDateObj = parsed.date;
      targetIso = parsed.iso;
      monthBounds = getMonthBounds(monthParam);
    } catch (e) {
      throw new HttpError(400, e instanceof Error ? e.message : 'Invalid date or month parameter.');
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        createdAt: true,
      },
    });

    if (!user || !user.isActive) {
      throw new HttpError(401, 'User account not active.');
    }

    const [selectedRecord, monthRecords, allRecords, allDeductions] = await Promise.all([
      prisma.dailyRecord.findUnique({
        where: { userId_date: { userId, date: targetDateObj } },
        include: {
          deductions: {
            include: {
              admin: { select: { name: true } },
              reversedByAdmin: { select: { name: true } },
            },
            orderBy: { createdAt: 'desc' },
          },
        },
      }),
      prisma.dailyRecord.findMany({
        where: {
          userId,
          date: { gte: monthBounds.start, lt: monthBounds.end },
        },
        include: {
          deductions: {
            include: {
              admin: { select: { name: true } },
              reversedByAdmin: { select: { name: true } },
            },
            orderBy: { createdAt: 'desc' },
          },
        },
        orderBy: { date: 'asc' },
      }),
      prisma.dailyRecord.findMany({
        where: { userId },
        orderBy: { date: 'desc' },
      }),
      prisma.pointDeduction.findMany({
        where: { userId },
        include: {
          dailyRecord: { select: { date: true } },
          admin: { select: { name: true } },
          reversedByAdmin: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    ]);

    const recordedDaysCount = allRecords.length;
    const totalPointsEarned = allRecords.reduce((sum, r) => sum + r.remainingPoints, 0);
    const totalPossiblePoints = recordedDaysCount * DAILY_STARTING_POINTS;
    const totalDeductedAllTime = allRecords.reduce((sum, r) => sum + r.totalDeducted, 0);
    const perfectDaysCount = allRecords.filter((r) => r.remainingPoints === DAILY_STARTING_POINTS).length;
    const zeroDaysCount = allRecords.filter((r) => r.remainingPoints === 0).length;
    const averageScore =
      recordedDaysCount > 0 ? Number((totalPointsEarned / recordedDaysCount).toFixed(2)) : DAILY_STARTING_POINTS;

    // Consecutive 20/20 streak from most recent recorded date
    let perfectStreak = 0;
    for (const r of allRecords) {
      if (r.remainingPoints === DAILY_STARTING_POINTS) {
        perfectStreak += 1;
      } else {
        break;
      }
    }

    // Aggregate last 6 months performance
    const monthlyMap = new Map<
      string,
      { month: string; daysRecorded: number; totalEarned: number; totalDeducted: number; perfectDays: number }
    >();
    for (const r of allRecords) {
      const m = formatDateOnly(r.date).slice(0, 7);
      const entry = monthlyMap.get(m) ?? {
        month: m,
        daysRecorded: 0,
        totalEarned: 0,
        totalDeducted: 0,
        perfectDays: 0,
      };
      entry.daysRecorded += 1;
      entry.totalEarned += r.remainingPoints;
      entry.totalDeducted += r.totalDeducted;
      if (r.remainingPoints === DAILY_STARTING_POINTS) entry.perfectDays += 1;
      monthlyMap.set(m, entry);
    }

    const monthlyPerformance = Array.from(monthlyMap.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-6)
      .map((m) => ({
        ...m,
        averageScore: m.daysRecorded > 0 ? Number((m.totalEarned / m.daysRecorded).toFixed(2)) : 0,
      }));

    res.json({
      user,
      selectedDate: targetIso,
      month: monthBounds.month,
      daysInMonth: monthBounds.daysInMonth,
      todayRecord: selectedRecord
        ? {
            id: selectedRecord.id,
            date: formatDateOnly(selectedRecord.date),
            recorded: true,
            startingPoints: selectedRecord.startingPoints,
            totalDeducted: selectedRecord.totalDeducted,
            remainingPoints: selectedRecord.remainingPoints,
            deductions: selectedRecord.deductions.map((d) => ({
              id: d.id,
              points: d.points,
              reason: d.reason,
              isReversed: d.isReversed,
              reversalReason: d.reversalReason,
              reversedAt: d.reversedAt,
              adminName: d.admin.name,
              reversedByAdminName: d.reversedByAdmin?.name ?? null,
              createdAt: d.createdAt,
            })),
          }
        : {
            id: null,
            date: targetIso,
            recorded: false,
            startingPoints: DAILY_STARTING_POINTS,
            totalDeducted: 0,
            remainingPoints: DAILY_STARTING_POINTS,
            deductions: [],
          },
      stats: {
        totalPointsEarned,
        totalPossiblePoints,
        totalDeductedAllTime,
        recordedDaysCount,
        averageScore,
        perfectDaysCount,
        zeroDaysCount,
        perfectStreak,
      },
      calendarRecords: monthRecords.map((r) => ({
        id: r.id,
        date: formatDateOnly(r.date),
        startingPoints: r.startingPoints,
        totalDeducted: r.totalDeducted,
        remainingPoints: r.remainingPoints,
        deductions: r.deductions.map((d) => ({
          id: d.id,
          points: d.points,
          reason: d.reason,
          isReversed: d.isReversed,
          reversalReason: d.reversalReason,
          adminName: d.admin.name,
          createdAt: d.createdAt,
        })),
      })),
      monthlyPerformance,
      deductions: allDeductions.map((d) => ({
        id: d.id,
        date: formatDateOnly(d.dailyRecord.date),
        points: d.points,
        reason: d.reason,
        isReversed: d.isReversed,
        reversalReason: d.reversalReason,
        reversedAt: d.reversedAt,
        adminName: d.admin.name,
        reversedByAdminName: d.reversedByAdmin?.name ?? null,
        createdAt: d.createdAt,
      })),
    });
  })
);
