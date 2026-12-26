import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { readState } from '../../scripts/lib/state-loader.mjs';
import { readPlan } from '../../scripts/lib/execution-plan.mjs';

const CLI = join(process.cwd(), 'scripts', 'spec-superflow.mjs');

function setup(t) {
  const root = fs.mkdtempSync(join(tmpdir(), 'ssf-approval-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: 'pipe' }).trim();
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.test');
  fs.writeFileSync(join(root, 'seed.txt'), 'seed\n');
  git('add', '-A');
  git('commit', '-qm', 'base');
  const dir = join(root, 'changes', 'demo');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(join(dir, 'proposal.md'), '# 变更提案\n\n## 背景（Why）\n\nApproval gate regression coverage.\n\n## 变更内容（What Changes）\n\n- Require a recorded user approval.\n\n## 范围（Scope）\n\n### 范围内（In Scope）\n\n- Planned approval receipt.\n\n### 范围外（Out of Scope）\n\n- Unrelated workflow changes.\n\n## 影响与验证\n\n- Verification: planned approval tests.\n');
  fs.mkdirSync(join(dir, 'specs', 'demo'), { recursive: true });
  fs.writeFileSync(join(dir, 'design.md'), '# 技术设计\n\n## 受影响能力（Affected Capabilities）\n\n- `demo`\n\n## 已知事实与约束\n\n- Regression fixture.\n\n## 目标与非目标\n\n- 目标：require recorded approval；非目标：不改变执行流程。\n\n## 决策（Decisions）\n\n### 决策：recorded approval\n\n- 选择：hash-bound receipt.\n- 理由：regression fixture.\n- 替代方案：none.\n- 后果：none.\n\n## 风险与验证\n\n- 风险 → 缓解 → tests\n');
  fs.writeFileSync(join(dir, 'specs', 'demo', 'spec.md'), '# Spec\n\n## ADDED Requirements\n\n### Requirement: demo\n\nThe system SHALL demo.\n\n#### Scenario: demo\n\n- **WHEN** a\n- **THEN** b\n');
  fs.writeFileSync(join(dir, 'tasks.md'), '# 实现任务\n\n## 交付与证明\n\n| 批次 | 交付结果 | 依赖 | 证明 |\n|---|---|---|---|\n| 1 | Gate enforced | 无 | tests |\n\n## 任务\n\n- [ ] **1.1 Implement the gate**：prove using tests\n');
  const cli = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
  const pendingPath = join(dir, '.superpowers', 'sdd', 'approval-pending.json');
  const approvalPath = join(dir, '.superpowers', 'sdd', 'approval.json');
  const request = () => cli('workflow', 'start', dir, '--path', 'planned', '--json');
  const pending = () => JSON.parse(fs.readFileSync(pendingPath, 'utf8'));
  const approve = (quote = 'User approved this plan') => {
    const record = pending();
    return cli('workflow', 'approve', dir,
      '--proposal-hash', record.proposal_sha256,
      '--token', record.token,
      '--approval-quote', quote, '--json');
  };
  const start = (...extra) => cli('workflow', 'start', dir, '--path', 'planned',
    '--confirm', '--reason', 'User approved this plan', ...extra);
  const show = () => JSON.parse(cli('workflow', 'show', dir, '--json').stdout);
  return { root, dir, git, cli, request, pending, approve, start, show, pendingPath, approvalPath };
}

test('planned start without approval stays exploring and only registers a pending request', t => {
  const f = setup(t);
  const first = f.start('--json');
  assert.notEqual(first.status, 0);
  const output = JSON.parse(first.stdout);
  assert.equal(output.approval_required, true);
  assert.equal(output.approval_status, 'missing');
  assert.match(output.message, /workflow approve/);
  assert.doesNotMatch(output.message, /do not ask again/i);
  assert.equal(fs.existsSync(join(f.dir, '.spec-superflow.yaml')), false);
  assert.equal(readPlan(f.dir), null);
  const pending = f.pending();
  assert.match(pending.proposal_sha256, /^sha256:[0-9a-f]{64}$/);
  assert.match(pending.artifacts_hash, /^sha256:[0-9a-f]{64}$/);
  assert.match(pending.token, /^[0-9a-f]{32}$/);
  // Retrying the same plan reuses the same request so the user sees one stable token.
  assert.notEqual(f.request().status, 0);
  assert.equal(f.pending().token, pending.token);
});

test('approve rejects a wrong token, a wrong proposal hash or a missing quote without writing a receipt', t => {
  const f = setup(t);
  assert.notEqual(f.request().status, 0);
  const record = f.pending();
  const wrongToken = f.cli('workflow', 'approve', f.dir, '--proposal-hash', record.proposal_sha256,
    '--token', 'f'.repeat(32), '--approval-quote', 'User approved', '--json');
  assert.notEqual(wrongToken.status, 0);
  const wrongHash = f.cli('workflow', 'approve', f.dir, '--proposal-hash', `sha256:${'0'.repeat(64)}`,
    '--token', record.token, '--approval-quote', 'User approved', '--json');
  assert.notEqual(wrongHash.status, 0);
  const missingQuote = f.cli('workflow', 'approve', f.dir, '--proposal-hash', record.proposal_sha256,
    '--token', record.token, '--json');
  assert.notEqual(missingQuote.status, 0);
  assert.equal(fs.existsSync(f.approvalPath), false);
  assert.equal(readState(f.dir).state, 'exploring');
});

test('a recorded user approval is bound to the plan and enters executing', t => {
  const f = setup(t);
  assert.notEqual(f.request().status, 0);
  const approved = f.approve();
  assert.equal(approved.status, 0, approved.stderr);
  assert.equal(fs.existsSync(f.pendingPath), false);
  assert.equal(fs.existsSync(f.approvalPath), true);
  const started = f.start('--json');
  assert.equal(started.status, 0, started.stderr);
  assert.equal(readState(f.dir).state, 'executing');
  assert.equal(readPlan(f.dir).revision, 1);
  const shown = f.show();
  assert.equal(shown.approval.status, 'valid');
  assert.equal(shown.approval.approval_quote, 'User approved this plan');
  assert.match(shown.approval.proposal_sha256, /^sha256:[0-9a-f]{64}$/);
  assert.match(shown.approval.approved_at, /^\d{4}-\d{2}-\d{2}T/);
});

test('editing the proposal after approval invalidates it and requires a fresh approval', t => {
  const f = setup(t);
  assert.notEqual(f.request().status, 0);
  assert.equal(f.approve().status, 0);
  assert.equal(f.start().status, 0);
  const firstPlan = readPlan(f.dir);

  fs.appendFileSync(join(f.dir, 'proposal.md'), '\nNew requested behavior\n');
  const stale = f.start('--json');
  assert.notEqual(stale.status, 0);
  assert.equal(JSON.parse(stale.stdout).approval_status, 'stale');
  assert.equal(f.show().approval.status, 'stale');
  const pending = f.pending();
  assert.notEqual(pending.token, undefined);
  assert.equal(readPlan(f.dir).revision, firstPlan.revision, 'the stale plan was not replaced');

  assert.equal(f.approve().status, 0);
  assert.equal(f.start().status, 0);
  assert.equal(readPlan(f.dir).revision, firstPlan.revision + 1);
});

test('editing tasks after approval also invalidates the receipt', t => {
  const f = setup(t);
  assert.notEqual(f.request().status, 0);
  assert.equal(f.approve().status, 0);
  assert.equal(f.start().status, 0);
  fs.appendFileSync(join(f.dir, 'tasks.md'), '- [ ] 2 Another task\n');
  const stale = f.start('--json');
  assert.notEqual(stale.status, 0);
  assert.equal(JSON.parse(stale.stdout).approval_status, 'stale');
});

test('a tampered approval receipt is rejected instead of being trusted', t => {
  const f = setup(t);
  assert.notEqual(f.request().status, 0);
  assert.equal(f.approve().status, 0);
  const receipt = JSON.parse(fs.readFileSync(f.approvalPath, 'utf8'));
  receipt.approval_quote = 'forged quote';
  fs.writeFileSync(f.approvalPath, JSON.stringify(receipt, null, 2));
  const result = f.start('--json');
  assert.notEqual(result.status, 0);
  assert.equal(JSON.parse(result.stdout).approval_status, 'invalid');
});

test('an already executing planned change stays idempotent but a missing plan still fails closed', t => {
  const f = setup(t);
  assert.notEqual(f.request().status, 0);
  assert.equal(f.approve().status, 0);
  assert.equal(f.start().status, 0);
  const plan = readPlan(f.dir);
  assert.equal(f.start().status, 0);
  assert.deepEqual(readPlan(f.dir), plan);
  fs.rmSync(join(f.dir, '.superpowers', 'sdd', 'execution-plan.json'));
  assert.notEqual(f.start().status, 0);
  assert.equal(readState(f.dir).state, 'executing');
});

test('planned start rejects a proposal-only plan before writing a pending request', t => {
  const f = setup(t);
  fs.rmSync(join(f.dir, 'design.md'));
  fs.rmSync(join(f.dir, 'specs'), { recursive: true, force: true });
  const result = f.request();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /design\.md/);
  assert.match(result.stderr, /--minimal-plan/);
  assert.equal(fs.existsSync(f.pendingPath), false);
});

test('planned start rejects non-template planning artifacts before creating a pending request', t => {
  const f = setup(t);
  fs.writeFileSync(join(f.dir, 'proposal.md'), '# proposal: demo\n\n## Why\n\nCopied from a historical change.\n\n## What Changes\n\n- Non-template structure.\n');
  const result = f.request();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /templates\/proposal\.md/);
  assert.match(result.stderr, /ssf runtime asset read/);
  assert.equal(fs.existsSync(f.pendingPath), false);
});

test('the approval request names every artifact and its hash', t => {
  const f = setup(t);
  const result = f.request();
  assert.notEqual(result.status, 0);
  const output = JSON.parse(result.stdout);
  assert.equal(output.minimal_plan, false);
  assert.deepEqual(output.artifacts.map(artifact => artifact.path), [
    'proposal.md', 'design.md', 'specs/demo/spec.md', 'tasks.md',
  ]);
  for (const artifact of output.artifacts) assert.match(artifact.sha256, /^sha256:[0-9a-f]{64}$/);
  assert.match(output.message, /design\.md/);
  assert.match(output.message, /specs\/demo\/spec\.md/);
  assert.match(output.message, /tasks\.md/);
  assert.match(output.message, /Artifacts sha256:/);
  assert.match(output.message, /artifact paths and hashes/i);
  assert.match(output.message, /3-5 line summary/i);
  assert.match(output.message, /full contents only if the user asks/i);
  assert.doesNotMatch(output.message, /Show every artifact/);
});

test('minimal plan requires a description and records the opt-out', t => {
  const f = setup(t);
  fs.rmSync(join(f.dir, 'design.md'));
  fs.rmSync(join(f.dir, 'specs'), { recursive: true, force: true });
  const empty = f.cli('workflow', 'start', f.dir, '--path', 'planned', '--minimal-plan', '   ', '--json');
  assert.notEqual(empty.status, 0);
  assert.equal(fs.existsSync(f.pendingPath), false);
  const result = f.cli('workflow', 'start', f.dir, '--path', 'planned',
    '--minimal-plan', 'docs-only wording fix', '--json');
  assert.notEqual(result.status, 0);
  const output = JSON.parse(result.stdout);
  assert.equal(output.minimal_plan, true);
  assert.equal(output.minimal_plan_description, 'docs-only wording fix');
  assert.equal(f.pending().minimal_plan, true);
  assert.equal(f.pending().minimal_plan_description, 'docs-only wording fix');
  assert.equal(f.approve().status, 0);
  assert.equal(f.start().status, 0);
  const shown = f.show();
  assert.equal(shown.approval.status, 'valid');
  assert.equal(shown.approval.minimal_plan, true);
  assert.equal(shown.approval.minimal_plan_description, 'docs-only wording fix');
});

test('approve rejects an artifacts hash that differs from the request', t => {
  const f = setup(t);
  assert.notEqual(f.request().status, 0);
  const record = f.pending();
  const result = f.cli('workflow', 'approve', f.dir,
    '--proposal-hash', record.proposal_sha256,
    '--artifacts-hash', `sha256:${'0'.repeat(64)}`,
    '--token', record.token, '--approval-quote', 'Approved', '--json');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /--artifacts-hash/);
  assert.equal(fs.existsSync(f.approvalPath), false);
});

test('a declared capability without its spec is rejected', t => {
  const f = setup(t);
  fs.writeFileSync(join(f.dir, 'design.md'),
    '# 技术设计\n\n## 受影响能力（Affected Capabilities）\n\n- `demo`\n- `other`\n\n## 已知事实与约束\n\n- Fixture.\n\n## 目标与非目标\n\n- 目标/非目标 fixture.\n\n## 决策（Decisions）\n\n### 决策：fixture\n\n- 选择：fixture.\n\n## 风险与验证\n\n- 风险 → 缓解 → tests\n');
  const result = f.request();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /specs\/other\/spec\.md/);
  assert.equal(fs.existsSync(f.pendingPath), false);
});

test('an undeclared spec directory is rejected', t => {
  const f = setup(t);
  fs.mkdirSync(join(f.dir, 'specs', 'extra'), { recursive: true });
  fs.writeFileSync(join(f.dir, 'specs', 'extra', 'spec.md'), '# Spec\n');
  const result = f.request();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /specs\/extra\/spec\.md is not declared/);
  assert.equal(fs.existsSync(f.pendingPath), false);
});

test('moving an approved spec to another capability directory invalidates approval', t => {
  const f = setup(t);
  assert.notEqual(f.request().status, 0);
  assert.equal(f.approve().status, 0);
  assert.equal(f.start().status, 0);
  fs.mkdirSync(join(f.dir, 'specs', 'other'), { recursive: true });
  fs.renameSync(join(f.dir, 'specs', 'demo', 'spec.md'), join(f.dir, 'specs', 'other', 'spec.md'));
  assert.equal(f.show().approval.status, 'stale');
  const result = f.start('--json');
  assert.notEqual(result.status, 0);
  assert.equal(readState(f.dir).state, 'executing');
});

test('execution resync does not renew a stale approval', t => {
  const f = setup(t);
  assert.notEqual(f.request().status, 0);
  assert.equal(f.approve().status, 0);
  assert.equal(f.start().status, 0);
  fs.appendFileSync(join(f.dir, 'proposal.md'), '\nNew requested behavior\n');
  const stale = f.start('--json');
  assert.notEqual(stale.status, 0);
  assert.equal(JSON.parse(stale.stdout).approval_status, 'stale');
  const resync = f.cli('execution', 'resync', f.dir, '--confirm', '--reason', 'nonsemantic correction', '--json');
  assert.equal(resync.status, 0, resync.stderr);
  const after = f.start('--json');
  assert.notEqual(after.status, 0);
  assert.equal(f.show().approval.status, 'stale');
});

test('a valid approval enters executing without a second confirmation', t => {
  const f = setup(t);
  assert.notEqual(f.request().status, 0);
  assert.equal(f.approve().status, 0);
  const started = f.cli('workflow', 'start', f.dir, '--path', 'planned', '--json');
  assert.equal(started.status, 0, started.stderr);
  assert.equal(readState(f.dir).state, 'executing');
  assert.equal(readPlan(f.dir).rationale, 'User approved this plan');
});

test('an executing plan missing its receipt requires re-registration and reapproval', t => {
  const f = setup(t);
  assert.notEqual(f.request().status, 0);
  assert.equal(f.approve().status, 0);
  assert.equal(f.start().status, 0);
  fs.rmSync(f.approvalPath);

  const completed = f.cli('workflow', 'complete', f.dir, '--verification-command', 'node -e "process.exit(0)"', '--json');
  assert.notEqual(completed.status, 0);
  assert.match(completed.stderr, /approval is missing/i);
  assert.equal(readState(f.dir).state, 'executing');

  const retry = f.cli('workflow', 'start', f.dir, '--path', 'planned', '--json');
  assert.notEqual(retry.status, 0);
  const output = JSON.parse(retry.stdout);
  assert.equal(output.approval_required, true);
  assert.equal(output.approval_status, 'missing');
  assert.equal(fs.existsSync(f.pendingPath), true);
  assert.equal(readState(f.dir).state, 'executing');
});
