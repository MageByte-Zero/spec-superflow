import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import { readCurrentReview, readPlan, recordReview } from '../../scripts/lib/execution-plan.mjs';
import { checkExecutionReviewsPassed } from '../../scripts/guard/checks/execution-reviews-passed.mjs';
import { writeIsolationContext } from '../../scripts/lib/isolation-context.mjs';
import { run as finish } from '../../scripts/lib/cmd-finish.mjs';
import { readState } from '../../scripts/lib/state-loader.mjs';

const CLI = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'scripts', 'spec-superflow.mjs');

/**
 * A repository whose trunk is `develop`: there is no local main/master, which is
 * exactly the layout where a final review range had no recorded anchor and no
 * trunk to fall back to. Every change here starts on that trunk and commits
 * straight onto it.
 */
function developTrunkFixture(t) {
  const root = fs.mkdtempSync(join(tmpdir(), 'ssf-anchor-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: 'pipe' }).trim();
  git('init', '-q', '-b', 'develop');
  git('config', 'user.name', 'Spec Superflow Test');
  git('config', 'user.email', 'tests@example.invalid');
  fs.writeFileSync(join(root, 'seed.txt'), 'seed\n');
  git('add', '-A');
  git('commit', '-qm', 'base');
  const dir = join(root, 'changes', 'demo');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(join(dir, 'tasks.md'), '# 实现任务\n\n## 交付与证明\n\n| 批次 | 交付结果 | 依赖 | 证明 |\n|---|---|---|---|\n| 1 | Anchor recorded | 无 | tests |\n\n## 任务\n\n- [ ] **1.1 do the work**：prove using tests\n');
  fs.writeFileSync(join(dir, 'proposal.md'), '# 变更提案\n\n## 背景（Why）\n\nTrunk-branch review-anchor regression coverage.\n\n## 变更内容（What Changes）\n\n- Record the start anchor and use it for the final review range.\n\n## 范围（Scope）\n\n### 范围内（In Scope）\n\n- Review anchor.\n\n### 范围外（Out of Scope）\n\n- Unrelated workflow changes.\n\n## 影响与验证\n\n- Verification: anchor tests.\n');
  fs.mkdirSync(join(dir, 'specs', 'demo'), { recursive: true });
  fs.writeFileSync(join(dir, 'design.md'), '# 技术设计\n\n## 受影响能力（Affected Capabilities）\n\n- `demo`\n\n## 已知事实与约束\n\n- Fixture.\n\n## 目标与非目标\n\n- 目标/非目标 fixture.\n\n## 决策（Decisions）\n\n### 决策：fixture\n\n- 选择：fixture.\n\n## 风险与验证\n\n- 风险 → 缓解 → tests\n');
  fs.writeFileSync(join(dir, 'specs', 'demo', 'spec.md'), '# Spec\n\n## ADDED Requirements\n\n### Requirement: demo\n\nThe system SHALL demo.\n');
  const commit = (name, content) => {
    fs.writeFileSync(join(root, name), content);
    git('add', '-A');
    git('commit', '-qm', name);
    return git('rev-parse', 'HEAD');
  };
  const start = (reason = 'approved plan') => {
    // First register the concrete plan; the CLI refuses to execute without the
    // user's recorded approval and prints the pending request.
    spawnSync(process.execPath, [CLI, 'workflow', 'start', dir, '--path', 'planned'], { encoding: 'utf8' });
    const pendingPath = join(dir, '.superpowers', 'sdd', 'approval-pending.json');
    if (fs.existsSync(pendingPath)) {
      const pending = JSON.parse(fs.readFileSync(pendingPath, 'utf8'));
      const approved = spawnSync(process.execPath,
        [CLI, 'workflow', 'approve', dir, '--proposal-hash', pending.proposal_sha256,
          '--token', pending.token, '--approval-quote', reason],
        { encoding: 'utf8' });
      assert.equal(approved.status, 0, approved.stderr);
    }
    const result = spawnSync(process.execPath, [CLI, 'workflow', 'start', dir, '--path', 'planned', '--confirm', '--reason', reason], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
  };
  const report = () => {
    const reports = join(dir, '.superpowers', 'sdd', 'reviews');
    fs.mkdirSync(reports, { recursive: true });
    const file = join(reports, 'final.md');
    fs.writeFileSync(file, 'Review completed without blocking findings.\n');
    return file;
  };
  // Reproduces a change whose state file was written before the anchor existed.
  const forgetAnchor = () => {
    const file = join(dir, '.spec-superflow.yaml');
    const kept = fs.readFileSync(file, 'utf8').split('\n')
      .filter(line => !/^(review_base|target_branch):/.test(line) && !line.includes('Review anchor'));
    fs.writeFileSync(file, kept.join('\n'));
  };
  const setState = (field, value) => spawnSync(process.execPath, [CLI, 'state', 'set', dir, field, value], { encoding: 'utf8' });
  return { root, dir, git, commit, start, report, forgetAnchor, setState };
}

test('workflow start records the commit and branch the change started from', t => {
  const f = developTrunkFixture(t);
  const startHead = f.git('rev-parse', 'HEAD');
  f.start();
  const state = readState(f.dir);
  assert.equal(state.state, 'executing');
  assert.equal(state.review_base, startHead);
  assert.equal(state.target_branch, 'develop');
});

test('a re-approved scope change keeps the earliest start anchor', t => {
  const f = developTrunkFixture(t);
  const first = f.git('rev-parse', 'HEAD');
  f.start();
  // A second start happens after work already exists, so the range must still
  // begin at the first entry into executing.
  fs.writeFileSync(join(f.dir, 'tasks.md'), '# 实现任务\n\n## 交付与证明\n\n| 批次 | 交付结果 | 依赖 | 证明 |\n|---|---|---|---|\n| 1 | work | 无 | tests |\n\n## 任务\n\n- [ ] **1.1 do the work**：prove\n- [ ] **1.2 cover it**：prove\n');
  const second = f.commit('extra.txt', 'extra\n');
  assert.notEqual(second, first);
  f.start('re-approved scope');
  assert.equal(readState(f.dir).review_base, first);
});

test('a develop trunk with no main/master can record a final review and close', t => {
  const f = developTrunkFixture(t);
  f.start();
  const anchor = readState(f.dir).review_base;
  const head = f.commit('impl.txt', 'impl\n');
  const receipt = recordReview(f.dir, 'final', { status: 'pass', base: anchor, head, report: f.report() });
  assert.equal(receipt.status, 'pass');
  assert.equal(receipt.base, anchor);
  assert.equal(receipt.head, head);
  assert.equal(checkExecutionReviewsPassed(f.dir).pass, true);
});

test('the recorded anchor still rejects a truncated or shifted final range', t => {
  const f = developTrunkFixture(t);
  f.start();
  const anchor = readState(f.dir).review_base;
  const first = f.commit('impl.txt', 'impl\n');
  const head = f.commit('impl2.txt', 'impl2\n');
  const report = f.report();
  assert.throws(() => recordReview(f.dir, 'final', { status: 'pass', base: first, head, report }), /complete target merge-base/);
  assert.throws(() => recordReview(f.dir, 'final', { status: 'pass', base: anchor, head: first, report }), /current HEAD/);
  assert.equal(recordReview(f.dir, 'final', { status: 'pass', base: anchor, head, report }).status, 'pass');
});

test('the start anchor outranks an isolation base recorded later', t => {
  const f = developTrunkFixture(t);
  f.start();
  const anchor = readState(f.dir).review_base;
  const midFlight = f.commit('impl.txt', 'impl\n');
  // The change's start commit is the range origin, so a later record must not
  // widen it back to the shared ancestor.
  writeIsolationContext(f.dir, {
    change_name: 'demo', target_branch: 'develop', isolation_branch: 'demo',
    target_root: f.root, isolation_root: f.root, kind: 'branch',
    finish_status: 'pending', review_base: midFlight,
  });
  const head = f.commit('impl2.txt', 'impl2\n');
  const report = f.report();
  assert.throws(() => recordReview(f.dir, 'final', { status: 'pass', base: midFlight, head, report }), /complete target merge-base/);
  assert.equal(recordReview(f.dir, 'final', { status: 'pass', base: anchor, head, report }).status, 'pass');
});

test('a change created before the anchor existed can record it once and then review', t => {
  const f = developTrunkFixture(t);
  f.start();
  const anchor = readState(f.dir).review_base;
  f.forgetAnchor();
  assert.equal(readState(f.dir).review_base, null);
  const head = f.commit('impl.txt', 'impl\n');
  // Without a recorded anchor and without a main/master trunk there is nothing
  // to derive the range from, so the review stays blocked until it is recorded.
  assert.throws(() => recordReview(f.dir, 'final', { status: 'pass', base: anchor, head, report: f.report() }), /no recorded start anchor/);
  const backfill = f.setState('review_base', anchor);
  assert.equal(backfill.status, 0, backfill.stderr);
  assert.equal(readState(f.dir).review_base, anchor);
  assert.equal(recordReview(f.dir, 'final', { status: 'pass', base: anchor, head, report: f.report() }).status, 'pass');
});

test('the recorded start anchor is write-once through ssf state set', t => {
  const f = developTrunkFixture(t);
  f.start();
  const anchor = readState(f.dir).review_base;
  f.forgetAnchor();
  assert.equal(f.setState('review_base', anchor).status, 0);
  const head = f.commit('impl.txt', 'impl\n');
  const overwrite = f.setState('review_base', head);
  assert.equal(overwrite.status, 1);
  assert.match(overwrite.stderr, /write-once/);
  const clear = f.setState('review_base', 'null');
  assert.equal(clear.status, 1);
  assert.equal(readState(f.dir).review_base, anchor);
});

test('review accepts the change directory as either a relative or absolute path', t => {
  const f = developTrunkFixture(t);
  f.start();
  const anchor = readState(f.dir).review_base;
  const head = f.commit('impl.txt', 'impl\n');
  f.report();
  // INSTALL.md documents the relative form, so both spellings must behave alike.
  const relative = spawnSync(process.execPath,
    [CLI, 'execution', 'review', 'changes/demo', '--wave', 'final', '--base', anchor, '--head', head,
      '--report', '.superpowers/sdd/reviews/final.md', '--verdict', 'pass'],
    { cwd: f.root, encoding: 'utf8' });
  assert.equal(relative.status, 0, relative.stderr);
  assert.equal(checkExecutionReviewsPassed(f.dir).pass, true);
});

test('the review anchor never redirects a merge onto another equal-commit branch', t => {
  const f = developTrunkFixture(t);
  f.start();
  const anchor = readState(f.dir).review_base;
  const head = f.commit('impl.txt', 'impl\n');
  recordReview(f.dir, 'final', { status: 'pass', base: anchor, head, report: f.report() });
  // A second branch holding the identical commit must never be taken as the
  // trunk: `finish` requires recorded branch provenance and refuses otherwise.
  f.git('branch', 'copy', head);
  f.git('switch', '-q', 'copy');
  const sink = { stdout: { write() {} }, stderr: { write() {} } };
  assert.equal(finish([f.dir], sink).exitCode, 1);
  assert.equal(f.git('branch', '--show-current'), 'copy');
  assert.equal(f.git('rev-parse', 'HEAD'), head);
  assert.equal(readState(f.dir).review_base, anchor);
  assert.equal(readCurrentReview(f.dir, 'final', readPlan(f.dir))?.status, 'pass');
});

test('a re-approved executing change inherits the isolation anchor instead of taking HEAD', t => {
  const f = developTrunkFixture(t);
  f.start();
  const anchor = readState(f.dir).review_base;
  f.forgetAnchor();
  assert.equal(readState(f.dir).review_base, null);
  // The isolation context predates the plugin upgrade and holds the real start A.
  // isolation_branch matches the current branch so recovery resolves the change
  // directory without a checkout switch.
  writeIsolationContext(f.dir, {
    change_name: 'demo', target_branch: 'develop', isolation_branch: 'develop',
    target_root: f.root, isolation_root: f.root, kind: 'branch',
    finish_status: 'pending', review_base: anchor,
  });
  const mid = f.commit('impl.txt', 'impl\n');
  assert.notEqual(mid, anchor);
  // Re-approving after a tasks.md edit must reuse A, not adopt HEAD (B) and skip A->B.
  fs.writeFileSync(join(f.dir, 'tasks.md'), '# 实现任务\n\n## 交付与证明\n\n| 批次 | 交付结果 | 依赖 | 证明 |\n|---|---|---|---|\n| 1 | work | 无 | tests |\n\n## 任务\n\n- [ ] **1.1 do the work**：prove\n- [ ] **1.2 cover it**：prove\n');
  f.start('re-approved scope');
  assert.equal(readState(f.dir).review_base, anchor);
  const head = f.commit('impl2.txt', 'impl2\n');
  const report = f.report();
  assert.throws(() => recordReview(f.dir, 'final', { status: 'pass', base: mid, head, report }), /complete target merge-base/);
  assert.equal(recordReview(f.dir, 'final', { status: 'pass', base: anchor, head, report }).status, 'pass');
});

test('a re-approved executing change with no known anchor never records HEAD', t => {
  const f = developTrunkFixture(t);
  f.start();
  const start = readState(f.dir).review_base;
  f.forgetAnchor();
  const mid = f.commit('impl.txt', 'impl\n');
  assert.notEqual(mid, start);
  fs.writeFileSync(join(f.dir, 'tasks.md'), '# 实现任务\n\n## 交付与证明\n\n| 批次 | 交付结果 | 依赖 | 证明 |\n|---|---|---|---|\n| 1 | work | 无 | tests |\n\n## 任务\n\n- [ ] **1.1 do the work**：prove\n- [ ] **1.2 cover it**：prove\n');
  f.start('re-approved scope');
  // The start is genuinely unknown, so it must not guess HEAD and silently narrow
  // the range; the change stays blocked until the anchor is backfilled.
  assert.equal(readState(f.dir).review_base, null);
  assert.equal(readState(f.dir).target_branch, null);
  const head = f.commit('impl2.txt', 'impl2\n');
  assert.throws(() => recordReview(f.dir, 'final', { status: 'pass', base: start, head, report: f.report() }), /no recorded start anchor/);
  assert.equal(f.setState('review_base', start).status, 0);
  assert.equal(recordReview(f.dir, 'final', { status: 'pass', base: start, head, report: f.report() }).status, 'pass');
});

test('ssf state set review_base normalizes a short SHA to the full commit', t => {
  const f = developTrunkFixture(t);
  f.start();
  const anchor = readState(f.dir).review_base;
  assert.match(anchor, /^[0-9a-f]{40}$/);
  f.forgetAnchor();
  const short = f.setState('review_base', anchor.slice(0, 12));
  assert.equal(short.status, 0, short.stderr);
  assert.equal(readState(f.dir).review_base, anchor);
  // The write-once guard still holds after normalization.
  const overwrite = f.setState('review_base', anchor.slice(0, 12));
  assert.equal(overwrite.status, 1);
  assert.match(overwrite.stderr, /write-once/);
  assert.equal(readState(f.dir).review_base, anchor);
});

test('an unresolvable review_base is rejected before it is persisted', t => {
  const f = developTrunkFixture(t);
  f.start();
  f.forgetAnchor();
  const invalid = f.setState('review_base', 'not-a-commit');
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /must name an existing commit/);
  assert.equal(readState(f.dir).review_base, null);
});
