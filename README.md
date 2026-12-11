<div align="center">

# AetherPoint

**Daily 20-Point Attendance & Point Governance Platform**

[![React](https://img.shields.io/badge/React-18-202020?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-202020?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-Express-9F202B?style=for-the-badge&logo=node.js&logoColor=white)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Prisma_ORM-191919?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel_%2B_Neon-9F202B?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com/)

A production-ready full-stack SaaS web application for managing daily attendance and individual 20-point scores with role-isolated access control, immutable audit logging, interactive calendar analytics, and CSV reporting.

</div>

---

## Key Capabilities

### Core 20-Point Governance Model
- Every registered member begins each recorded day with **20/20 points**.
- Administrators can deduct `1`, `2`, `3`, `4`, `5`, or custom points with a mandatory reason and confirmation modal.
- Backend transactional invariants strictly enforce **`0 <= score <= 20`** and block duplicate daily records via a PostgreSQL composite unique constraint (`@@unique([userId, date])`).
- Incorrect deductions can be **edited** or **reversed** with mandatory audit notes, automatically recalculating the daily score.

### Administrator Console
- **Overview Dashboard**: Live KPIs (Total Users, Today's Average Score, Total Points Deducted, Today's Records), 14-day score trajectory & deduction charts, and recent activity feed.
- **User Management**: Create, edit, search, filter, deactivate/reactivate, and remove members with personal identity verification PINs.
- **Daily Attendance**: Inspect any date (including past dates), filter by status (`20/20 Full`, `Deducted`, `0/20 Depleted`, `Not Recorded`), and batch-initialize missing `20/20` records.
- **Interactive Point Management**: Select any member and date, adjust deductions with `[-]` `[+]` steppers and quick-preset buttons, preview the resulting score live, and confirm before saving.
- **Ledger & Immutable Audit Trail**: Paginated, searchable history of every deduction, edit, reversal, and user lifecycle action with actor & timestamp snapshots.
- **Reports & CSV Export**: Daily, weekly, and monthly analytics with top deduction drivers and RFC-4180 compliant `.csv` exports.

### Member Portal (Normal User)
- **Identity Verification**: Users search their name and verify their personal PIN before viewing private records.
- **Read-Only Protection**: Normal users cannot modify, reverse, or access other users' data or admin APIs (strictly enforced on the backend with HTTP `403`).
- **Personal Analytics**: Today's score meter, total points earned, consecutive `20/20` streak, deduction history with reasons, interactive monthly attendance calendar, and 6-month performance charts.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Recharts, Lucide Icons |
| **Backend** | Node.js, Express.js, TypeScript, Zod, Helmet, CORS, Express Rate Limit |
| **Database** | PostgreSQL with Prisma ORM (Neon pooled + direct connection support) |
| **Auth & Security** | JWT (`jsonwebtoken`), `bcryptjs` hashing, strict RBAC middleware, transactional SQL guards |
| **Deployment** | Vercel (Frontend SPA + Express Serverless Function) & Neon PostgreSQL |

---

## Project Structure

```text
AetherPoint/
├── backend/
│   ├── api/
│   │   └── index.ts             # Vercel Serverless Function entrypoint
│   ├── prisma/
│   │   ├── migrations/          # Versioned PostgreSQL SQL migrations
│   │   ├── schema.prisma        # Admin, User, DailyRecord, PointDeduction, AuditLog
│   │   └── seed.ts              # Env-driven Admin bootstrap script
│   ├── src/
│   │   ├── lib/                 # Prisma singleton, date helpers, bcrypt/JWT utilities
│   │   ├── middleware/          # RBAC (requireAuth, requireAdmin, requireUser) & error handler
│   │   ├── routes/              # auth.routes.ts, admin.routes.ts, user.routes.ts
│   │   ├── app.ts               # Express app (CORS, Helmet, rate limit, routes)
│   │   └── server.ts            # Local HTTP server entrypoint
│   ├── .env.example
│   └── vercel.json
├── frontend/
│   ├── src/
│   │   ├── api/client.ts        # Centralized fetch & CSV download client (VITE_API_URL aware)
│   │   ├── components/          # DashboardShell, AttendanceCalendar, Modals, Skeletons, Badges
│   │   ├── context/             # AuthContext & ToastContext
│   │   ├── pages/               # AuthPortal, UserDashboard, AdminDashboard & admin tabs
│   │   └── types/               # Shared TypeScript interfaces
│   ├── .env.example
│   └── vercel.json              # SPA fallback routing
├── ARCHITECTURE.md              # Detailed system & security architecture
├── start-aetherpoint.bat        # One-click Windows launcher (DB + API + Web)
└── package.json
```

---

## Local Development

### 1. Prerequisites
- **Node.js** `v20+` and **npm**
- **PostgreSQL** (or Prisma's built-in local PostgreSQL via `npx prisma dev`)

### 2. Install Dependencies
```bash
npm install
npm --prefix backend install
npm --prefix frontend install
```

### 3. Configure Environment
Copy `backend/.env.example` to `backend/.env` and configure your database and JWT secret:
```env
PORT=4000
NODE_ENV=development
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/aetherpoint?schema=public"
DIRECT_URL="postgresql://postgres:postgres@localhost:5432/aetherpoint?schema=public"
JWT_SECRET="replace-with-a-strong-random-secret"
JWT_EXPIRES_IN="12h"
FRONTEND_ORIGIN="http://localhost:5173"
```
> **Note:** If using `npx prisma dev -n aetherpoint`, append `&pgbouncer=true` to `DATABASE_URL`.

### 4. Apply Schema & Bootstrap Admin
```bash
npm run db:generate
npm run db:push
```
Set your initial administrator credentials in your shell and run the seed script:
```bash
# PowerShell
$env:SEED_ADMIN_NAME="Admin"
$env:SEED_ADMIN_EMAIL="admin@yourdomain.com"
$env:SEED_ADMIN_PASSWORD="StrongPassword123!"
npm run db:seed
```

### 5. Run Both Servers
- **Windows:** Double-click `start-aetherpoint.bat`
- **Cross-platform:**
  ```bash
  npm run dev
  ```
  - Frontend: `http://localhost:5173`
  - Backend API: `http://localhost:4000`

---

## Production Deployment (Vercel + Neon PostgreSQL)

1. **Neon Database**: Create a Neon project, copy both the **pooled** (`-pooler`, with `&pgbouncer=true`) and **direct** connection strings, and run:
   ```bash
   cd backend
   npx prisma migrate deploy
   npm run db:seed
   ```
2. **Backend on Vercel**: Import this repo with Root Directory set to `backend` and configure `NODE_ENV=production`, `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, and `FRONTEND_ORIGIN`.
3. **Frontend on Vercel**: Import this repo with Root Directory set to `frontend`, set `VITE_API_URL` to your deployed backend URL, deploy, and update `FRONTEND_ORIGIN` on the backend to match.

---

## Security & Integrity Guarantees
- **No Frontend Secrets**: Database URLs, `JWT_SECRET`, and admin credentials never touch `frontend/`.
- **Backend RBAC**: Every `/api/admin/*` route enforces `requireAdmin`; normal users receive `403 Forbidden`.
- **Self-Scoped Member Endpoints**: `/api/user/*` queries always scope strictly to the verified JWT subject (`req.auth.sub`).
- **Atomic Point Transactions**: Point deductions, edits, and reversals execute inside `prisma.$transaction` with `0 <= remainingPoints <= 20` validation and automatic `AuditLog` persistence.

---

<div align="center">
Built with React, TypeScript, Express, Prisma, and PostgreSQL.
</div>
