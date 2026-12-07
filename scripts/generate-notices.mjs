import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outPath = resolve(root, 'THIRD-PARTY-NOTICES.txt');
const checkMode = process.argv.includes('--check');

function collectJsRuntimeDeps() {
  const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
  const deps = Object.keys(pkg.dependencies ?? {}).sort();
  const entries = [];
  for (const name of deps) {
    const depPkgPath = resolve(root, 'node_modules', name, 'package.json');
    if (!existsSync(depPkgPath)) continue;
    const meta = JSON.parse(readFileSync(depPkgPath, 'utf8'));
    const license =
      typeof meta.license === 'string' ? meta.license : (meta.license?.type ?? 'UNKNOWN');
    entries.push({
      name,
      version: meta.version ?? '0.0.0',
      license,
      repository:
        typeof meta.repository === 'string' ? meta.repository : (meta.repository?.url ?? ''),
    });
  }
  return entries;
}

function collectRustCrates() {
  const raw = execFileSync(
    'cargo',
    ['metadata', '--manifest-path', resolve(root, 'src-tauri/Cargo.toml'), '--format-version', '1'],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
  const meta = JSON.parse(raw);
  const seen = new Map();
  for (const pkg of meta.packages ?? []) {
    if (pkg.name === 'tool-commander') continue;
    const key = `${pkg.name}@${pkg.version}`;
    if (!seen.has(key)) {
      seen.set(key, {
        name: pkg.name,
        version: pkg.version,
        license: pkg.license ?? 'SEE CRATE REPOSITORY',
        repository: pkg.repository ?? '',
      });
    }
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function renderNotices(jsDeps, rustCrates) {
  const lines = [
    'THIRD-PARTY SOFTWARE NOTICES AND INFORMATION',
    'Tool Commander — MIT License (c) Marc Kronberg',
    '',
    'This application incorporates open-source components listed below.',
    '',
    '========================================================================',
    `FRONTEND RUNTIME DEPENDENCIES (${jsDeps.length})`,
    '========================================================================',
    '',
  ];
  for (const dep of jsDeps) {
    lines.push(`- ${dep.name} ${dep.version} (${dep.license})`);
    if (dep.repository) {
      lines.push(`  ${dep.repository}`);
    }
  }
  lines.push(
    '',
    '========================================================================',
    `RUST / TAURI CRATES (${rustCrates.length})`,
    '========================================================================',
    '',
  );
  for (const crate of rustCrates) {
    lines.push(`- ${crate.name} ${crate.version} (${crate.license})`);
    if (crate.repository) {
      lines.push(`  ${crate.repository}`);
    }
  }
  lines.push('');
  return lines.join('\n');
}

const jsDeps = collectJsRuntimeDeps();
const rustCrates = collectRustCrates();
const content = renderNotices(jsDeps, rustCrates);

if (checkMode) {
  if (!existsSync(outPath)) {
    console.error('THIRD-PARTY-NOTICES.txt is missing. Run `pnpm licenses:report`.');
    process.exit(1);
  }
  const existing = readFileSync(outPath, 'utf8').replace(/\r\n/g, '\n');
  if (existing !== content) {
    console.error('THIRD-PARTY-NOTICES.txt is out of date. Run `pnpm licenses:report`.');
    process.exit(1);
  }
  console.log(
    `THIRD-PARTY-NOTICES.txt is up to date (${jsDeps.length} JS deps, ${rustCrates.length} Rust crates).`,
  );
} else {
  writeFileSync(outPath, content, 'utf8');
  console.log(
    `Generated THIRD-PARTY-NOTICES.txt (${jsDeps.length} JS deps, ${rustCrates.length} Rust crates).`,
  );
}
