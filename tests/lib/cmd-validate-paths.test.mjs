import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const CLI = join(process.cwd(), 'scripts/spec-superflow.mjs');
const LEGACY = join(process.cwd(), 'scripts/validate-artifacts');
let tempRoot;

function runNode(args) {
  try {
    const stdout = execFileSync(process.execPath, args, { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'pipe'] });
    return { exitCode: 0, stdout, stderr: '' };
  } catch (err) {
    return { exitCode: err.status || 1, stdout: err.stdout?.toString() || '', stderr: err.stderr?.toString() || err.message };
  }
}

function writeBaseChange(dir) {
  if (dir.split(/[\\/]/).at(-2) === 'changes') {
    execFileSync(process.execPath, [CLI, 'init', dir]);
    writeFileSync(join(dir, 'spec.md'), '# Acceptance');
  }
}

function writeValidSpec(file) {
  writeFileSync(file, '## ADDED Requirements\n\n### Requirement: Canonical path\n\nThe system SHALL validate canonical specs.\n\n#### Scenario: Valid spec\n- **WHEN** validation runs\n- **THEN** the spec is checked');
}

function writeModifiedSpec(file, name = 'Existing requirement') {
  writeFileSync(file, `## MODIFIED Requirements\n\n### Requirement: ${name}\n\nThe system SHALL validate the published baseline.\n\n#### Scenario: Existing baseline\n- **WHEN** validation runs\n- **THEN** the requirement is present`);
}

describe('validate commands: spec paths', () => {
  before(() => {
    tempRoot = mkdtempSync(join(tmpdir(), 'ssf-validate-paths-'));
  });

  after(() => {
    if (tempRoot) rmSync(tempRoot, { recursive: true, force: true });
  });

  it('validate-artifacts uses the bundled add-dark-mode example by default', () => {
    const result = runNode([LEGACY]);
    assert.equal(result.exitCode, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Change: add-dark-mode/);
    assert.match(result.stdout, /All artifacts validated successfully/);
  });

  it('ssf validate rejects flat specs/<capability>.md', () => {
    const dir = join(mkdtempSync(join(tempRoot, 'flat-')), 'changes', 'demo');
    writeBaseChange(dir);
    mkdirSync(join(dir, 'specs'), { recursive: true });
    writeValidSpec(join(dir, 'specs', 'ui-theme.md'));

    const result = runNode([CLI, 'validate', dir]);
    assert.equal(result.exitCode, 1);
    assert.match(result.stdout + result.stderr, /Invalid spec path: specs\/ui-theme\.md/);
    assert.match(result.stdout + result.stderr, /specs\/ui-theme\/spec\.md/);
  });

  it('validate-artifacts rejects specs/ with no canonical spec.md', () => {
    const dir = mkdtempSync(join(tempRoot, 'empty-specs-'));
    writeBaseChange(dir);
    mkdirSync(join(dir, 'specs'), { recursive: true });

    const result = runNode([LEGACY, dir]);
    assert.equal(result.exitCode, 1);
    assert.match(result.stdout + result.stderr, /No canonical spec files found/);
  });

  it('ssf validate accepts a standalone Spec', () => {
    const dir = join(mkdtempSync(join(tempRoot, 'missing-specs-cli-')), 'changes', 'demo');
    writeBaseChange(dir);

    const result = runNode([CLI, 'validate', dir]);
    assert.equal(result.exitCode, 0);
    assert.match(result.stdout + result.stderr, /Valid structure/);
  });

  it('validate-artifacts rejects a change with no specs/ directory', () => {
    const dir = mkdtempSync(join(tempRoot, 'missing-specs-legacy-'));
    writeBaseChange(dir);

    const result = runNode([LEGACY, dir]);
    assert.equal(result.exitCode, 1);
    assert.match(result.stdout + result.stderr, /No canonical spec files found/);
  });

  it('ssf validate accepts canonical specs/<capability>/spec.md', () => {
    const dir = join(mkdtempSync(join(tempRoot, 'canonical-')), 'changes', 'demo');
    writeBaseChange(dir);
    mkdirSync(join(dir, 'specs', 'ui-theme'), { recursive: true });
    writeValidSpec(join(dir, 'specs', 'ui-theme', 'spec.md'));

    const result = runNode([CLI, 'validate', dir]);
    assert.equal(result.exitCode, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /specs\/ui-theme\/spec\.md/);
  });

  it('local validation accepts valid MODIFIED syntax, preview rejects a missing baseline', () => {
    const repo = mkdtempSync(join(tempRoot, 'missing-baseline-repo-'));
    const dir = join(repo, 'changes', 'missing-baseline');
    writeBaseChange(dir);
    mkdirSync(join(dir, 'specs', 'ui-theme'), { recursive: true });
    writeModifiedSpec(join(dir, 'specs', 'ui-theme', 'spec.md'));

    assert.equal(runNode([CLI, 'validate', dir]).exitCode, 0);
    const result = runNode([CLI, 'sync', dir, '--preview']);
    assert.equal(result.exitCode, 1, result.stdout + result.stderr);
    assert.match(result.stdout + result.stderr, /Cannot modify missing requirement 'Existing requirement'/);
  });

  it('ssf validate rejects nested spec.md even when a canonical spec is present', () => {
    const dir = join(mkdtempSync(join(tempRoot, 'nested-')), 'changes', 'demo');
    writeBaseChange(dir);
    mkdirSync(join(dir, 'specs', 'auth', 'session'), { recursive: true });
    writeValidSpec(join(dir, 'specs', 'auth', 'spec.md'));
    writeValidSpec(join(dir, 'specs', 'auth', 'session', 'spec.md'));

    const result = runNode([CLI, 'validate', dir]);

    assert.equal(result.exitCode, 1, result.stdout + result.stderr);
    assert.match(result.stdout + result.stderr, /specs\/auth\/session\/spec\.md/);
  });

  it('ssf sync rejects the same nested layout before publishing the canonical spec', () => {
    const repo = mkdtempSync(join(tempRoot, 'nested-sync-repo-'));
    const dir = join(repo, 'changes', 'nested');
    mkdirSync(dir, { recursive: true });
    writeBaseChange(dir);
    mkdirSync(join(dir, 'specs', 'auth', 'session'), { recursive: true });
    writeValidSpec(join(dir, 'specs', 'auth', 'spec.md'));
    writeValidSpec(join(dir, 'specs', 'auth', 'session', 'spec.md'));

    const result = runNode([CLI, 'sync', dir, '--preview']);

    assert.equal(result.exitCode, 1, result.stdout + result.stderr);
    assert.match(result.stdout + result.stderr, /specs\/auth\/session\/spec\.md/);
    assert.equal(existsSync(join(repo, 'specs', 'auth', 'spec.md')), false);
  });

});
