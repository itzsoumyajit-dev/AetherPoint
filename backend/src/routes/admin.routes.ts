import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import {
  DAILY_STARTING_POINTS,
  formatDateOnly,
  getMonthBounds,
  getTodayDateString,
  getTrailingDaysBounds,
  parseDateOnly,
} from '../lib/date.js';
import { prisma } from '../lib/prisma.js';
import { hashSecret, verifySecret } from '../lib/security.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/error.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  pin: z.string().trim().min(4, 'PIN must be at least 4 characters').max(32),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().optional(),
  pin: z.string().trim().min(4).max(32).optional(),
});

const statusSchema = z.object({
  isActive: z.boolean(),
});

const initializeAttendanceSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  userIds: z.array(z.string().uuid()).optional(),
});

const createDeductionSchema = z.object({
  userId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  points: z.number().int().min(1).max(DAILY_STARTING_POINTS),
  reason: z.string().trim().min(2, 'Deduction reason is required').max(300),
});

const editDeductionSchema = z.object({
  points: z.number().int().min(1).max(DAILY_STARTING_POINTS),
  reason: z.string().trim().min(2).max(300),
  auditReason: z.string().trim().min(2, 'Audit reason for edit is required').max(300),
});

const reverseDeductionSchema = z.object({
  reversalReason: z.string().trim().min(2, 'Reversal reason is required').max(300),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(4),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(64),
});

function parseDateParam(raw: unknown): { date: Date; iso: string } {
  const str = typeof raw === 'string' && raw.trim() ? raw.trim() : getTodayDateString();
  try {
    return parseDateOnly(str);
  } catch {
    throw new HttpError(400, `Invalid date format "${str}". Expected YYYY-MM-DD.`);
  }
}

function csvEscape(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// ---------------------------------------------------------------------------
// 1. Overview Dashboard
// ---------------------------------------------------------------------------
adminRouter.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const { date: targetDate, iso: targetIso } = parseDateParam(req.query.date);
    const { start: trendStart, endInclusive: trendEnd } = getTrailingDaysBounds(targetIso, 14);

    const [totalUsers, activeUsers, todayRecords, trendRecords, recentDeductions] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.dailyRecord.findMany({
        where: { date: targetDate },
        include: {
          user: {
            select: { id: true, name: true, email: true, isActive: true },
          },
        },
        orderBy: { remainingPoints: 'asc' },
      }),
      prisma.dailyRecord.findMany({
        where: { date: { gte: trendStart, lte: trendEnd } },
        orderBy: { date: 'asc' },
      }),
      prisma.pointDeduction.findMany({
        include: {
          user: { select: { id: true, name: true, email: true } },
          admin: { select: { name: true } },
          dailyRecord: { select: { date: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
    ]);

    const todayRecordsCount = todayRecords.length;
    const todayTotalDeducted = todayRecords.reduce((sum, r) => sum + r.totalDeducted, 0);
    const todayTotalRemaining = todayRecords.reduce((sum, r) => sum + r.remainingPoints, 0);
    const todayAverageScore =
      todayRecordsCount > 0 ? Number((todayTotalRemaining / todayRecordsCount).toFixed(2)) : 0;
    const perfectScoreUsersToday = todayRecords.filter((r) => r.remainingPoints === DAILY_STARTING_POINTS).length;

    // 14-day chart series (including days with 0 records so chart timeline stays continuous)
    const trendByDay = new Map<string, { sumRemaining: number; sumDeducted: number; count: number }>();
    for (const r of trendRecords) {
      const d = formatDateOnly(r.date);
      const cur = trendByDay.get(d) ?? { sumRemaining: 0, sumDeducted: 0, count: 0 };
      cur.sumRemaining += r.remainingPoints;
      cur.sumDeducted += r.totalDeducted;
      cur.count += 1;
      trendByDay.set(d, cur);
    }

    const performanceChart = [];
    for (let i = 0; i < 14; i++) {
      const d = new Date(trendStart);
      d.setUTCDate(d.getUTCDate() + i);
      const iso = formatDateOnly(d);
      const bucket = trendByDay.get(iso);
      performanceChart.push({
        date: iso,
        label: iso.slice(5),
        averageScore: bucket && bucket.count > 0 ? Number((bucket.sumRemaining / bucket.count).toFixed(2)) : null,
        totalDeducted: bucket ? bucket.sumDeducted : 0,
        recordsCount: bucket ? bucket.count : 0,
      });
    }

    res.json({
      date: targetIso,
      kpis: {
        totalUsers,
        activeUsers,
        todayRecordsCount,
        todayAverageScore,
        todayTotalDeducted,
        perfectScoreUsersToday,
      },
      performanceChart,
      recentDeductions: recentDeductions.map((d) => ({
        id: d.id,
        userId: d.userId,
        userName: d.user.name,
        userEmail: d.user.email,
        date: formatDateOnly(d.dailyRecord.date),
        points: d.points,
        reason: d.reason,
        isReversed: d.isReversed,
        adminName: d.admin.name,
        createdAt: d.createdAt,
      })),
      attentionNeeded: todayRecords
        .filter((r) => r.totalDeducted > 0)
        .slice(0, 6)
        .map((r) => ({
          userId: r.userId,
          name: r.user.name,
          email: r.user.email,
          remainingPoints: r.remainingPoints,
          totalDeducted: r.totalDeducted,
        })),
    });
  })
);

// ---------------------------------------------------------------------------
// 2. Users Management
// ---------------------------------------------------------------------------
adminRouter.get(
  '/users',
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const { date: targetDate, iso: targetIso } = parseDateParam(req.query.date);
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 12));

    const where: Prisma.UserWhereInput = {
      ...(status === 'active' ? { isActive: true } : status === 'inactive' ? { isActive: false } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        include: {
          dailyRecords: {
            where: { date: targetDate },
            take: 1,
          },
          _count: {
            select: { dailyRecords: true, deductions: true },
          },
        },
        orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    const userIds = users.map((u) => u.id);
    const aggregates = userIds.length
      ? await prisma.dailyRecord.groupBy({
          by: ['userId'],
          where: { userId: { in: userIds } },
          _sum: { remainingPoints: true, totalDeducted: true },
          _avg: { remainingPoints: true },
          _count: { id: true },
        })
      : [];

    const aggMap = new Map(aggregates.map((a) => [a.userId, a]));

    res.json({
      date: targetIso,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      users: users.map((u) => {
        const rec = u.dailyRecords[0] ?? null;
        const agg = aggMap.get(u.id);
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          isActive: u.isActive,
          createdAt: u.createdAt,
          selectedDateRecord: rec
            ? {
                id: rec.id,
                recorded: true,
                startingPoints: rec.startingPoints,
                totalDeducted: rec.totalDeducted,
                remainingPoints: rec.remainingPoints,
              }
            : {
                id: null,
                recorded: false,
                startingPoints: DAILY_STARTING_POINTS,
                totalDeducted: 0,
                remainingPoints: DAILY_STARTING_POINTS,
              },
          lifetimeStats: {
            recordsCount: agg?._count.id ?? 0,
            totalEarned: agg?._sum.remainingPoints ?? 0,
            totalDeducted: agg?._sum.totalDeducted ?? 0,
            averageScore: agg?._avg.remainingPoints ? Number(agg._avg.remainingPoints.toFixed(2)) : DAILY_STARTING_POINTS,
          },
        };
      }),
    });
  })
);

adminRouter.post(
  '/users',
  asyncHandler(async (req, res) => {
    const data = createUserSchema.parse(req.body);
    const pinHash = await hashSecret(data.pin);
    const adminId = req.auth!.sub;

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: data.name,
          email: data.email.toLowerCase(),
          pinHash,
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          email: true,
          isActive: true,
          createdAt: true,
        },
      });

      await tx.auditLog.create({
        data: {
          action: 'USER_CREATED',
          entityType: 'User',
          entityId: user.id,
          actorType: 'ADMIN',
          adminId,
          targetUserId: user.id,
          newState: user,
          reason: 'New user registered by administrator',
          ipAddress: req.ip ?? null,
        },
      });

      return user;
    });

    res.status(201).json({ user: created });
  })
);

adminRouter.patch(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const userId = z.string().uuid().parse(req.params.id);
    const data = updateUserSchema.parse(req.body);
    const adminId = req.auth!.sub;

    const existing = await prisma.user.findUnique({ where: { id: userId } });
    if (!existing) throw new HttpError(404, 'User not found.');

    const pinHash = data.pin ? await hashSecret(data.pin) : undefined;

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: {
          ...(data.name ? { name: data.name } : {}),
          ...(data.email ? { email: data.email.toLowerCase() } : {}),
          ...(pinHash ? { pinHash } : {}),
        },
        select: {
          id: true,
          name: true,
          email: true,
          isActive: true,
          updatedAt: true,
        },
      });

      await tx.auditLog.create({
        data: {
          action: 'USER_UPDATED',
          entityType: 'User',
          entityId: user.id,
          actorType: 'ADMIN',
          adminId,
          targetUserId: user.id,
          previousState: {
            name: existing.name,
            email: existing.email,
          },
          newState: {
            name: user.name,
            email: user.email,
            pinUpdated: Boolean(pinHash),
          },
          reason: 'User details updated by administrator',
          ipAddress: req.ip ?? null,
        },
      });

      return user;
    });

    res.json({ user: updated });
  })
);

adminRouter.patch(
  '/users/:id/status',
  asyncHandler(async (req, res) => {
    const userId = z.string().uuid().parse(req.params.id);
    const { isActive } = statusSchema.parse(req.body);
    const adminId = req.auth!.sub;

    const existing = await prisma.user.findUnique({ where: { id: userId } });
    if (!existing) throw new HttpError(404, 'User not found.');

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: { isActive },
        select: {
          id: true,
          name: true,
          email: true,
          isActive: true,
        },
      });

      await tx.auditLog.create({
        data: {
          action: isActive ? 'USER_REACTIVATED' : 'USER_DEACTIVATED',
          entityType: 'User',
          entityId: user.id,
          actorType: 'ADMIN',
          adminId,
          targetUserId: user.id,
          previousState: { isActive: existing.isActive },
          newState: { isActive: user.isActive },
          reason: isActive ? 'User account reactivated' : 'User account deactivated',
          ipAddress: req.ip ?? null,
        },
      });

      return user;
    });

    res.json({ user: updated });
  })
);

adminRouter.delete(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const userId = z.string().uuid().parse(req.params.id);
    const adminId = req.auth!.sub;

    const existing = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true },
    });
    if (!existing) throw new HttpError(404, 'User not found.');

    await prisma.$transaction(async (tx) => {
      await tx.auditLog.create({
        data: {
          action: 'USER_DELETED',
          entityType: 'User',
          entityId: existing.id,
          actorType: 'ADMIN',
          adminId,
          previousState: existing,
          reason: `User ${existing.name} (${existing.email}) permanently removed`,
          ipAddress: req.ip ?? null,
        },
      });

      await tx.user.delete({ where: { id: userId } });
    });

    res.json({ deleted: true, id: userId });
  })
);

adminRouter.get(
  '/users/:id/calendar',
  asyncHandler(async (req, res) => {
    const userId = z.string().uuid().parse(req.params.id);
    const monthParam = typeof req.query.month === 'string' ? req.query.month : getTodayDateString().slice(0, 7);

    let bounds: ReturnType<typeof getMonthBounds>;
    try {
      bounds = getMonthBounds(monthParam);
    } catch (e) {
      throw new HttpError(400, e instanceof Error ? e.message : 'Invalid month.');
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
      },
    });
    if (!user) throw new HttpError(404, 'User not found.');

    const records = await prisma.dailyRecord.findMany({
      where: {
        userId,
        date: { gte: bounds.start, lt: bounds.end },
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
    });

    res.json({
      user,
      month: bounds.month,
      daysInMonth: bounds.daysInMonth,
      records: records.map((r) => ({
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
          reversedAt: d.reversedAt,
          adminName: d.admin.name,
          reversedByAdminName: d.reversedByAdmin?.name ?? null,
          createdAt: d.createdAt,
        })),
      })),
    });
  })
);

// ---------------------------------------------------------------------------
// 3. Daily Attendance & Initialization
// ---------------------------------------------------------------------------
adminRouter.get(
  '/attendance',
  asyncHandler(async (req, res) => {
    const { date: targetDate, iso: targetIso } = parseDateParam(req.query.date);
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const filter = typeof req.query.filter === 'string' ? req.query.filter : 'all';

    const users = await prisma.user.findMany({
      where: {
        isActive: true,
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        dailyRecords: {
          where: { date: targetDate },
          include: {
            deductions: {
              include: {
                admin: { select: { name: true } },
                reversedByAdmin: { select: { name: true } },
              },
              orderBy: { createdAt: 'desc' },
            },
          },
          take: 1,
        },
      },
      orderBy: { name: 'asc' },
    });

    const mapped = users.map((u) => {
      const rec = u.dailyRecords[0] ?? null;
      const status = !rec
        ? 'unrecorded'
        : rec.remainingPoints === 0
        ? 'zero'
        : rec.remainingPoints === DAILY_STARTING_POINTS
        ? 'perfect'
        : 'deducted';

      return {
        user: {
          id: u.id,
          name: u.name,
          email: u.email,
        },
        status,
        record: rec
          ? {
              id: rec.id,
              date: formatDateOnly(rec.date),
              recorded: true,
              startingPoints: rec.startingPoints,
              totalDeducted: rec.totalDeducted,
              remainingPoints: rec.remainingPoints,
              deductions: rec.deductions.map((d) => ({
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
      };
    });

    const summary = {
      totalActiveUsers: mapped.length,
      recorded: mapped.filter((m) => m.record.recorded).length,
      unrecorded: mapped.filter((m) => !m.record.recorded).length,
      perfect: mapped.filter((m) => m.status === 'perfect').length,
      deducted: mapped.filter((m) => m.status === 'deducted').length,
      zero: mapped.filter((m) => m.status === 'zero').length,
    };

    const filtered = mapped.filter((m) => {
      if (filter === 'all') return true;
      if (filter === 'recorded') return m.record.recorded;
      return m.status === filter;
    });

    res.json({
      date: targetIso,
      summary,
      rows: filtered,
    });
  })
);

adminRouter.post(
  '/attendance/initialize',
  asyncHandler(async (req, res) => {
    const body = initializeAttendanceSchema.parse(req.body ?? {});
    const { date: targetDate, iso: targetIso } = parseDateParam(body.date);
    const adminId = req.auth!.sub;

    const targetUsers = await prisma.user.findMany({
      where: {
        isActive: true,
        ...(body.userIds && body.userIds.length > 0 ? { id: { in: body.userIds } } : {}),
      },
      select: { id: true },
    });

    if (targetUsers.length === 0) {
      throw new HttpError(400, 'No active users selected to initialize.');
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.dailyRecord.findMany({
        where: {
          date: targetDate,
          userId: { in: targetUsers.map((u) => u.id) },
        },
        select: { userId: true },
      });
      const existingSet = new Set(existing.map((e) => e.userId));
      const toCreate = targetUsers.filter((u) => !existingSet.has(u.id));

      if (toCreate.length > 0) {
        await tx.dailyRecord.createMany({
          data: toCreate.map((u) => ({
            userId: u.id,
            date: targetDate,
            startingPoints: DAILY_STARTING_POINTS,
            totalDeducted: 0,
            remainingPoints: DAILY_STARTING_POINTS,
          })),
          skipDuplicates: true,
        });

        await tx.auditLog.create({
          data: {
            action: 'RECORD_INITIALIZED',
            entityType: 'DailyRecord',
            entityId: targetIso,
            actorType: 'ADMIN',
            adminId,
            newState: { date: targetIso, createdCount: toCreate.length },
            reason: `Initialized ${toCreate.length} daily 20-point records for ${targetIso}`,
            ipAddress: req.ip ?? null,
          },
        });
      }

      return { createdCount: toCreate.length, alreadyExisted: existingSet.size };
    });

    res.json({
      date: targetIso,
      ...result,
    });
  })
);

// ---------------------------------------------------------------------------
// 4. Point Deductions, Edits, Reversals & Audit Log
// ---------------------------------------------------------------------------
adminRouter.post(
  '/deductions',
  asyncHandler(async (req, res) => {
    const body = createDeductionSchema.parse(req.body);
    const { date: targetDate, iso: targetIso } = parseDateParam(body.date);
    const adminId = req.auth!.sub;

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: body.userId } });
      if (!user) throw new HttpError(404, 'User not found.');
      if (!user.isActive) throw new HttpError(400, 'Cannot deduct points from a deactivated user.');

      let record = await tx.dailyRecord.findUnique({
        where: { userId_date: { userId: user.id, date: targetDate } },
      });

      if (!record) {
        record = await tx.dailyRecord.create({
          data: {
            userId: user.id,
            date: targetDate,
            startingPoints: DAILY_STARTING_POINTS,
            totalDeducted: 0,
            remainingPoints: DAILY_STARTING_POINTS,
          },
        });
      }

      if (body.points > record.remainingPoints) {
        throw new HttpError(
          400,
          `Cannot deduct ${body.points} points. ${user.name} only has ${record.remainingPoints}/${DAILY_STARTING_POINTS} remaining on ${targetIso}.`
        );
      }

      const newTotalDeducted = record.totalDeducted + body.points;
      const newRemainingPoints = record.startingPoints - newTotalDeducted;

      if (newTotalDeducted < 0 || newTotalDeducted > DAILY_STARTING_POINTS || newRemainingPoints < 0 || newRemainingPoints > DAILY_STARTING_POINTS) {
        throw new HttpError(400, 'Score boundaries violated: score must remain between 0 and 20.');
      }

      const deduction = await tx.pointDeduction.create({
        data: {
          dailyRecordId: record.id,
          userId: user.id,
          adminId,
          points: body.points,
          reason: body.reason,
        },
        include: {
          admin: { select: { name: true } },
        },
      });

      const updatedRecord = await tx.dailyRecord.update({
        where: { id: record.id },
        data: {
          totalDeducted: newTotalDeducted,
          remainingPoints: newRemainingPoints,
        },
      });

      await tx.auditLog.create({
        data: {
          action: 'DEDUCTION_CREATED',
          entityType: 'PointDeduction',
          entityId: deduction.id,
          actorType: 'ADMIN',
          adminId,
          targetUserId: user.id,
          previousState: {
            date: targetIso,
            totalDeducted: record.totalDeducted,
            remainingPoints: record.remainingPoints,
          },
          newState: {
            date: targetIso,
            deductedPoints: body.points,
            totalDeducted: updatedRecord.totalDeducted,
            remainingPoints: updatedRecord.remainingPoints,
          },
          reason: body.reason,
          ipAddress: req.ip ?? null,
        },
      });

      return { deduction, record: updatedRecord };
    });

    res.status(201).json({
      deduction: {
        id: result.deduction.id,
        points: result.deduction.points,
        reason: result.deduction.reason,
        isReversed: result.deduction.isReversed,
        adminName: result.deduction.admin.name,
        createdAt: result.deduction.createdAt,
      },
      record: {
        id: result.record.id,
        date: formatDateOnly(result.record.date),
        startingPoints: result.record.startingPoints,
        totalDeducted: result.record.totalDeducted,
        remainingPoints: result.record.remainingPoints,
      },
    });
  })
);

adminRouter.patch(
  '/deductions/:id',
  asyncHandler(async (req, res) => {
    const deductionId = z.string().uuid().parse(req.params.id);
    const body = editDeductionSchema.parse(req.body);
    const adminId = req.auth!.sub;

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.pointDeduction.findUnique({
        where: { id: deductionId },
        include: { dailyRecord: true },
      });
      if (!existing) throw new HttpError(404, 'Deduction record not found.');
      if (existing.isReversed) {
        throw new HttpError(400, 'Cannot edit a deduction that has already been reversed.');
      }

      const record = existing.dailyRecord;
      const newTotalDeducted = record.totalDeducted - existing.points + body.points;
      const newRemainingPoints = record.startingPoints - newTotalDeducted;

      if (newTotalDeducted < 0 || newTotalDeducted > DAILY_STARTING_POINTS || newRemainingPoints < 0 || newRemainingPoints > DAILY_STARTING_POINTS) {
        throw new HttpError(
          400,
          `Adjusted deduction would push daily score out of bounds (0-${DAILY_STARTING_POINTS}).`
        );
      }

      const updatedDeduction = await tx.pointDeduction.update({
        where: { id: deductionId },
        data: {
          points: body.points,
          reason: body.reason,
        },
      });

      const updatedRecord = await tx.dailyRecord.update({
        where: { id: record.id },
        data: {
          totalDeducted: newTotalDeducted,
          remainingPoints: newRemainingPoints,
        },
      });

      await tx.auditLog.create({
        data: {
          action: 'DEDUCTION_UPDATED',
          entityType: 'PointDeduction',
          entityId: deductionId,
          actorType: 'ADMIN',
          adminId,
          targetUserId: existing.userId,
          previousState: {
            points: existing.points,
            reason: existing.reason,
            remainingPoints: record.remainingPoints,
          },
          newState: {
            points: updatedDeduction.points,
            reason: updatedDeduction.reason,
            remainingPoints: updatedRecord.remainingPoints,
          },
          reason: body.auditReason,
          ipAddress: req.ip ?? null,
        },
      });

      return { updatedDeduction, updatedRecord };
    });

    res.json({
      deduction: result.updatedDeduction,
      record: {
        ...result.updatedRecord,
        date: formatDateOnly(result.updatedRecord.date),
      },
    });
  })
);

adminRouter.post(
  '/deductions/:id/reverse',
  asyncHandler(async (req, res) => {
    const deductionId = z.string().uuid().parse(req.params.id);
    const body = reverseDeductionSchema.parse(req.body);
    const adminId = req.auth!.sub;

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.pointDeduction.findUnique({
        where: { id: deductionId },
        include: { dailyRecord: true },
      });
      if (!existing) throw new HttpError(404, 'Deduction record not found.');
      if (existing.isReversed) throw new HttpError(400, 'This deduction has already been reversed.');

      const record = existing.dailyRecord;
      const newTotalDeducted = Math.max(0, record.totalDeducted - existing.points);
      const newRemainingPoints = Math.min(record.startingPoints, record.startingPoints - newTotalDeducted);

      const reversed = await tx.pointDeduction.update({
        where: { id: deductionId },
        data: {
          isReversed: true,
          reversedAt: new Date(),
          reversedByAdminId: adminId,
          reversalReason: body.reversalReason,
        },
      });

      const updatedRecord = await tx.dailyRecord.update({
        where: { id: record.id },
        data: {
          totalDeducted: newTotalDeducted,
          remainingPoints: newRemainingPoints,
        },
      });

      await tx.auditLog.create({
        data: {
          action: 'DEDUCTION_REVERSED',
          entityType: 'PointDeduction',
          entityId: deductionId,
          actorType: 'ADMIN',
          adminId,
          targetUserId: existing.userId,
          previousState: {
            deductedPoints: existing.points,
            reason: existing.reason,
            remainingPoints: record.remainingPoints,
          },
          newState: {
            isReversed: true,
            remainingPoints: updatedRecord.remainingPoints,
          },
          reason: body.reversalReason,
          ipAddress: req.ip ?? null,
        },
      });

      return { reversed, updatedRecord };
    });

    res.json({
      deduction: result.reversed,
      record: {
        ...result.updatedRecord,
        date: formatDateOnly(result.updatedRecord.date),
      },
    });
  })
);

adminRouter.get(
  '/deductions',
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const dateFilter = typeof req.query.date === 'string' && req.query.date.trim() ? parseDateParam(req.query.date) : null;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 15));

    const where: Prisma.PointDeductionWhereInput = {
      ...(status === 'active' ? { isReversed: false } : status === 'reversed' ? { isReversed: true } : {}),
      ...(dateFilter ? { dailyRecord: { date: dateFilter.date } } : {}),
      ...(search
        ? {
            OR: [
              { reason: { contains: search, mode: 'insensitive' } },
              { user: { name: { contains: search, mode: 'insensitive' } } },
              { user: { email: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      prisma.pointDeduction.count({ where }),
      prisma.pointDeduction.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true } },
          admin: { select: { name: true } },
          reversedByAdmin: { select: { name: true } },
          dailyRecord: { select: { date: true, remainingPoints: true, totalDeducted: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    res.json({
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      deductions: items.map((d) => ({
        id: d.id,
        userId: d.userId,
        userName: d.user.name,
        userEmail: d.user.email,
        date: formatDateOnly(d.dailyRecord.date),
        dailyRemainingPoints: d.dailyRecord.remainingPoints,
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

adminRouter.get(
  '/audit-logs',
  asyncHandler(async (req, res) => {
    const action = typeof req.query.action === 'string' ? req.query.action.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

    const where: Prisma.AuditLogWhereInput = {
      ...(action ? { action } : {}),
      ...(search
        ? {
            OR: [
              { reason: { contains: search, mode: 'insensitive' } },
              { action: { contains: search, mode: 'insensitive' } },
              { targetUser: { name: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [total, logs] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        include: {
          admin: { select: { name: true, email: true } },
          targetUser: { select: { name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    res.json({
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      logs,
    });
  })
);

// ---------------------------------------------------------------------------
// 5. Reports & CSV Export
// ---------------------------------------------------------------------------
async function buildReportData(period: string, dateStr?: string, monthStr?: string) {
  let startDate: Date;
  let endDate: Date;
  let rangeLabel: string;

  if (period === 'daily') {
    const { date, iso } = parseDateParam(dateStr);
    startDate = date;
    endDate = new Date(date);
    endDate.setUTCDate(endDate.getUTCDate() + 1);
    rangeLabel = iso;
  } else if (period === 'weekly') {
    const { iso } = parseDateParam(dateStr);
    const { start, endInclusive } = getTrailingDaysBounds(iso, 7);
    startDate = start;
    endDate = new Date(endInclusive);
    endDate.setUTCDate(endDate.getUTCDate() + 1);
    rangeLabel = `${formatDateOnly(startDate)} to ${iso}`;
  } else {
    const bounds = getMonthBounds(monthStr ?? dateStr?.slice(0, 7));
    startDate = bounds.start;
    endDate = bounds.end;
    rangeLabel = bounds.month;
  }

  const [records, activeDeductions, allUsers] = await Promise.all([
    prisma.dailyRecord.findMany({
      where: { date: { gte: startDate, lt: endDate } },
      include: {
        user: { select: { id: true, name: true, email: true, isActive: true } },
      },
      orderBy: { date: 'asc' },
    }),
    prisma.pointDeduction.findMany({
      where: {
        isReversed: false,
        dailyRecord: { date: { gte: startDate, lt: endDate } },
      },
      select: { points: true, reason: true },
    }),
    prisma.user.findMany({
      where: { isActive: true },
      select: { id: true, name: true, email: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  const userAgg = new Map<
    string,
    {
      userId: string;
      name: string;
      email: string;
      daysRecorded: number;
      totalStarting: number;
      totalDeducted: number;
      totalEarned: number;
      perfectDays: number;
      zeroDays: number;
    }
  >();

  for (const u of allUsers) {
    userAgg.set(u.id, {
      userId: u.id,
      name: u.name,
      email: u.email,
      daysRecorded: 0,
      totalStarting: 0,
      totalDeducted: 0,
      totalEarned: 0,
      perfectDays: 0,
      zeroDays: 0,
    });
  }

  const dayMap = new Map<string, { date: string; records: number; sumRemaining: number; sumDeducted: number }>();

  for (const r of records) {
    const cur = userAgg.get(r.userId) ?? {
      userId: r.userId,
      name: r.user.name,
      email: r.user.email,
      daysRecorded: 0,
      totalStarting: 0,
      totalDeducted: 0,
      totalEarned: 0,
      perfectDays: 0,
      zeroDays: 0,
    };
    cur.daysRecorded += 1;
    cur.totalStarting += r.startingPoints;
    cur.totalDeducted += r.totalDeducted;
    cur.totalEarned += r.remainingPoints;
    if (r.remainingPoints === DAILY_STARTING_POINTS) cur.perfectDays += 1;
    if (r.remainingPoints === 0) cur.zeroDays += 1;
    userAgg.set(r.userId, cur);

    const dIso = formatDateOnly(r.date);
    const dEntry = dayMap.get(dIso) ?? { date: dIso, records: 0, sumRemaining: 0, sumDeducted: 0 };
    dEntry.records += 1;
    dEntry.sumRemaining += r.remainingPoints;
    dEntry.sumDeducted += r.totalDeducted;
    dayMap.set(dIso, dEntry);
  }

  const reasonMap = new Map<string, { reason: string; occurrences: number; totalPoints: number }>();
  for (const d of activeDeductions) {
    const key = d.reason.trim();
    const entry = reasonMap.get(key) ?? { reason: key, occurrences: 0, totalPoints: 0 };
    entry.occurrences += 1;
    entry.totalPoints += d.points;
    reasonMap.set(key, entry);
  }

  const userRows = Array.from(userAgg.values()).map((u) => ({
    ...u,
    averageScore: u.daysRecorded > 0 ? Number((u.totalEarned / u.daysRecorded).toFixed(2)) : null,
    retentionRate: u.totalStarting > 0 ? Number(((u.totalEarned / u.totalStarting) * 100).toFixed(1)) : null,
  }));

  const totalEarned = records.reduce((s, r) => s + r.remainingPoints, 0);
  const totalDeducted = records.reduce((s, r) => s + r.totalDeducted, 0);

  return {
    period,
    rangeLabel,
    summary: {
      totalRecords: records.length,
      totalUsersTracked: userRows.filter((r) => r.daysRecorded > 0).length,
      totalEarned,
      totalDeducted,
      averageScore: records.length > 0 ? Number((totalEarned / records.length).toFixed(2)) : DAILY_STARTING_POINTS,
      perfectRate:
        records.length > 0
          ? Number(((records.filter((r) => r.remainingPoints === DAILY_STARTING_POINTS).length / records.length) * 100).toFixed(1))
          : 100,
    },
    dailySeries: Array.from(dayMap.values()).map((d) => ({
      date: d.date,
      label: d.date.slice(5),
      records: d.records,
      averageScore: d.records > 0 ? Number((d.sumRemaining / d.records).toFixed(2)) : 0,
      totalDeducted: d.sumDeducted,
    })),
    topReasons: Array.from(reasonMap.values())
      .sort((a, b) => b.totalPoints - a.totalPoints)
      .slice(0, 8),
    userRows,
  };
}

adminRouter.get(
  '/reports',
  asyncHandler(async (req, res) => {
    const period = typeof req.query.period === 'string' && ['daily', 'weekly', 'monthly'].includes(req.query.period)
      ? req.query.period
      : 'monthly';
    const dateStr = typeof req.query.date === 'string' ? req.query.date : undefined;
    const monthStr = typeof req.query.month === 'string' ? req.query.month : undefined;

    const report = await buildReportData(period, dateStr, monthStr);
    res.json(report);
  })
);

adminRouter.get(
  '/reports/export',
  asyncHandler(async (req, res) => {
    const period = typeof req.query.period === 'string' && ['daily', 'weekly', 'monthly'].includes(req.query.period)
      ? req.query.period
      : 'monthly';
    const dateStr = typeof req.query.date === 'string' ? req.query.date : undefined;
    const monthStr = typeof req.query.month === 'string' ? req.query.month : undefined;

    const report = await buildReportData(period, dateStr, monthStr);

    const headers = [
      'Name',
      'Email',
      'Period',
      'Days Recorded',
      'Total Starting Points',
      'Total Deducted Points',
      'Total Earned Points',
      'Average Score (/20)',
      'Retention %',
      'Perfect Days (20/20)',
      'Zero Days (0/20)',
    ];

    const lines = [headers.map(csvEscape).join(',')];
    for (const row of report.userRows) {
      lines.push(
        [
          row.name,
          row.email,
          report.rangeLabel,
          row.daysRecorded,
          row.totalStarting,
          row.totalDeducted,
          row.totalEarned,
          row.averageScore ?? 'N/A',
          row.retentionRate !== null ? `${row.retentionRate}%` : 'N/A',
          row.perfectDays,
          row.zeroDays,
        ]
          .map(csvEscape)
          .join(',')
      );
    }

    const csv = lines.join('\r\n');
    const filename = `aetherpoint-${period}-report-${report.rangeLabel.replace(/\s+/g, '_')}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  })
);

// ---------------------------------------------------------------------------
// 6. Admin Settings
// ---------------------------------------------------------------------------
adminRouter.get(
  '/settings',
  asyncHandler(async (req, res) => {
    const admin = await prisma.admin.findUnique({
      where: { id: req.auth!.sub },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
    });
    if (!admin) throw new HttpError(404, 'Admin account not found.');
    res.json({ admin, dailyStartingPoints: DAILY_STARTING_POINTS });
  })
);

adminRouter.patch(
  '/settings/profile',
  asyncHandler(async (req, res) => {
    const { name } = updateProfileSchema.parse(req.body);
    const admin = await prisma.admin.update({
      where: { id: req.auth!.sub },
      data: { name },
      select: { id: true, name: true, email: true, role: true },
    });
    res.json({ admin });
  })
);

adminRouter.patch(
  '/settings/password',
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    const admin = await prisma.admin.findUnique({ where: { id: req.auth!.sub } });
    if (!admin) throw new HttpError(404, 'Admin not found.');

    const valid = await verifySecret(currentPassword, admin.passwordHash);
    if (!valid) throw new HttpError(401, 'Current password is incorrect.');

    const passwordHash = await hashSecret(newPassword);
    await prisma.admin.update({
      where: { id: admin.id },
      data: { passwordHash },
    });

    await prisma.auditLog.create({
      data: {
        action: 'ADMIN_PASSWORD_CHANGED',
        entityType: 'Admin',
        entityId: admin.id,
        actorType: 'ADMIN',
        adminId: admin.id,
        reason: 'Administrator updated password',
        ipAddress: req.ip ?? null,
      },
    });

    res.json({ updated: true });
  })
);
