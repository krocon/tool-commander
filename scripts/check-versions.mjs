import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const cargoToml = readFileSync(resolve(root, 'src-tauri/Cargo.toml'), 'utf8');

const cargoMatch = cargoToml.match(/^version\s*=\s*"([^"]+)"/m);
if (!cargoMatch) {
  console.error('Could not find version in src-tauri/Cargo.toml');
  process.exit(1);
}

const pkgVersion = pkg.version;
const cargoVersion = cargoMatch[1];

if (pkgVersion !== cargoVersion) {
  console.error(
    `Version mismatch: package.json=${pkgVersion} vs src-tauri/Cargo.toml=${cargoVersion}`,
  );
  process.exit(1);
}

const tagArg = process.argv[2];
if (tagArg && tagArg !== `v${pkgVersion}`) {
  console.error(`Tag mismatch: tag=${tagArg} vs version=v${pkgVersion}`);
  process.exit(1);
}

console.log(`Versions match: v${pkgVersion}`);
