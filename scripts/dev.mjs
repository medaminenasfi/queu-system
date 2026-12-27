// Starts the whole project: env file, local services, migrations, then API + web.
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const envFile = join(root, '.env');

if (!existsSync(envFile)) {
  const example = readFileSync(join(root, '.env.example'), 'utf8');
  const filled = example.replace(
    /^(\w+_SECRET)=$/gm,
    (_, key) => `${key}=${randomBytes(32).toString('base64url')}`,
  );
  writeFileSync(envFile, filled);
  console.log('Created .env from .env.example');
}
process.loadEnvFile(envFile);

function run(command) {
  const result = spawnSync(command, { cwd: root, stdio: 'inherit', shell: true });
  if (result.status !== 0) {
    console.error(`\nFailed: ${command}`);
    process.exit(result.status ?? 1);
  }
}

run('docker compose up -d --wait');
run('pnpm --filter @dowr/shared build');
run('pnpm --filter @dowr/api migrate:deploy');

if (!process.argv.includes('--services-only')) {
  const child = spawn('pnpm --parallel --filter "./apps/*" dev', {
    cwd: root,
    stdio: 'inherit',
    shell: true,
  });
  child.on('exit', (code) => process.exit(code ?? 0));
}
