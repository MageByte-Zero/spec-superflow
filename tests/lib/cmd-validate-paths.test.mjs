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
  writeFileSync(join(dir, 'proposal.md'), '# 变更提案\n\n## 背景（Why）\n\nThis proposal is long enough to pass validation because it explains the user problem clearly.\n\n## 变更内容（What Changes）\n\n- Add validated behavior.\n\n## 范围（Scope）\n\n### 范围内（In Scope）\n\n- Canonical paths.\n\n### 范围外（Out of Scope）\n\n- Unrelated validation.\n\n## 影响与验证\n\n- Verification: validate commands.\n');
  writeFileSync(join(dir, 'design.md'), '# 技术设计\n\n## 受影响能力（Affected Capabilities）\n\n- `demo`\n\n## 已知事实与约束\n\n- Validation fixture.\n\n## 目标与非目标\n\n- 目标：keep paths canonical；非目标：change schema.\n\n## 决策（Decisions）\n\n### 决策：canonical specs\n\n- 选择：one canonical path.\n- 理由：single source.\n- 替代方案：flat files.\n- 后果：none.\n\n## 风险与验证\n\n- 风险 → 缓解 → tests\n');
  writeFileSync(join(dir, 'tasks.md'), '# 实现任务\n\n## 交付与证明\n\n| 批次 | 交付结果 | 依赖 | 证明 |\n|---|---|---|---|\n| 1 | Paths validated | 无 | tests |\n\n## 任务\n\n- [x] **1.1 Validate paths**：prove using tests\n');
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
    const dir = mkdtempSync(join(tempRoot, 'flat-'));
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

  it('ssf validate rejects a change with no specs/ directory', () => {
    const dir = mkdtempSync(join(tempRoot, 'missing-specs-cli-'));
    writeBaseChange(dir);

    const result = runNode([CLI, 'validate', dir]);
    assert.equal(result.exitCode, 1);
    assert.match(result.stdout + result.stderr, /No canonical spec files found/);
  });

  it('validate-artifacts rejects a change with no specs/ directory', () => {
    const dir = mkdtempSync(join(tempRoot, 'missing-specs-legacy-'));
    writeBaseChange(dir);

    const result = runNode([LEGACY, dir]);
    assert.equal(result.exitCode, 1);
    assert.match(result.stdout + result.stderr, /No canonical spec files found/);
  });

  it('ssf validate accepts canonical specs/<capability>/spec.md', () => {
    const dir = mkdtempSync(join(tempRoot, 'canonical-'));
    writeBaseChange(dir);
    mkdirSync(join(dir, 'specs', 'ui-theme'), { recursive: true });
    writeValidSpec(join(dir, 'specs', 'ui-theme', 'spec.md'));

    const result = runNode([CLI, 'validate', dir]);
    assert.equal(result.exitCode, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /specs\/ui-theme\/spec\.md/);
  });

  it('ssf validate rejects a MODIFIED delta whose standard-project baseline is missing', () => {
    const repo = mkdtempSync(join(tempRoot, 'missing-baseline-repo-'));
    const dir = join(repo, 'changes', 'missing-baseline');
    mkdirSync(join(dir, 'specs', 'ui-theme'), { recursive: true });
    writeBaseChange(dir);
    writeModifiedSpec(join(dir, 'specs', 'ui-theme', 'spec.md'));

    const result = runNode([CLI, 'validate', dir]);

    assert.equal(result.exitCode, 1, result.stdout + result.stderr);
    assert.match(result.stdout + result.stderr, /Cannot modify missing requirement 'Existing requirement'/);
  });

  it('ssf validate rejects nested spec.md even when a canonical spec is present', () => {
    const dir = mkdtempSync(join(tempRoot, 'nested-'));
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

    const result = runNode([CLI, 'sync', dir]);

    assert.equal(result.exitCode, 1, result.stdout + result.stderr);
    assert.match(result.stdout + result.stderr, /specs\/auth\/session\/spec\.md/);
    assert.equal(existsSync(join(repo, 'specs', 'auth', 'spec.md')), false);
  });

  it('ssf validate rejects planning artifacts that do not follow the bundled templates', () => {
    const dir = mkdtempSync(join(tempRoot, 'template-'));
    writeBaseChange(dir);
    mkdirSync(join(dir, 'specs', 'demo'), { recursive: true });
    writeValidSpec(join(dir, 'specs', 'demo', 'spec.md'));
    writeFileSync(join(dir, 'proposal.md'), '# proposal: demo\n\n## Why\n\nCopied from a historical change.\n\n## What Changes\n\n- Custom structure.\n');

    const result = runNode([CLI, 'validate', dir]);
    const output = result.stdout + result.stderr;

    assert.equal(result.exitCode, 1, output);
    assert.match(output, /proposal\.md \(template\)/);
    assert.match(output, /templates\/proposal\.md/);
    assert.match(output, /ssf runtime asset read/);
  });
});
