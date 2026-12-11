I want to deploy my existing AetherPoint application publicly using Vercel.

First, inspect my entire existing project structure and identify the actual frontend, backend, database, authentication system and build configuration.

My deployment goals:

1. Deploy the frontend on Vercel.
2. Deploy the backend API on Vercel using supported Express/Vercel Functions architecture if compatible.
3. Use Neon PostgreSQL for production database hosting if PostgreSQL is already being used.
4. Configure Prisma correctly for production.
5. Configure all production environment variables securely.
6. Never expose database URLs, JWT secrets or admin credentials in frontend code.
7. Configure API URLs and CORS correctly.
8. Configure frontend routing and SPA fallback.
9. Ensure database migrations run safely.
10. Ensure admin authentication and role-based access control work in production.
11. Ensure normal users cannot modify scores through direct API requests.
12. Test all CRUD operations and point deduction functionality.

IMPORTANT:
- Preserve my existing AetherPoint UI and animations.
- Do not redesign anything.
- Do not delete working features.
- Do not replace the database without checking the existing architecture.
- Do not use fake data in production.
- Do not commit .env files or secrets to GitHub.
- Do not claim deployment is complete until it has been tested.

First prepare the project for production, identify any required code changes, and give me a step-by-step deployment checklist.

Do not make assumptions about my existing project structure.@echo off
setlocal enabledelayedexpansion
title AetherPoint - Full-Stack Launcher
cd /d "%~dp0"

echo ============================================================
echo   AetherPoint - Daily Attendance ^& Point Management System
echo ============================================================
echo.

if not exist "backend\.env" (
    echo [INFO] backend\.env not found. Copying from backend\.env.example...
    copy "backend\.env.example" "backend\.env" >nul
)

REM Check if local Prisma Postgres (port 51214) is referenced and not yet running
findstr /C:"51214" "backend\.env" >nul 2>&1
if %ERRORLEVEL%==0 (
    netstat -ano | findstr /C:":51214 " | findstr /C:"LISTENING" >nul 2>&1
    if errorlevel 1 (
        echo [DB] Starting local Prisma Postgres server ^(aetherpoint^)...
        start "AetherPoint - Database (Prisma Postgres)" /min cmd /k "cd /d "%~dp0backend" && node node_modules\prisma\build\index.js dev -n aetherpoint"
        echo [DB] Waiting for PostgreSQL on port 51214...
        for /L %%i in (1,1,20) do (
            netstat -ano | findstr /C:":51214 " | findstr /C:"LISTENING" >nul 2>&1
            if not errorlevel 1 goto :db_ready
            timeout /t 1 /nobreak >nul
        )
    ) else (
        echo [DB] PostgreSQL already listening on port 51214.
    )
)

:db_ready
echo [APP] Starting Backend API ^(http://localhost:4000^) and Frontend Web ^(http://localhost:5173^)...
echo.
echo Press Ctrl+C to stop both Backend and Frontend.
echo.

call npm run dev
if errorlevel 1 (
    echo.
    echo [ERROR] Launcher exited with an error. Press any key to close.
    pause >nul
)
