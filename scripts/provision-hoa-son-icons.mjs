#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

const EXPECTED = {
  manifest: '0d9aacdcdcf13152060ec15a68e4103ce0d60b08b72c4d8cc22228cab3bc8b05',
  output: '452edebad9411926ec13e19e377e13cf6e553598b09b9dd4db8574befe1855cb',
  entries: [
    { id: '1347', path: 'skill/don-thuong-at.png', source: '1347.png', hash: '55c016311e4bbce48f5d106c5dfee2ef1bd65a0ea8b1c74a90df55f964ba053c', dest: 'skill/hoa-son-1347.png' },
    { id: '1372', path: 'skill/don-thuong-ap.png', source: '1372.png', hash: '2e3d7c646ee7284d2e2ced92d44613de005c3aa3acf0c1893c2616ac3983d1ac', dest: 'skill/hoa-son-1372.png' },
  ],
};
const fail = (message) => { console.error(`Error: ${message}`); process.exitCode = 1; };
const hash = (data) => createHash('sha256').update(data).digest('hex');

if (process.argv.length !== 5) {
  console.error('Usage: node provision-hoa-son-icons.mjs <stock-icon-dir> <private-png-dir> <new-output-dir>');
  process.exit(2);
}

const [stock, privateDir, output] = process.argv.slice(2).map((p) => resolve(p));
const manifestPath = join(stock, 'skill-icons.json');
let manifest;
let replacements;
const pngs = new Map();
try {
  if (!lstatSync(stock).isDirectory() || !lstatSync(join(stock, 'skill')).isDirectory()) throw Error('stock dir must contain skill-icons.json and skill/');
  if (!lstatSync(privateDir).isDirectory()) throw Error('private PNG dir must be a directory');
  if (existsSync(output)) throw Error('output dir already exists; choose a new path');
  const inside = (parent) => { const rel = relative(parent, output); return rel === '' || (!rel.startsWith(`..${sep}`) && rel !== '..' && !isAbsolute(rel)); };
  if (inside(stock) || inside(join(stock, 'skill'))) throw Error('output dir must not be inside stock dir or stock skill dir');
  manifest = readFileSync(manifestPath);
  if (hash(manifest) !== EXPECTED.manifest) throw Error('stock manifest SHA256 mismatch');
  const parsed = JSON.parse(manifest.toString('utf8'));
  replacements = Buffer.from(manifest);
  for (const entry of EXPECTED.entries) {
    const png = readFileSync(join(privateDir, entry.source));
    if (hash(png) !== entry.hash) throw Error(`${entry.source} SHA256 mismatch`);
    pngs.set(entry.source, png);
    if (!parsed.skills || parsed.skills[entry.id] !== entry.path) throw Error(`manifest mapping for id ${entry.id} does not match expected path`);
    const oldToken = Buffer.from(`${JSON.stringify(entry.id)}:${JSON.stringify(entry.path)}`);
    const at = replacements.indexOf(oldToken);
    if (at < 0 || replacements.indexOf(oldToken, at + oldToken.length) !== -1) throw Error(`manifest keyed path token for id ${entry.id} is missing or ambiguous`);
    const newToken = Buffer.from(`${JSON.stringify(entry.id)}:${JSON.stringify(entry.dest)}`);
    replacements = Buffer.concat([replacements.subarray(0, at), newToken, replacements.subarray(at + oldToken.length)]);
  }
  if (hash(replacements) !== EXPECTED.output) throw Error('rewritten manifest SHA256 mismatch');
} catch (error) {
  fail(error.message);
  process.exit();
}

try {
  mkdirSync(output);
  cpSync(join(stock, 'skill'), join(output, 'skill'), { recursive: true, errorOnExist: true, force: false });
  writeFileSync(join(output, 'skill-icons.json'), replacements, { flag: 'wx' });
  for (const entry of EXPECTED.entries) writeFileSync(join(output, entry.dest), pngs.get(entry.source), { flag: 'wx' });
  console.log(`Provisioned icons in ${output}`);
} catch (error) {
  fail(`provisioning failed: ${error.message}; partial output may remain at ${output}`);
}
