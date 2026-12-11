import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { hashSecret } from '../src/lib/security.js';

const prisma = new PrismaClient();

function promptHidden(question: string): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(new Error('SEED_ADMIN_PASSWORD must be set in non-interactive mode.'));
      return;
    }

    process.stdout.write(question);
    const stdin = process.stdin;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    let input = '';
    const onData = (char: string) => {
      if (char === '\r' || char === '\n') {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.removeListener('data', onData);
        process.stdout.write('\n');
        resolve(input);
      } else if (char === '\u0003') {
        stdin.setRawMode(false);
        process.stdout.write('\n');
        process.exit(1);
      } else if (char === '\u007f' || char === '\b') {
        if (input.length > 0) input = input.slice(0, -1);
      } else {
        input += char;
      }
    };

    stdin.on('data', onData);
  });
}

async function main() {
  const name = process.env.SEED_ADMIN_NAME?.trim() || 'Soumyajit';
  const email = (process.env.SEED_ADMIN_EMAIL?.trim() || 'itzsoumyajit@gmail.com').toLowerCase();
  let password = process.env.SEED_ADMIN_PASSWORD || '';

  if (!password) {
    password = await promptHidden(`Enter password for Admin (${email}): `);
  }

  if (password.length < 8) {
    throw new Error('Admin password must be at least 8 characters long.');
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

  console.log(`Admin account ready: ${admin.name} <${admin.email}> [${admin.role}]`);
}

main()
  .catch((err) => {
    console.error('Seed error:', err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
