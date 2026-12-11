$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..\backend')

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  AetherPoint - Neon PostgreSQL & Admin Setup (Local)"
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Paste your fresh Neon connection strings below (never echoed in chat)."

$pooledSec = Read-Host "1) Neon POOLED connection string (DATABASE_URL)" -AsSecureString
$directSec = Read-Host "2) Neon DIRECT connection string (DIRECT_URL)" -AsSecureString

$bstr1 = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($pooledSec)
$bstr2 = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($directSec)
try {
  $dbUrl = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr1).Trim()
  $directUrl = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr2).Trim()
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr1)
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr2)
}

if (-not $dbUrl.StartsWith('postgres')) {
  throw "DATABASE_URL must start with postgresql:// or postgres://"
}
if (-not $directUrl.StartsWith('postgres')) {
  throw "DIRECT_URL must start with postgresql:// or postgres://"
}
if ($directUrl -match '-pooler') {
  Write-Warning "DIRECT_URL appears to contain '-pooler'. Neon migrations work best with the non-pooled direct endpoint."
}

# Ensure Neon pooled URL includes pgbouncer=true for Prisma serverless prepared statements
if ($dbUrl -notmatch 'pgbouncer=true') {
  if ($dbUrl -match '\?') { $dbUrl = "$dbUrl&pgbouncer=true" } else { $dbUrl = "$dbUrl?pgbouncer=true" }
}

$jwtBytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($jwtBytes)
$jwtSecret = -join ($jwtBytes | ForEach-Object { $_.ToString('x2') })

$frontendOrigin = Read-Host "3) Allowed Frontend Origin (default: http://localhost:5173)"
if ([string]::IsNullOrWhiteSpace($frontendOrigin)) {
  $frontendOrigin = "http://localhost:5173"
}

$envContent = @"
PORT=4000
NODE_ENV=development
DATABASE_URL="$dbUrl"
DIRECT_URL="$directUrl"
JWT_SECRET="$jwtSecret"
JWT_EXPIRES_IN="12h"
FRONTEND_ORIGIN="$frontendOrigin"
"@

[System.IO.File]::WriteAllText((Join-Path (Get-Location) '.env'), $envContent, [System.Text.UTF8Encoding]::new($false))
Write-Host "[OK] Updated backend/.env locally (ignored by Git)." -ForegroundColor Green

Write-Host "[1/4] Generating Prisma Client..."
node node_modules/prisma/build/index.js generate

Write-Host "[2/4] Applying Prisma migrations safely (npx prisma migrate deploy)..."
node node_modules/prisma/build/index.js migrate deploy

Write-Host "[3/4] Creating/updating Admin account (Soumyajit <itzsoumyajit@gmail.com>)..."
$adminPassSec = Read-Host "4) Enter password for Admin (itzsoumyajit@gmail.com, min 8 chars)" -AsSecureString
$bstr3 = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($adminPassSec)
try {
  $env:SEED_ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr3)
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr3)
}
$env:SEED_ADMIN_NAME = "Soumyajit"
$env:SEED_ADMIN_EMAIL = "itzsoumyajit@gmail.com"

node node_modules/tsx/dist/cli.mjs prisma/seed.ts

Write-Host "[4/4] Verifying all 5 Prisma models..."
node scripts/verify-production.mjs

$env:SEED_ADMIN_PASSWORD = $null
Write-Host ""
Write-Host "Setup complete! Start the app with ..\start-aetherpoint.bat or run full verification." -ForegroundColor Green
