// Cross-platform post-build script
// Copies .next/static and public into .next/standalone for production
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const standalone = join('.next', 'standalone');
const staticDir = join('.next', 'static');
const publicDir = 'public';

if (!existsSync(standalone)) {
  console.log('No standalone output found, skipping post-build copy.');
  process.exit(0);
}

const targetStatic = join(standalone, '.next', 'static');
const targetPublic = join(standalone, 'public');

mkdirSync(targetStatic, { recursive: true });
mkdirSync(targetPublic, { recursive: true });

if (existsSync(staticDir)) {
  cpSync(staticDir, targetStatic, { recursive: true });
  console.log('Copied .next/static -> .next/standalone/.next/static');
}

if (existsSync(publicDir)) {
  cpSync(publicDir, targetPublic, { recursive: true });
  console.log('Copied public -> .next/standalone/public');
}

console.log('Post-build complete.');
