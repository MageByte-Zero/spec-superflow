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
  fs.writeFileSync(join(dir, 'proposal.md'), '# Proposal\n\n## Why\n\nApproval gate regression coverage.\n\n## What Changes\n\n- Require a recorded user approval.\n');
  fs.writeFileSync(join(dir, 'tasks.md'), '# Tasks\n\n- [ ] 1 Implement the gate; prove using tests\n');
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
