// Starts the whole project: env file, local services, migrations, then API + web.
import { spawn, spawnSync } from 'node:child_process';
import { createECDH, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const envFile = join(root, '.env');

/** The two halves belong together, so both come from one pair. */
const pair = createECDH('prime256v1');
pair.generateKeys();
function vapid(half) {
  const key = half === 'PUBLIC' ? pair.getPublicKey() : pair.getPrivateKey();
  return `VAPID_${half}_KEY=${key.toString('base64url')}`;
}

const current = existsSync(envFile) ? readFileSync(envFile, 'utf8') : '';
const known = new Set([...current.matchAll(/^(\w+)=/gm)].map((match) => match[1]));
const missing = readFileSync(join(root, '.env.example'), 'utf8')
  .split(/\r?\n/)
  .filter((line) => /^\w+=/.test(line) && !known.has(line.split('=')[0]))
  .map((line) => line.replace(/^(\w+_SECRET)=$/, `$1=${randomBytes(32).toString('base64url')}`))
  .map((line) => line.replace(/^VAPID_(PUBLIC|PRIVATE)_KEY=$/, (_, half) => vapid(half)));
if (missing.length > 0) {
  writeFileSync(envFile, [current.trimEnd(), ...missing, ''].join('\n').trimStart());
  console.log(`Added to .env: ${missing.map((line) => line.split('=')[0]).join(', ')}`);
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
