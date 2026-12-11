import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { hashSecret } from '../src/lib/security.js';

const prisma = new PrismaClient();

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const name = process.env.SEED_ADMIN_NAME?.trim() || 'System Administrator';

  if (!email || !password) {
    throw new Error(
      'SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD environment variables must be set before running db:seed.'
    );
  }

  if (password.length < 8) {
    throw new Error('SEED_ADMIN_PASSWORD must be at least 8 characters long.');
  }

  const passwordHash = await hashSecret(password);
  const admin = await prisma.admin.upsert({
    where: { email },
    update: { name, passwordHash, role: 'SUPER_ADMIN' },
    create: {
      name,
      email,
      passwordHash,
      role: 'SUPER_ADMIN',
    },
    select: { id: true, name: true, email: true, role: true },
  });

  console.log(`Admin ready: ${admin.name} <${admin.email}> [${admin.role}]`);
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
