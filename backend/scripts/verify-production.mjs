import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const API_BASE = (process.env.VERIFY_API_BASE || 'http://localhost:4000').replace(/\/+$/, '');
const ADMIN_EMAIL = (process.env.VERIFY_ADMIN_EMAIL?.trim() || 'itzsoumyajit@gmail.com').toLowerCase();
const ADMIN_PASSWORD = process.env.VERIFY_ADMIN_PASSWORD;

const prisma = new PrismaClient();

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function api(path, options = {}, token) {
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, headers: res.headers, data: json };
}

async function main() {
  console.log(`Verifying AetherPoint database & API at ${API_BASE}...`);

  // 1. Verify all 5 Prisma models without modifying existing data
  const counts = {
    Admin: await prisma.admin.count(),
    User: await prisma.user.count(),
    DailyRecord: await prisma.dailyRecord.count(),
    PointDeduction: await prisma.pointDeduction.count(),
    AuditLog: await prisma.auditLog.count(),
  };
  console.log('1. Database models verified:', JSON.stringify(counts));

  // 2. Verify health endpoint
  const health = await api('/api/health');
  assert(health.status === 200 && health.data?.database === 'connected', `Health check failed: ${health.status}`);
  console.log('2. Health endpoint OK:', JSON.stringify(health.data));

  if (!ADMIN_PASSWORD) {
    console.log('Skipping authenticated API flow checks (set VERIFY_ADMIN_PASSWORD to run full flow).');
    return;
  }

  // 3. Admin login
  const loginRes = await api('/api/auth/admin/login', {
    method: 'POST',
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  assert(
    loginRes.status === 200 && loginRes.data?.token && loginRes.data?.actor?.email === ADMIN_EMAIL,
    `Admin login failed (${loginRes.status}): ${JSON.stringify(loginRes.data)}`
  );
  const adminToken = loginRes.data.token;
  console.log(`3. Admin login OK: ${loginRes.data.actor.name} <${loginRes.data.actor.email}>`);

  // 4. Temporary test user creation (strictly isolated & cleaned up at end)
  const uniqueEmail = `verify.${Date.now()}@aetherpoint.test`;
  const testPin = '7391';
  const createRes = await api(
    '/api/admin/users',
    {
      method: 'POST',
      body: JSON.stringify({ name: 'Verification Temp User', email: uniqueEmail, pin: testPin }),
    },
    adminToken
  );
  assert(createRes.status === 201 && createRes.data?.user?.id, `User creation failed: ${JSON.stringify(createRes.data)}`);
  const testUserId = createRes.data.user.id;
  console.log(`4. User creation OK: ${createRes.data.user.name}`);

  let deductionId = null;
  try {
    // 5. Normal user PIN verification & read-only dashboard
    const verifyRes = await api('/api/auth/user/verify', {
      method: 'POST',
      body: JSON.stringify({ userId: testUserId, pin: testPin }),
    });
    assert(verifyRes.status === 200 && verifyRes.data?.token, `PIN verification failed: ${verifyRes.status}`);
    const userToken = verifyRes.data.token;

    const userDash = await api('/api/user/dashboard', {}, userToken);
    assert(userDash.status === 200 && userDash.data?.todayRecord?.remainingPoints === 20, 'User dashboard failed');
    console.log('5. Normal user PIN verification & dashboard OK (20/20)');

    // 6. RBAC: Normal user blocked from admin endpoints
    const forbiddenGet = await api('/api/admin/users', {}, userToken);
    const forbiddenDeduct = await api(
      '/api/admin/deductions',
      { method: 'POST', body: JSON.stringify({ userId: testUserId, points: 1, reason: 'Unauthorized test' }) },
      userToken
    );
    assert(forbiddenGet.status === 403 && forbiddenDeduct.status === 403, 'RBAC failed: normal user accessed admin API');
    console.log('6. RBAC OK: Normal user blocked from admin GET & POST with HTTP 403');

    // 7. Daily 20-point initialization
    const initRes = await api(
      '/api/admin/attendance/initialize',
      { method: 'POST', body: JSON.stringify({ userIds: [testUserId] }) },
      adminToken
    );
    assert(initRes.status === 200 && initRes.data?.createdCount === 1, 'Daily 20-point initialization failed');
    console.log('7. Daily 20-point initialization OK');

    // 8. Point deduction & reversal
    const dedRes = await api(
      '/api/admin/deductions',
      { method: 'POST', body: JSON.stringify({ userId: testUserId, points: 3, reason: 'Verification deduction' }) },
      adminToken
    );
    assert(dedRes.status === 201 && dedRes.data?.record?.remainingPoints === 17, 'Point deduction failed');
    deductionId = dedRes.data.deduction.id;

    const revRes = await api(
      `/api/admin/deductions/${deductionId}/reverse`,
      { method: 'POST', body: JSON.stringify({ reversalReason: 'Verification reversal' }) },
      adminToken
    );
    assert(revRes.status === 200 && revRes.data?.record?.remainingPoints === 20, 'Deduction reversal failed');
    console.log('8. Point deduction (20 -> 17) & reversal (17 -> 20) OK');

    // 9. Attendance history, reports, and CSV export
    const histRes = await api('/api/admin/deductions?limit=5', {}, adminToken);
    const repRes = await api('/api/admin/reports?period=monthly', {}, adminToken);
    const csvRes = await api('/api/admin/reports/export?period=monthly', {}, adminToken);
    assert(histRes.status === 200 && repRes.status === 200 && csvRes.status === 200, 'History/Reports/CSV failed');
    assert(String(csvRes.data).includes('Name,Email,Period'), 'CSV headers missing');
    console.log('9. Attendance history, reports & CSV export OK');
  } finally {
    // 10. Clean up ONLY the temporary verification user and its synthetic audit rows
    await api(`/api/admin/users/${testUserId}`, { method: 'DELETE' }, adminToken);
    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          { entityId: testUserId },
          ...(deductionId ? [{ entityId: deductionId }] : []),
          { reason: { contains: uniqueEmail } },
          { reason: 'Verification deduction' },
          { reason: 'Verification reversal' },
        ],
      },
    });
    console.log('10. Temporary verification user cleaned up cleanly.');
  }
}

main()
  .catch((err) => {
    console.error('Verification failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
