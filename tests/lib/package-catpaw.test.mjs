import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const CLI = join(ROOT, 'scripts', 'spec-superflow.mjs');
const run = (args, cwd) => spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });

test('CatPaw import folder retains the matching CLI and all six skills after relocation', t => {
  const temp = mkdtempSync(join(tmpdir(), 'ssf-catpaw-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const output = join(temp, 'spec-superflow');
  const packaged = run([CLI, 'package-catpaw', output], temp);
  assert.equal(packaged.status, 0, packaged.stderr);
  assert.match(readFileSync(join(output, 'SKILL.md'), 'utf8'), /^---\r?\nname: spec-superflow\r?\n/);
  const version = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
  assert.equal(JSON.parse(readFileSync(join(output, 'package.json'), 'utf8')).version, version);
  assert.deepEqual(readdirSync(join(output, 'skills')).sort(), readdirSync(join(ROOT, 'skills')).sort());
  assert.equal(existsSync(join(output, 'scripts', 'sdd-workspace')), false);
  assert.equal(existsSync(join(output, 'docs', 'reviews')), false);
  const entry = readFileSync(join(output, 'SKILL.md'), 'utf8');
  for (const skill of readdirSync(join(output, 'skills'))) {
    assert.ok(entry.includes('skills/' + skill + '/SKILL.md'));
    assert.equal(readFileSync(join(output, 'skills', skill, 'SKILL.md'), 'utf8'),
      readFileSync(join(ROOT, 'skills', skill, 'SKILL.md'), 'utf8'));
  }

  const imported = join(temp, 'imported skill');
  renameSync(output, imported);
  const runtime = join(imported, 'scripts', 'spec-superflow.mjs');
  assert.equal(run([runtime, '--version'], tmpdir()).stdout.trim(), version);
  const asset = run([runtime, 'runtime', 'asset', 'read', 'templates/architecture.md'], tmpdir());
  assert.equal(asset.status, 0, asset.stderr);
  assert.equal(asset.stdout, readFileSync(join(ROOT, 'templates', 'architecture.md'), 'utf8'));
  const v3 = join(temp, 'changes', 'v3-example');
  assert.equal(run([runtime, 'init', v3, '--tasks'], temp).status, 0);
  writeFileSync(join(v3, 'tasks.md'), '- [ ] verify');
  const resumed = run([runtime, 'resume', v3, '--json'], tmpdir());
  assert.equal(resumed.status, 0, resumed.stderr);
  assert.deepEqual(JSON.parse(resumed.stdout).tasks.open, ['verify']);
  assert.equal(run([runtime, 'runtime', 'asset', 'read', 'templates/v3.md'], tmpdir()).stdout,
    readFileSync(join(ROOT, 'templates', 'v3.md'), 'utf8'));
  assert.equal(existsSync(join(v3, '.spec-superflow.yaml')), false);
});

test('CatPaw packaging refuses to overwrite an existing directory', t => {
  const temp = mkdtempSync(join(tmpdir(), 'ssf-catpaw-existing-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const output = join(temp, 'spec-superflow');
  mkdirSync(output);
  writeFileSync(join(output, 'keep.txt'), 'keep');
  const result = run([CLI, 'package-catpaw', output], temp);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /exist|已存在/i);
  assert.deepEqual(readdirSync(output), ['keep.txt']);
});

test('CatPaw packaging requires an explicit output directory', () => {
  const result = run([CLI, 'package-catpaw'], tmpdir());
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Usage: ssf package-catpaw/);
});
