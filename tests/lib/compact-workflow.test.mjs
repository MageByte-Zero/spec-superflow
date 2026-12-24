import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync, execFileSync } from 'node:child_process';
import { readState, writeState } from '../../scripts/lib/state-loader.mjs';
import { readPlan, validatePlan, recordReview, describeReviews } from '../../scripts/lib/execution-plan.mjs';
import { createRecoverySummary } from '../../scripts/lib/change-recovery.mjs';

const LEGACY_FIXTURE = join(process.cwd(), 'tests', 'fixtures', 'legacy-planned-v2');

function readLegacyFixture(name) {
  // The captured fb5d4d5 digest is over LF bytes; Windows checkouts may turn
  // fixture text into CRLF, so normalize before replaying it.
  return fs.readFileSync(join(LEGACY_FIXTURE, name), 'utf8').replace(/\r\n/g, '\n');
}

function installLegacyPlan(f) {
  fs.writeFileSync(join(f.dir, 'proposal.md'), readLegacyFixture('proposal.md'));
  fs.writeFileSync(join(f.dir, 'tasks.md'), readLegacyFixture('tasks.md'));
  fs.mkdirSync(join(f.dir, '.superpowers', 'sdd'), { recursive: true });
  fs.writeFileSync(
    join(f.dir, '.superpowers', 'sdd', 'execution-plan.json'),
    readLegacyFixture('execution-plan.json'),
  );
  const state = readLegacyFixture('state.yaml')
    .replace(/^review_base:.*$/m, `review_base: ${f.base}`)
    .replace(/^target_branch:.*$/m, 'target_branch: feature');
  fs.writeFileSync(join(f.dir, '.spec-superflow.yaml'), state);
}

function setup(t) {
  const root = fs.mkdtempSync(join(tmpdir(), 'ssf-compact-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: 'pipe' }).trim();
  git('init', '-b', 'main'); git('config', 'user.name', 'Test'); git('config', 'user.email', 'test@example.test');
  fs.writeFileSync(join(root, '.gitignore'), 'changes/\n'); git('add', '.'); git('commit', '-qm', 'base');
  const base = git('rev-parse', 'HEAD'); git('switch', '-c', 'feature');
  const dir = join(root, 'changes/demo'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(join(dir, 'proposal.md'), '# 变更提案\n\n## 背景（Why）\n\nCompact workflow fixture.\n\n## 变更内容（What Changes）\n\n- Deliver a working addition.\n\n## 范围（Scope）\n\n### 范围内（In Scope）\n\n- Requested scope.\n\n### 范围外（Out of Scope）\n\n- Unrelated work.\n\n## 影响与验证\n\n- Verification: tests.\n');
  fs.writeFileSync(join(dir, 'tasks.md'), '# 实现任务\n\n## 交付与证明\n\n| 批次 | 交付结果 | 依赖 | 证明 |\n|---|---|---|---|\n| 1 | Behavior added | 无 | tests |\n\n## 任务\n\n- [ ] **1.1 Add behavior**：prove using tests\n');
  const cli = (...args) => spawnSync(process.execPath, ['scripts/spec-superflow.mjs', ...args], { encoding: 'utf8' });
  const pendingPath = join(dir, '.superpowers', 'sdd', 'approval-pending.json');
  const approve = () => {
    const pending = JSON.parse(fs.readFileSync(pendingPath, 'utf8'));
    return cli('workflow', 'approve', dir, '--proposal-hash', pending.proposal_sha256,
      '--token', pending.token, '--approval-quote', 'User approved this plan');
  };
  const start = (...args) => {
    // Register the plan and record the user's approval before entering executing.
    cli('workflow', 'start', dir, '--path', 'planned', '--minimal-plan', 'compact workflow regression fixture');
    if (fs.existsSync(pendingPath)) approve();
    return cli('workflow', 'start', dir, '--path', 'planned', '--confirm', '--reason', 'User approved this plan', ...args);
  };
  const commit = body => { fs.writeFileSync(join(root, 'code.txt'), body); git('add', 'code.txt'); git('commit', '-qm', body); return git('rev-parse', 'HEAD'); };
  return { root, dir, git, base, cli, start, commit };
}

test('planned start is one operation without contract or recommendation, and retry is idempotent', t => {
  const f = setup(t), result = f.start();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readState(f.dir).state, 'executing');
  const plan = readPlan(f.dir);
  assert.equal(plan.mode, 'inline'); assert.equal(plan.review_policy, 'final');
  assert.equal(plan.recommendation_receipt, undefined);
  assert.equal(fs.existsSync(join(f.dir, 'execution-contract.md')), false);
  assert.equal(validatePlan(f.dir, plan).valid, true);
  assert.equal(f.start().status, 0);
  assert.deepEqual(readPlan(f.dir), plan);
  const state = readState(f.dir); state.execution_mode = 'stale-cache'; state.execution_plan_hash = 'old'; writeState(f.dir, state);
  assert.equal(validatePlan(f.dir, plan).valid, true, 'derived state must not veto authoritative plan');
});

test('planned start needs one real approval and refuses missing tasks without partial state', t => {
  const f = setup(t);
  assert.notEqual(f.cli('workflow', 'start', f.dir, '--path', 'planned').status, 0);
  fs.rmSync(join(f.dir, 'tasks.md'));
  assert.notEqual(f.start().status, 0);
  assert.equal(fs.existsSync(join(f.dir, '.spec-superflow.yaml')), false);
});

test('direct start requires no planning pack or recommendation questionnaire', t => {
  const f = setup(t); fs.rmSync(join(f.dir, 'tasks.md')); fs.rmSync(join(f.dir, 'proposal.md'));
  const result = f.cli('workflow', 'start', f.dir, '--path', 'direct', '--scope', 'Fix the requested typo');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readState(f.dir).state, 'executing'); assert.equal(readPlan(f.dir), null);
  const complete = f.cli('workflow', 'complete', f.dir, '--verification-command', 'node -e "process.exit(0)"');
  assert.equal(complete.status, 0, complete.stderr);
  assert.equal(createRecoverySummary(f.dir).continuation.kind, 'terminal');
});

test('failure stays in execution; human accepted risk closes honestly without forging a pass', t => {
  const f = setup(t); assert.equal(f.start().status, 0);
  const result = f.cli('workflow', 'complete', f.dir, '--verification-command', 'node -e "process.exit(1)"');
  assert.notEqual(result.status, 0); assert.equal(readState(f.dir).state, 'executing');
  assert.match(readState(f.dir).test_result, /^fail/);
  assert.equal(createRecoverySummary(f.dir).next_action.skill, 'bug-investigator');
  assert.notEqual(f.cli('workflow', 'complete', f.dir, '--accept-risk', '--reason', 'Known issue').status, 0);
  const accepted = f.cli('workflow', 'complete', f.dir, '--accept-risk', '--confirm', '--reason', 'User accepts unfinished task and failed verification');
  assert.equal(accepted.status, 0, accepted.stderr);
  assert.equal(readState(f.dir).completion_outcome, 'accepted-risk');
  assert.match(readState(f.dir).test_result, /^fail/);
  assert.equal(createRecoverySummary(f.dir).continuation.kind, 'terminal');
  assert.notEqual(f.cli('finish', f.dir).status, 0);
});

test('planned completion requires current tasks, review and passing verification', t => {
  const f = setup(t); assert.equal(f.start().status, 0);
  const head = f.commit('implementation');
  const verify = () => f.cli('workflow', 'complete', f.dir, '--verification-command', 'node -e "process.exit(0)"');
  assert.notEqual(verify().status, 0);
  fs.writeFileSync(join(f.dir, 'tasks.md'), '# 实现任务\n\n## 交付与证明\n\n| 批次 | 交付结果 | 依赖 | 证明 |\n|---|---|---|---|\n| 1 | Behavior added | 无 | tests |\n\n## 任务\n\n- [x] **1.1 Add behavior**：prove using tests\n');
  assert.notEqual(verify().status, 0);
  const report = join(f.dir, '.superpowers/sdd/reviews/final.md'); fs.writeFileSync(report, 'Scope and implementation reviewed.');
  recordReview(f.dir, 'final', { status: 'pass', base: f.base, head, report });
  assert.equal(verify().status, 0);
  assert.equal(readState(f.dir).completion_outcome, 'verified');
});

test('scope changes require reapproval; same-input retry never resets failed review history', t => {
  const f = setup(t); assert.equal(f.start().status, 0);
  const plan = readPlan(f.dir);
  fs.appendFileSync(join(f.dir, 'proposal.md'), '\nNew requested behavior\n');
  assert.equal(validatePlan(f.dir, plan).valid, false);
  assert.notEqual(f.cli('workflow', 'start', f.dir, '--path', 'planned').status, 0);
  assert.equal(f.start().status, 0);
  assert.equal(readPlan(f.dir).revision, plan.revision + 1);
});

test('scope change plus resync still blocks completion until the plan is reapproved', t => {
  const f = setup(t); assert.equal(f.start().status, 0);
  const firstPlan = readPlan(f.dir);
  fs.appendFileSync(join(f.dir, 'proposal.md'), '\nNew requested behavior\n');
  const resync = f.cli('execution', 'resync', f.dir, '--confirm', '--reason', 'nonsemantic correction', '--json');
  assert.equal(resync.status, 0, resync.stderr);
  assert.equal(JSON.parse(f.cli('workflow', 'show', f.dir, '--json').stdout).approval.status, 'stale');

  const head = f.commit('implementation');
  fs.writeFileSync(join(f.dir, 'tasks.md'), fs.readFileSync(join(f.dir, 'tasks.md'), 'utf8')
    .replace('- [ ] **1.1 Add behavior**', '- [x] **1.1 Add behavior**'));
  const report = join(f.dir, '.superpowers/sdd/reviews/final.md');
  fs.mkdirSync(join(f.dir, '.superpowers/sdd/reviews'), { recursive: true });
  fs.writeFileSync(report, 'Reviewed');
  recordReview(f.dir, 'final', { status: 'pass', base: f.base, head, report });

  // Do not rerun start after resync: completion itself must refuse stale approval.
  const verify = () => f.cli('workflow', 'complete', f.dir, '--verification-command', 'node -e "process.exit(0)"', '--json');
  const blocked = verify();
  assert.notEqual(blocked.status, 0);
  assert.match(blocked.stderr, /approval is stale/i);
  assert.equal(readState(f.dir).state, 'executing');
  assert.equal(readState(f.dir).completion_outcome, null);
  assert.equal(readState(f.dir).test_result, null);
  const accepted = f.cli('workflow', 'complete', f.dir, '--accept-risk', '--confirm', '--reason', 'Known issue');
  assert.notEqual(accepted.status, 0);
  assert.match(accepted.stderr, /approval is stale/i);
  assert.equal(readState(f.dir).state, 'executing');
  assert.equal(readState(f.dir).completion_outcome, null);

  assert.equal(f.start().status, 0);
  assert.equal(JSON.parse(f.cli('workflow', 'show', f.dir, '--json').stdout).approval.status, 'valid');
  const completed = verify();
  assert.equal(completed.status, 0, completed.stderr);
  assert.equal(JSON.parse(completed.stdout).outcome, 'verified');
  assert.equal(readState(f.dir).completion_outcome, 'verified');
  assert.equal(readPlan(f.dir).revision, firstPlan.revision);
});

test('upgrade keeps unchanged pre-upgrade plans executable with their approval and review history', t => {
  const f = setup(t);
  installLegacyPlan(f);
  const planPath = join(f.dir, '.superpowers/sdd/execution-plan.json');
  const statePath = join(f.dir, '.spec-superflow.yaml');
  const planBefore = fs.readFileSync(planPath, 'utf8');
  const stateBefore = fs.readFileSync(statePath, 'utf8');
  assert.equal(JSON.parse(planBefore).artifacts_hash, 'sha256:3238d63eaf641fdca1866b42f48df582961e945159dbd029cf8c4b4b9aa91fa3');

  const notStale = f.cli('execution', 'resync', f.dir, '--confirm', '--reason', 'nonsemantic correction', '--json');
  assert.notEqual(notStale.status, 0);
  assert.match(notStale.stderr, /not stale/i);

  const head = f.commit('implementation');
  const report = join(f.dir, '.superpowers/sdd/reviews/final.md');
  fs.mkdirSync(join(f.dir, '.superpowers/sdd/reviews'), { recursive: true });
  fs.writeFileSync(report, 'Reviewed before upgrade');
  recordReview(f.dir, 'final', { status: 'pass', base: f.base, head, report });
  assert.equal(describeReviews(f.dir)[0].receipt.status, 'pass');

  const started = f.cli('workflow', 'start', f.dir, '--path', 'planned', '--confirm', '--reason', 'approved', '--json');
  assert.equal(started.status, 0, started.stderr);
  assert.equal(readState(f.dir).state, 'executing');
  assert.equal(readState(f.dir).review_base, f.base);
  assert.equal(fs.readFileSync(planPath, 'utf8'), planBefore, 'legacy plan must not be rewritten');
  assert.equal(fs.readFileSync(statePath, 'utf8'), stateBefore, 'legacy state must not be rewritten');
  assert.equal(fs.existsSync(join(f.dir, '.superpowers/sdd/approval.json')), false);
  assert.equal(fs.existsSync(join(f.dir, '.superpowers/sdd/approval-pending.json')), false);
  assert.equal(describeReviews(f.dir)[0].receipt.status, 'pass');

  fs.writeFileSync(join(f.dir, 'tasks.md'), fs.readFileSync(join(f.dir, 'tasks.md'), 'utf8')
    .replace('- [ ] **1.1 Add behavior**', '- [x] **1.1 Add behavior**'));
  const completed = f.cli('workflow', 'complete', f.dir, '--verification-command', 'node -e "process.exit(0)"', '--json');
  assert.equal(completed.status, 0, completed.stderr);
  assert.equal(JSON.parse(completed.stdout).outcome, 'verified');
  assert.equal(readState(f.dir).completion_outcome, 'verified');
  assert.equal(fs.readFileSync(planPath, 'utf8'), planBefore);
});

test('a scope change to a pre-upgrade plan still requires fresh approval before completion', t => {
  const f = setup(t);
  installLegacyPlan(f);
  fs.appendFileSync(join(f.dir, 'proposal.md'), '\nNew requested behavior\n');
  const started = f.cli('workflow', 'start', f.dir, '--path', 'planned', '--minimal-plan', 'legacy plan scope change', '--json');
  assert.notEqual(started.status, 0);
  assert.equal(JSON.parse(started.stdout).approval_required, true);
  assert.equal(readState(f.dir).state, 'executing');
  assert.equal(fs.existsSync(join(f.dir, '.superpowers/sdd/approval-pending.json')), true);

  const resync = f.cli('execution', 'resync', f.dir, '--confirm', '--reason', 'nonsemantic correction', '--json');
  assert.equal(resync.status, 0, resync.stderr);
  const completed = f.cli('workflow', 'complete', f.dir, '--verification-command', 'node -e "process.exit(0)"', '--json');
  assert.notEqual(completed.status, 0);
  assert.match(completed.stderr, /approval is missing/i);
  assert.equal(readState(f.dir).completion_outcome, null);
});


test('repair budget counts the same issue, not unrelated findings', t => {
  const f = setup(t); assert.equal(f.start().status, 0);
  const report = join(f.dir, '.superpowers/sdd/reviews/final.md');
  const review = issue => {
    const head = f.commit(`repair ${issue} ${Date.now()}`);
    fs.writeFileSync(report, `Finding ${issue}`);
    return recordReview(f.dir, 'final', { status: 'fail', base: f.base, head, report, issue });
  };
  review('transaction'); review('authorization'); review('timeout');
  assert.equal(describeReviews(f.dir)[0].repair.status, 'repairing');
  review('timeout'); review('timeout');
  assert.equal(describeReviews(f.dir)[0].repair.status, 'adjudication-required');
  const before = readPlan(f.dir);
  assert.equal(f.start().status, 0);
  assert.deepEqual(readPlan(f.dir), before);
  assert.equal(describeReviews(f.dir)[0].repair.status, 'adjudication-required');
});

test('planned verification cannot certify dirty implementation outside the reviewed snapshot', t => {
  const f = setup(t); assert.equal(f.start().status, 0);
  const head = f.commit('implementation');
  fs.writeFileSync(join(f.dir, 'tasks.md'), '# 实现任务\n\n## 交付与证明\n\n| 批次 | 交付结果 | 依赖 | 证明 |\n|---|---|---|---|\n| 1 | Behavior added | 无 | tests |\n\n## 任务\n\n- [x] **1.1 Add behavior**：prove using tests\n');
  const report = join(f.dir, '.superpowers/sdd/reviews/final.md'); fs.writeFileSync(report, 'Reviewed');
  recordReview(f.dir, 'final', { status: 'pass', base: f.base, head, report });
  const script = join(f.dir, 'mutate.cjs'); fs.writeFileSync(script, "require('fs').appendFileSync('code.txt', 'unreviewed');");
  const result = f.cli('workflow', 'complete', f.dir, '--verification-command', `node "${script}"`);
  assert.notEqual(result.status, 0); assert.equal(readState(f.dir).state, 'executing');
});


test('direct scope can expand into one explicitly approved plan without a state rewind', t => {
  const f = setup(t);
  assert.equal(f.cli('workflow', 'start', f.dir, '--path', 'direct', '--scope', 'Original small request').status, 0);
  assert.equal(f.start().status, 0);
  assert.equal(readState(f.dir).state, 'executing');
  assert.equal(readState(f.dir).workflow_variant, 'planned');
  assert.equal(validatePlan(f.dir, readPlan(f.dir)).valid, true);
});

test('missing authoritative plan cannot be mistaken for a new task', t => {
  const f = setup(t); assert.equal(f.start().status, 0);
  fs.rmSync(join(f.dir, '.superpowers/sdd/execution-plan.json'));
  assert.notEqual(f.start().status, 0);
});


test('JSON completion keeps command logs separate from the structured result', t => {
  const f = setup(t);
  assert.equal(f.cli('workflow', 'start', f.dir, '--path', 'direct', '--scope', 'Bounded request').status, 0);
  const result = f.cli('workflow', 'complete', f.dir, '--verification-command', 'node -e "console.log(123)"', '--json');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).outcome, 'verified');
});


test('scope edits cannot hide a corrupt authoritative plan', t => {
  const f = setup(t); assert.equal(f.start().status, 0);
  const file = join(f.dir, '.superpowers/sdd/execution-plan.json');
  const plan = readPlan(f.dir); plan.rationale = 'tampered approval';
  fs.writeFileSync(file, JSON.stringify(plan));
  fs.appendFileSync(join(f.dir, 'proposal.md'), ' changed scope');
  assert.notEqual(f.start().status, 0);
  assert.equal(readPlan(f.dir).rationale, 'tampered approval', 'do not overwrite broken evidence');
});

test('identical failed review cannot burn another attempt without new evidence', t => {
  const f = setup(t); assert.equal(f.start().status, 0);
  const head = f.commit('implementation');
  const report = join(f.dir, '.superpowers/sdd/reviews/final.md'); fs.writeFileSync(report, 'One unresolved issue');
  const input = { status: 'fail', base: f.base, head, report, issue: 'transaction' };
  recordReview(f.dir, 'final', input);
  assert.throws(() => recordReview(f.dir, 'final', input), /new evidence/);
  assert.equal(describeReviews(f.dir)[0].repair.failure_count, 1);
});
