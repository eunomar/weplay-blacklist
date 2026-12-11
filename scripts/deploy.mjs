import { spawnSync } from 'node:child_process';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(root, 'node_modules', 'vercel', 'dist', 'vc.js');

if (!existsSync(cli)) {
  console.error('Vercel CLI não encontrado. Rode "npm install" antes de publicar.');
  process.exit(1);
}

const excluded = new Set([
  '.git',
  '.next',
  'node_modules',
  '.data',
  '.tools',
  '.vercel-cli',
  'screenshots',
]);

const staging = await mkdtemp(path.join(tmpdir(), 'weplay-deploy-'));

try {
  await cp(root, staging, {
    recursive: true,
    filter(source) {
      if (source === root) return true;

      const relative = path.relative(root, source);
      if (!relative) return true;

      const topLevel = relative.split(path.sep)[0];
      if (excluded.has(topLevel)) return false;

      const name = path.basename(source);
      if (name.startsWith('.env') && name !== '.env.example') return false;

      return true;
    },
  });

  const args = ['deploy', '--prod', '--yes'];
  const localConfig = path.join(root, '.vercel-cli');
  if (existsSync(localConfig)) args.push('--global-config', localConfig);

  console.log('Publicando na Vercel a partir de uma cópia limpa, sem .git...');
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd: staging,
    stdio: 'inherit',
  });

  process.exitCode = result.status ?? 1;
} finally {
  await rm(staging, { recursive: true, force: true });
}
