# AetherPoint — System Architecture

## Overview
AetherPoint is a production-ready Daily Attendance & Point Management System built with React, TypeScript, Tailwind CSS, Framer Motion, Recharts, Node.js/Express, and PostgreSQL via Prisma ORM.

## Directory Layout
```
d:\gali\
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma       # PostgreSQL models: Admin, User, DailyRecord, PointDeduction, AuditLog
│   │   └── seed.ts             # Idempotent realistic demo dataset (30 days of records & deductions)
│   └── src/
│       ├── lib/
│       │   ├── prisma.ts       # Singleton Prisma client
│       │   ├── date.ts         # Canonical YYYY-MM-DD UTC date helpers
│       │   └── security.ts     # JWT signing/verification, bcrypt helpers
│       ├── middleware/
│       │   ├── auth.ts         # Strict RBAC (requireAuth, requireAdmin, requireUser)
│       │   └── error.ts        # Centralized Zod & domain error handling
│       ├── routes/
│       │   ├── auth.routes.ts  # Admin login, public user name search, user identity verification, session check
│       │   ├── admin.routes.ts # User CRUD, daily attendance initialization, point deductions, edit/reverse, audit logs, reports & CSV export
│       │   └── user.routes.ts  # Read-only self-scoped endpoints for verified normal users
│       └── server.ts           # Express app with Helmet, CORS, rate limiting, and API routing
└── frontend/
    ├── index.html
    └── src/
        ├── api/client.ts       # Typed fetch client with Bearer auth
        ├── components/         # Reusable animated UI primitives, modals, skeletons, toasts, calendar, charts
        ├── context/            # AuthContext & ToastContext
        ├── pages/              # Auth portal, Admin views (Overview, Users, Attendance, Points, History, Reports, Settings), User Dashboard views
        └── types/              # Shared TypeScript interfaces
```

## Security & Invariants
1. **Role Isolation**: Admins authenticate via email + password (`/api/auth/admin/login`). Normal users search their name (`/api/auth/users/search` returns only non-sensitive identity stubs: `id`, `name`, `employeeCode`, `department`) and must verify their personal PIN/passcode (`/api/auth/user/verify`) to receive a `USER`-scoped JWT.
2. **Backend-Enforced RBAC**: All `/api/admin/*` routes enforce `requireAdmin`; normal users receive `403 Forbidden`. All `/api/user/*` routes enforce `requireUser` and strictly scope queries to `req.auth.sub`.
3. **Point Integrity**: Every daily record starts at `20` (`startingPoints = 20`). Deductions, edits, and reversals run inside `prisma.$transaction` with row-level invariant checks ensuring `0 <= totalDeducted <= 20` and `0 <= remainingPoints <= 20`.
4. **Duplicate Prevention**: `DailyRecord` enforces `@@unique([userId, date])`.
5. **Immutable Audit Trail**: Every user lifecycle mutation, record initialization, deduction, edit, and reversal appends an `AuditLog` entry with previous/new JSON snapshots and reason.
