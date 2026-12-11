$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..\backend')

$email = "itzsoumyajit@gmail.com"
$name = "Soumyajit"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  AetherPoint - Secure Admin Seed & Neon Verification"
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "Admin Name : $name"
Write-Host "Admin Email: $email"
Write-Host ""

$sec = Read-Host "Enter new password for $email (min 8 chars, hidden)" -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
try {
  $plain = [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
}

if ([string]::IsNullOrWhiteSpace($plain) -or $plain.Length -lt 8) {
  throw "Password must be at least 8 characters long."
}

try {
  $env:SEED_ADMIN_NAME = $name
  $env:SEED_ADMIN_EMAIL = $email
  $env:SEED_ADMIN_PASSWORD = $plain

  Write-Host ""
  Write-Host "[1/2] Running npm run db:seed (Prisma upsert on Neon)..." -ForegroundColor Yellow
  npm run db:seed
  if ($LASTEXITCODE -ne 0) { throw "db:seed failed." }

  $env:SEED_ADMIN_PASSWORD = $null
  $env:VERIFY_ADMIN_EMAIL = $email
  $env:VERIFY_ADMIN_PASSWORD = $plain

  Write-Host ""
  Write-Host "[2/2] Running production database & API verification..." -ForegroundColor Yellow
  npm run verify
  if ($LASTEXITCODE -ne 0) { throw "verify failed." }
} finally {
  $plain = $null
  $env:SEED_ADMIN_PASSWORD = $null
  $env:VERIFY_ADMIN_PASSWORD = $null
}

Write-Host ""
Write-Host "Admin created and all Neon verification checks passed!" -ForegroundColor Green
