#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const stylesPath = resolve(root, 'src/styles.scss');
const pairsPath = resolve(root, 'src/app/core/theme/contrast-pairs.json');
const catalogPath = resolve(root, 'src/app/core/theme/builtin-themes.json');

function extractBlock(css, marker) {
  const idx = css.indexOf(marker);
  if (idx < 0) return null;
  const open = css.indexOf('{', idx);
  if (open < 0) return null;
  let depth = 0;
  let end = -1;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}') {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end < 0) return null;
  const body = css.slice(open + 1, end);
  const tokens = {};
  for (const match of body.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    tokens[match[1]] = match[2].trim();
  }
  return tokens;
}

function resolveColor(tokens, key, seen = new Set()) {
  const raw = tokens[key];
  if (!raw || seen.has(key)) return null;
  seen.add(key);
  const varMatch = raw.match(/^var\((--[a-z0-9-]+)\)$/i);
  if (varMatch) return resolveColor(tokens, varMatch[1], seen);
  if (/^#[0-9a-f]{6}$/i.test(raw)) return raw.toLowerCase();
  return null;
}

function luminance(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const toLinear = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(hex1, hex2) {
  const l1 = luminance(hex1);
  const l2 = luminance(hex2);
  const [bright, dark] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (bright + 0.05) / (dark + 0.05);
}

const css = readFileSync(stylesPath, 'utf8');
const pairs = JSON.parse(readFileSync(pairsPath, 'utf8'));
const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'));

const darkCss = extractBlock(css, ":root[data-theme='dark']");
const lightCss = extractBlock(css, ":root[data-theme='light']");

if (!darkCss || !lightCss) {
  console.error(
    "styles.scss must define both :root[data-theme='dark'] and :root[data-theme='light']",
  );
  process.exit(1);
}

const errors = [];
const expectedKeys = Object.keys(darkCss).sort();

for (const key of expectedKeys) {
  if (!(key in lightCss)) errors.push(`Missing token in light styles.scss: ${key}`);
}
for (const key of Object.keys(lightCss)) {
  if (!(key in darkCss)) errors.push(`Missing token in dark styles.scss: ${key}`);
}

const darkCatalog = catalog.find((t) => t.id === 'dark');
const lightCatalog = catalog.find((t) => t.id === 'light');
if (!darkCatalog || !lightCatalog) {
  errors.push("builtin-themes.json must define base themes 'dark' and 'light'");
} else {
  for (const key of expectedKeys) {
    if ((darkCatalog.tokens[key] ?? '').toLowerCase() !== darkCss[key].toLowerCase()) {
      errors.push(
        `styles.scss dark ${key} (${darkCss[key]}) differs from builtin-themes.json (${darkCatalog.tokens[key]})`,
      );
    }
    if ((lightCatalog.tokens[key] ?? '').toLowerCase() !== lightCss[key].toLowerCase()) {
      errors.push(
        `styles.scss light ${key} (${lightCss[key]}) differs from builtin-themes.json (${lightCatalog.tokens[key]})`,
      );
    }
  }
}

for (const theme of catalog) {
  const tokens = theme.tokens ?? {};
  for (const key of expectedKeys) {
    if (!(key in tokens)) {
      errors.push(`${theme.id}: missing token ${key}`);
    }
  }
  for (const [fg, bg, minRatio] of pairs) {
    const fgHex = resolveColor(tokens, fg);
    const bgHex = resolveColor(tokens, bg);
    if (!fgHex || !bgHex) {
      errors.push(`${theme.id}: missing or non-hex color for pair ${fg} on ${bg}`);
      continue;
    }
    const ratio = contrastRatio(fgHex, bgHex);
    if (ratio < minRatio) {
      errors.push(
        `${theme.id}: ${fg} (${fgHex}) on ${bg} (${bgHex}) = ${ratio.toFixed(2)}:1 (min ${minRatio}:1)`,
      );
    }
  }
}

if (errors.length > 0) {
  for (const err of errors) console.error(err);
  process.exit(1);
}

console.log(`contrast ok: ${pairs.length} pairs verified across all ${catalog.length} themes`);
