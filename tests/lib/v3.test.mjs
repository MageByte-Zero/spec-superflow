import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, renameSync, writeFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const cli = resolve('scripts/spec-superflow.mjs');
const delta = '## ADDED Requirements\n\n### Requirement: Limit\n\nThe system SHALL deny a sixth request.\n\n#### Scenario: Over limit\n- **WHEN** six requests arrive\n- **THEN** deny request six.\n';

function setup(t, ...options) {
  const cwd = mkdtempSync(join(tmpdir(), 'ssf-v3-'));
  t.after(() => rmSync(cwd, {recursive:true, force:true}));
  const dir = join(cwd, 'changes', 'example');
  mkdirSync(dir, {recursive:true});
  const put = (path, body) => writeFileSync(join(dir, path), body);
  const run = (...args) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });
  const ok = (...args) => {
    const r = run(...args);
    assert.equal(r.status, 0, r.stderr + r.stdout);
    return r.stdout;
  };
  const fail = (...args) => {
    const r = run(...args);
    assert.notEqual(r.status, 0, args.join(' '));
    return r.stderr + r.stdout;
  };
  ok('init',dir,...options);
  const workflow = (sub, ...args) => JSON.parse(ok('workflow',sub,dir,'--json',...args));
  const approve = request => workflow('approve','--token',request.token,'--artifacts-hash',request.artifacts_hash,'--approval-quote','Approved this scope');
  return {dir,cwd,put,ok,fail,workflow,approve};
}

test('recover unnumbered v3 tasks without writing, executing embedded commands or certifying acceptance', t => {
  const {dir,put,ok,fail,workflow} = setup(t);
  put('tasks.md','- [x] configure\n- [ ] verify conflict\n## Next\ncheck CI');
  const r = JSON.parse(ok('resume','--json'));
  assert.equal(r.path,'v3');
  assert.deepEqual(r.tasks.open,['verify conflict']);
  assert.equal(r.tasks.done,1);
  assert.match(ok('list'),/example \[v3\]/);
  ok('validate',dir);
  fail('workflow','check',dir);
  put('tasks.md','- [x] configure\n- [x] verify conflict');
  assert.equal(workflow('check').outcome, null);
  assert.match(fail('state','init',dir),/v3|unknown command|unknown option/i);
  assert.match(fail('workflow','start',dir,'--path','direct','--scope','test'),/v3|unknown command|unknown option/i);
  assert.deepEqual(readdirSync(dir).sort(),['.ssf.json','tasks.md']);
  put('tasks.md','- [?] unverified');
  fail('validate',dir);
  put('tasks.md','no tasks');
  fail('workflow','check',dir);
});

test('design alone can resume, ambiguous and unregistered directories fail closed', t => {
  const {dir,put,ok,fail,cwd} = setup(t);
  put('design.md','# Replace registry');
  assert.equal(JSON.parse(ok('resume','--json')).path,'v3');
  mkdirSync(join(cwd,'changes/other'));
  ok('init',join(cwd,'changes/other'));
  writeFileSync(join(cwd,'changes/other/spec.md'),'# Scope');
  fail('resume');
  const local = spawnSync(process.execPath, [cli,'resume','--json'], {cwd:dir,encoding:'utf8'});
  assert.equal(JSON.parse(local.stdout).change?.name,'example');
  fail('switch');
  assert.equal(JSON.parse(ok('switch','other','--json')).change.name,'other');
  rmSync(join(dir,'.ssf.json'));
  put('.spec-superflow.yaml','state: executing\nworkflow: quick\n');
  fail('resume',dir);
  fail('init',dir);
  assert.doesNotMatch(ok('list'),/example/);
  fail('workflow','request',dir);
  assert.equal(readFileSync(join(dir,'.spec-superflow.yaml'),'utf8'),'state: executing\nworkflow: quick\n');
});

test('approval binds requirements and selected design but never task progress', t => {
  const {dir,put,ok,fail,workflow,approve} = setup(t,'--approval','spec');
  put('spec.md','# Deny six');
  put('design.md','# Draft');
  fail('workflow','check',dir);
  const pending = workflow('request');
  assert.equal(workflow('request').token,pending.token);
  fail('workflow','approve',dir,'--token',pending.token,'--approval-quote','yes');
  put('spec.md','# Deny seven');
  fail('workflow','approve',dir,'--token',pending.token,'--artifacts-hash',pending.artifacts_hash,'--approval-quote','yes');
  approve(workflow('request'));
  put('tasks.md','- [x] updated task text\n## Notes\nCI green');
  put('design.md','# Revised');
  assert.equal(workflow('check').approval,'valid');
  const scoped = setup(t,'--approval','spec,design');
  scoped.put('spec.md','# Spec');
  scoped.put('design.md','# Included');
  scoped.approve(scoped.workflow('request'));
  scoped.put('design.md','# Changed');
  scoped.fail('workflow','check',scoped.dir);
  put('.ssf-approval.json','{}');
  fail('workflow','request',dir);
  fail('workflow','check',dir);
  assert.equal(readFileSync(join(dir,'.ssf-approval.json'),'utf8'),'{}');
  assert.match(ok('runtime','asset','read','templates/v3.md'),/tasks.md/);
});

test('Delta preview is read-only and apply requires current approval, delta and baseline', t => {
  const {dir,cwd,put,ok,fail,workflow,approve} = setup(t,'--approval','spec,deltas','--base','auth');
  put('spec.md','# Deny six');
  mkdirSync(join(dir,'specs/auth'),{recursive:true});
  put('specs/auth/spec.md',delta);
  const baseline=join(cwd,'specs/auth/spec.md');
  const preview=()=>JSON.parse(ok('sync',dir,'--preview'));
  const first=preview();
  assert.match(first.publications[0].published,/deny a sixth/);
  fail('sync',dir);
  fail('sync',dir,'--apply',first.digest);
  assert(!existsSync(baseline));
  approve(workflow('request'));
  ok('sync',dir,'--apply',preview().digest);
  const current=preview();
  assert.equal(current.publications[0].changed,false);
  const edited=readFileSync(baseline,'utf8')+'\n';
  writeFileSync(baseline,edited);
  fail('sync',dir,'--apply',current.digest);
  assert.equal(readFileSync(baseline,'utf8'),edited);
  put('specs/auth/spec.md',delta+'\n');
  fail('workflow','check',dir);
});

test('v3 does not follow linked publication targets', {skip:process.platform==='win32'}, t => {
  const {dir,cwd,put,fail}=setup(t,'--base','auth');
  put('spec.md','# Scope');
  mkdirSync(join(dir,'specs/auth'),{recursive:true});
  put('specs/auth/spec.md',delta);
  symlinkSync(dir,join(cwd,'specs'));
  fail('sync',dir,'--preview');
  assert(!existsSync(join(dir,'auth')));
});

test('fenced examples and malformed checkboxes cannot hide missing work', t => {
  const {dir,put,fail,workflow} = setup(t);
  put('tasks.md','~~~md\n- [x] example\n~~~');
  fail('workflow','check',dir);
  put('tasks.md','- [x] done\n- [ ]missing space');
  fail('workflow','check',dir);
  put('tasks.md','- [x] done\n~~~md\n- [ ] example\n~~~');
  assert.deepEqual(workflow('check').tasks,{done:1,open:[]});
});

test('legacy mutators leave marked work alone', t => {
  const {dir,put,fail} = setup(t);
  put('tasks.md','- [ ] 1.1 test');
  for (const args of [['save',dir,'--task','1.1','--next','check'],['handoff','create',dir],
    ['finish',dir],['inject',dir],['audit',dir],['debug','attempt','record',dir],['execution','plan',dir]]) {
    assert.match(fail(...args),/unknown command/i);
  }
  assert.deepEqual(readdirSync(dir).sort(),['.ssf.json','tasks.md']);
});

test('withdrawn decisions are retained and cannot be reused after restoration', t => {
  const {dir,put,fail,workflow,approve}=setup(t,'--approval','spec');
  put('spec.md','# Threshold');
  approve(workflow('request'));
  put('tasks.md','broken');
  workflow('revoke','--reason','Withdrawn by requester');
  put('tasks.md','- [x] restored');
  fail('workflow','check',dir);
  approve(workflow('request'));
  const receipt = JSON.parse(readFileSync(join(dir,'.ssf-approval.json'),'utf8'));
  assert.equal(receipt.history[0].quote,'Approved this scope');
  assert.equal(receipt.history[0].revocation,'Withdrawn by requester');
  assert.equal(receipt.source,'session');
});

test('a symlink replacing the only v3 marker cannot downgrade sync', {skip:process.platform==='win32'}, t => {
  const {dir,cwd,put,fail} = setup(t);
  put('source.md','# Protected');
  symlinkSync(join(dir,'source.md'),join(dir,'spec.md'));
  mkdirSync(join(dir,'specs/auth'),{recursive:true});
  put('specs/auth/spec.md',delta);
  fail('sync',dir,'--preview');
  assert(!existsSync(join(cwd,'specs')));
});

test('active conflicting Deltas block writes and explicitly archived work keeps its evidence', t => {
  const {dir,cwd,put,ok,fail} = setup(t,'--base','auth');
  put('spec.md','# Scope');
  mkdirSync(join(dir,'specs/auth'),{recursive:true});
  put('specs/auth/spec.md',delta);
  const preview = () => JSON.parse(ok('sync',dir,'--preview')).digest;
  ok('sync',dir,'--apply',preview());
  const modified = delta.replace('ADDED','MODIFIED').replace('sixth','seventh');
  put('specs/auth/spec.md',modified);
  const digest = preview();
  const sibling = join(cwd,'changes/previous');
  ok('init',sibling);
  mkdirSync(join(sibling,'specs/auth'),{recursive:true});
  writeFileSync(join(sibling,'spec.md'),'# Prior change');
  writeFileSync(join(sibling,'specs/auth/spec.md'),modified);
  assert.match(fail('sync',dir,'--apply',digest),/conflict/i);
  mkdirSync(join(cwd,'archive/changes'),{recursive:true});
  renameSync(sibling,join(cwd,'archive/changes/previous'));
  ok('sync',dir,'--apply',preview());
  assert.equal(readFileSync(join(cwd,'archive/changes/previous/specs/auth/spec.md'),'utf8'),modified);
});

test('rollback preserves concurrent edits and reports incomplete recovery', async t => {
  const {dir,cwd,put,ok}=setup(t,'--base','a','--base','b');
  put('spec.md','# Scope');
  for (const cap of ['a','b']) {
    mkdirSync(join(dir,'specs',cap),{recursive:true});
    put('specs/'+cap+'/spec.md',delta.replace('Limit','Limit '+cap));
  }
  const {digest}=JSON.parse(ok('sync',dir,'--preview'));
  const first=join(cwd,'specs/a/spec.md');
  const second=join(cwd,'specs/b/spec.md');
  await intercept(t, 'linkSync', (link,from,to) => {
    link(from,to);
    if (to === first && from.endsWith('next')) {
      writeFileSync(first,'other writer');
      writeFileSync(second,'concurrent update');
    }
  }, async run => {
    await assert.rejects(run([dir,'--apply',digest]),/recovery.*specs[/\\]a/i);
    assert.equal(readFileSync(first,'utf8'),'other writer');
    assert.equal(readFileSync(second,'utf8'),'concurrent update');
    assert.deepEqual(readdirSync(join(cwd,'specs/b')),['spec.md']);
  });
});

test('a receipt copied with the same change name cannot authorize another checkout', t => {
  const a=setup(t,'--approval','spec'), b=setup(t,'--approval','spec');
  for (const change of [a,b]) change.put('spec.md','# Protected');
  a.approve(a.workflow('request'));
  b.put('.ssf-approval.json',readFileSync(join(a.dir,'.ssf-approval.json')));
  b.fail('workflow','check',b.dir);
});

test('v3 checks competing additions by capability, not just modified requirement names', t => {
  const {dir,cwd,put,ok,fail} = setup(t,'--base','auth');
  put('spec.md','# Scope');
  mkdirSync(join(dir,'specs/auth'),{recursive:true});
  put('specs/auth/spec.md',delta);
  const other = join(cwd,'changes/other');
  ok('init',other);
  mkdirSync(join(other,'specs/auth'),{recursive:true});
  writeFileSync(join(other,'spec.md'),'# Prior change');
  writeFileSync(join(other,'specs/auth/spec.md'),delta.replace('sixth','seventh'));
  assert.match(fail('sync',dir,'--preview'),/conflict/i);
  assert.match(fail('sync',other,'--preview'),/conflict/i);
  renameSync(join(other,'specs/auth'),join(other,'specs/quota'));
  ok('sync',dir,'--preview');
});

test('recovery preserves handoff and open items without automatic routing', t => {
  const {dir,put,ok,fail}=setup(t,'--tasks');
  put('spec.md','# Requirement');
  fail('workflow','check',dir);
  put('tasks.md','- [x] shipped\n1. [ ] test\n* [ ] rollback\n## Handoff\nRead-only until authorized');
  const r=JSON.parse(ok('resume',dir,'--json'));
  assert.deepEqual(r.tasks.open,['test','rollback']);
  assert.match(r.tasks.handoff,/Read-only/);
  assert.equal(r.next_action,undefined);
  fail('runtime','infer',dir);
  fail('workflow','check',dir);
  rmSync(join(dir,'tasks.md'));
  assert.match(fail('resume',dir),/tasks.md/);
});

test('preview tracks ordinary requirements and the baseline from before work', t => {
  const {dir,cwd,put,ok,fail}=setup(t,'--base','auth');
  const preview=()=>JSON.parse(ok('sync',dir,'--preview'));
  put('spec.md','# Deny six');
  mkdirSync(join(dir,'specs/auth'),{recursive:true});
  put('specs/auth/spec.md',delta);
  const first=preview();
  put('spec.md','# Deny seven');
  fail('sync',dir,'--apply',first.digest);
  const target=join(cwd,'specs/auth/spec.md');
  assert(!existsSync(target));
  mkdirSync(join(cwd,'specs/auth'),{recursive:true});
  const edited=first.publications[0].published.replace('sixth','eighth');
  writeFileSync(target,edited);
  put('specs/auth/spec.md',delta.replace('ADDED','MODIFIED'));
  const latest=preview();
  assert.match(latest.blockers.join(' '),/baseline/i);
  fail('sync',dir,'--apply',latest.digest);
  assert.equal(readFileSync(target,'utf8'),edited);
  rmSync(join(dir,'.ssf.json'));
  fail('sync',dir);
  fail('sync',dir,'--apply',first.digest);
  fail('init',dir);
});

test('unknown starting point allows preview only', t => {
  const {dir,put,ok,fail}=setup(t);
  put('spec.md','# Scope');
  mkdirSync(join(dir,'specs/auth'),{recursive:true});
  put('specs/auth/spec.md',delta);
  const p=JSON.parse(ok('sync',dir,'--preview'));
  assert.match(p.blockers.join(' '),/baseline/i);
  fail('sync',dir,'--apply',p.digest);
});

test('a missing declared capability prevents partial publication', t => {
  const {dir,put,ok,fail}=setup(t,'--base','auth','--base','quota');
  mkdirSync(join(dir,'specs/auth'),{recursive:true});
  put('specs/auth/spec.md',delta);
  const p=JSON.parse(ok('sync',dir,'--preview'));
  assert.match(p.blockers.join(' '),/Missing.*quota/);
  fail('sync',dir,'--apply',p.digest);
  fail('validate',dir);
});

test('spec approval may precede task drafting, but delivery requires the declared checklist', t => {
  const {dir,put,workflow,approve,fail}=setup(t,'--approval','spec','--tasks');
  put('spec.md','# Scope');
  approve(workflow('request'));
  assert.match(fail('workflow','check',dir),/Missing tasks/);
  put('tasks.md','- [x] proof');
  assert.equal(workflow('check').approval,'valid');
});

test('an unrelated receipt cannot change the baseline captured at initialization', t => {
  const {dir,cwd,put,ok,fail} = setup(t,'--base','auth');
  const other = join(cwd,'changes','other');
  ok('init',other,'--base','auth');
  mkdirSync(join(other,'specs/auth'),{recursive:true});
  writeFileSync(join(other,'specs/auth/spec.md'),delta);
  const p=JSON.parse(ok('sync',other,'--preview'));
  ok('sync',other,'--apply',p.digest);
  put('.ssf-publication.json',readFileSync(join(other,'.ssf-publication.json')));
  mkdirSync(join(dir,'specs/auth'),{recursive:true});
  put('specs/auth/spec.md',delta.replace('ADDED','MODIFIED').replace('sixth','seventh'));
  assert.match(fail('sync',dir,'--preview'),/receipt/i);
});

test('review of all Deltas waits for the entire declared set', t => {
  const {dir,put,fail} = setup(t,'--approval','deltas','--base','auth','--base','limits');
  mkdirSync(join(dir,'specs/auth'),{recursive:true});
  put('specs/auth/spec.md',delta);
  fail('workflow','request',dir);
  assert.ok(!existsSync(join(dir,'.ssf-approval.json')));
});

test('obligations grow in place and repeated approval options cannot discard design', t => {
  const {dir,put,ok,fail,workflow,approve} = setup(t,'--approval','design','--approval','spec');
  put('design.md','# Architecture');
  put('spec.md','# Scope');
  const id = JSON.parse(readFileSync(join(dir,'.ssf.json'))).id;
  const req = workflow('request');
  assert.deepEqual(req.files,['spec.md','design.md']);
  approve(req);
  ok('init',dir,'--extend','--tasks');
  assert.match(fail('workflow','check',dir),/Missing tasks/);
  put('tasks.md','- [x] done');
  assert.equal(workflow('check').approval,'valid');
  put('design.md','# Changed');
  assert.match(fail('workflow','check',dir),/stale/);
  ok('init',dir,'--extend','--base','auth','--approval','deltas');
  assert.equal(JSON.parse(readFileSync(join(dir,'.ssf.json'))).id,id);
  fail('workflow','request',dir);
  mkdirSync(join(dir,'specs/auth'),{recursive:true});
  put('specs/auth/spec.md',delta);
  assert.deepEqual(workflow('request').files,['spec.md','design.md','specs/auth/spec.md']);
});

test('late approval works, late baseline capture never blesses an existing Delta', t => {
  const {dir,put,ok,fail,workflow,approve} = setup(t);
  put('spec.md','# Scope');
  ok('init',dir,'--extend','--approval','spec');
  approve(workflow('request'));
  mkdirSync(join(dir,'specs/auth'),{recursive:true});
  put('specs/auth/spec.md',delta);
  fail('init',dir,'--extend','--base','auth');
  const preview = JSON.parse(ok('sync',dir,'--preview'));
  fail('sync',dir,'--apply',preview.digest);
});

test('recovery retains every handoff, remaining work and line diagnostics after damage', t => {
  const {dir,put,ok,fail} = setup(t,'--tasks');
  put('tasks.md','- [x] migration\n- [?] invalid\n- [ ] verify environment\n## Handoff\nold\n## 交接说明\nSTOP migration');
  const result = JSON.parse(fail('resume',dir,'--json'));
  assert.deepEqual(result.tasks.open,['verify environment']);
  assert.equal(result.tasks.done,1);
  assert.match(result.tasks.handoff,/old[\s\S]+STOP migration/);
  assert.match(result.blockers.join(' '),/tasks\.md:2/);
  fail('validate',dir);
  fail('workflow','check',dir);
  put('tasks.md','- [ ] verify\n## Handoff\nold\n## 接手说明\nSTOP migration');
  const resumed = JSON.parse(ok('resume',dir,'--json'));
  assert.match(resumed.tasks.handoff,/STOP migration/);
  assert.match(resumed.warnings.join(' '),/handoff/i);
});

test('explicit acceptance references survive reordering and expose removed tasks', t => {
  const {dir,put,ok,fail,workflow,approve} = setup(t,'--approval','spec','--tasks');
  put('spec.md','## [R1] threshold\n- [R2] timeout\n- [优先级] prior denial\n~~~\n- [R3] example\n~~~');
  put('tasks.md','- [x] [R1] threshold\n- [x] [R2] and [优先级] tests');
  approve(workflow('request'));
  assert.equal(workflow('check').approval,'valid');
  put('tasks.md','- [x] [R1] [R20] threshold\n~~~\n- [x] [R2] fake\n~~~\n## Handoff\n[优先级] is missing');
  const result = JSON.parse(fail('workflow','check',dir,'--json'));
  assert.equal(result.approval,'valid');
  assert.deepEqual(result.uncovered,['R2','优先级']);
  assert.deepEqual(JSON.parse(fail('resume',dir,'--json')).uncovered,result.uncovered);
  put('tasks.md','- [x] [优先级] [R2] [R1] integration proof');
  assert.equal(workflow('check').outcome,null);
  ok('validate',dir);
});

test('one delivery check includes Delta validation and leaves handoff text for resume', t => {
  const {dir,put,ok,fail} = setup(t,'--tasks','--approval','spec','--base','auth');
  mkdirSync(join(dir,'specs/auth'),{recursive:true});
  put('spec.md','- [R1] threshold');
  put('tasks.md','- [ ] [R1] verify threshold\n## Handoff\n503, do not replay');
  put('specs/auth/spec.md','bad delta');
  const problem = /Invalid Delta for auth/;
  assert.match(fail('validate',dir),problem);
  const check = () => JSON.parse(fail('workflow','check',dir,'--json'));
  const result = check();
  assert.match(result.blockers.join(' '),problem);
  assert.equal(result.approval,'missing');
  assert.equal(result.publication,'pending');
  assert.deepEqual(result.tasks.open,['[R1] verify threshold']);
  assert.doesNotMatch(JSON.stringify(result),/do not replay/);
  assert.match(JSON.parse(fail('resume',dir,'--json')).tasks.handoff,/503, do not replay/);
  put('specs/auth/spec.md',delta);
  ok('validate',dir);
  assert.doesNotMatch(check().blockers.join(' '),problem);
});

test('validate is local and an unrelated broken change cannot veto publication', t => {
  const {dir,cwd,put,ok,fail} = setup(t,'--base','auth');
  mkdirSync(join(dir,'specs/auth'),{recursive:true});
  put('specs/auth/spec.md',delta);
  const other = join(cwd,'changes/other');
  ok('init',other);
  mkdirSync(join(other,'specs/auth'),{recursive:true});
  writeFileSync(join(other,'specs/other.md'),'bad path');
  ok('validate',dir);
  ok('sync',dir,'--preview');
  writeFileSync(join(other,'specs/auth/spec.md'),delta);
  ok('validate',dir);
  assert.match(fail('sync',dir,'--preview'),/conflict/i);
  put('specs/auth/spec.md','bad delta');
  fail('validate',dir);
});

function publishing(t, ...caps) {
  const f = setup(t,'--approval','spec',...caps.flatMap(cap => ['--base',cap]));
  f.put('spec.md','# Scope');
  for (const cap of caps) {
    mkdirSync(join(f.dir,'specs',cap),{recursive:true});
    f.put('specs/'+cap+'/spec.md',delta);
  }
  f.approve(f.workflow('request'));
  const preview = () => JSON.parse(f.ok('sync',f.dir,'--preview')).digest;
  return {...f,preview,target: cap => join(f.cwd,'specs',cap,'spec.md')};
}

test('publication preserves restrictive permissions and refuses concurrent writers', {skip:process.platform==='win32'}, async t => {
  const {chmodSync,statSync} = await import('node:fs');
  const {dir,cwd,put,ok,fail,preview,target} = publishing(t,'auth');
  ok('sync',dir,'--apply',preview());
  chmodSync(target('auth'),0o600);
  put('specs/auth/spec.md',delta.replace('ADDED','MODIFIED').replace('sixth','seventh'));
  const hash = preview();
  const lock = join(cwd,'changes','.ssf-publish.lock');
  mkdirSync(lock);
  assert.match(fail('sync',dir,'--apply',hash),/lock/i);
  rmSync(lock,{recursive:true});
  ok('sync',dir,'--apply',hash);
  assert.equal(statSync(target('auth')).mode & 0o777,0o600);
});

async function intercept(t, method, hook, action) {
  const fs = (await import('node:fs')).default;
  const {syncBuiltinESMExports} = await import('node:module');
  const {run} = await import('../../scripts/lib/cmd-sync.mjs');
  const original = fs[method];
  const mock = t.mock.method(fs,method,(...args) => hook(original,...args));
  syncBuiltinESMExports();
  try { await action(run); }
  finally { mock.mock.restore(); syncBuiltinESMExports(); }
}

test('a last-instant edit of an existing baseline survives publication', async t => {
  const {dir,put,ok,preview,target} = publishing(t,'auth');
  ok('sync',dir,'--apply',preview());
  put('specs/auth/spec.md',delta.replace('ADDED','MODIFIED').replace('sixth','seventh'));
  const hash = preview();
  const file = target('auth');
  let edited = false;
  await intercept(t,'renameSync',(rename,from,to) => {
    if (!edited && (file === from || file === to)) {
      edited = true;
      writeFileSync(file,'someone else');
    }
    rename(from,to);
  },run => assert.rejects(run([dir,'--apply',hash]),/changed|drift/i));
  assert.ok(edited);
  assert.equal(readFileSync(file,'utf8'),'someone else');
});

test('withdrawal between writes rolls back and stops the remaining capabilities', async t => {
  const {dir,workflow,preview,target} = publishing(t,'a','b');
  const hash = preview();
  const written = [];
  await intercept(t,'linkSync',(link,from,to) => {
    link(from,to);
    if (to === target('a')) workflow('revoke','--reason','STOP');
    if (to === target('a') || to === target('b')) written.push(to);
  },run => assert.rejects(run([dir,'--apply',hash]),/authorization|revoked/i));
  assert.deepEqual(written,[target('a')]);
  assert.ok(!existsSync(target('a')) && !existsSync(target('b')));
  assert.ok(!existsSync(join(dir,'.ssf-publication.json')));
});

test('plain requirement IDs and corrupt evidence remain visible on read-only recovery', t => {
  const {dir,put,ok,fail,workflow} = setup(t,'--tasks','--approval','spec');
  put('spec.md','- R1: threshold\n- R2：conflict');
  put('tasks.md','- [x] 实现限制（覆盖 R1）\n- [ ] 验证拒绝优先级（覆盖 R2）\n## 交接说明\n切勿重放迁移');
  workflow('request');
  assert.deepEqual(JSON.parse(fail('resume',dir,'--json')).uncovered,[]);
  put('.ssf-approval.json','damaged');
  const r = JSON.parse(fail('resume',dir,'--json'));
  assert.equal(r.approval,'unknown');
  assert.match(r.tasks.handoff,/切勿重放/);
  assert.equal(r.tasks.open.length,1);
  assert.equal(readFileSync(join(dir,'.ssf-approval.json'),'utf8'),'damaged');
  assert.match(ok('list'),/example/);
  fail('workflow','check',dir);
});

test('declared approval materials cannot shrink after an implicit spec goes missing', t => {
  const {dir,put,workflow,approve,fail} = setup(t,'--approval','design');
  put('spec.md','Approved scope');
  put('design.md','Approved architecture');
  approve(workflow('request'));
  rmSync(join(dir,'spec.md'));
  fail('workflow','request',dir);
  fail('workflow','check',dir);
});

test('concurrent creation wins the destination and keeps the original for manual recovery', async t => {
  const {dir,put,ok,preview,target} = publishing(t,'auth');
  const file = target('auth');
  ok('sync',dir,'--apply',preview());
  const original = readFileSync(file,'utf8');
  put('specs/auth/spec.md',delta.replace('ADDED','MODIFIED').replace('sixth','eighth'));
  const hash = preview();
  await intercept(t,'linkSync',(link,from,to) => {
    if (to === file && !existsSync(to)) writeFileSync(to,'concurrent creation',{flag:'wx'});
    link(from,to);
  },run => assert.rejects(run([dir,'--apply',hash]),/manual recovery/i));
  assert.equal(readFileSync(file,'utf8'),'concurrent creation');
  const parent = resolve(file,'..');
  const recovery = readdirSync(parent).find(entry => entry.startsWith('.ssf-'));
  assert.equal(readFileSync(join(parent,recovery,'original'),'utf8'),original);
});

test('revocation at the last write restores an existing baseline and its permissions', async t => {
  const {chmodSync,statSync} = await import('node:fs');
  const {dir,put,ok,preview,target,workflow} = publishing(t,'auth');
  const file = target('auth');
  ok('sync',dir,'--apply',preview());
  const original = readFileSync(file,'utf8');
  const receipt = readFileSync(join(dir,'.ssf-publication.json'),'utf8');
  if (process.platform !== 'win32') chmodSync(file,0o600);
  put('specs/auth/spec.md',delta.replace('ADDED','MODIFIED').replace('sixth','eighth'));
  const hash = preview();
  await intercept(t,'linkSync',(link,from,to) => {
    link(from,to);
    if (to === file && from.endsWith('next')) workflow('revoke','--reason','withdrawn');
  },run => assert.rejects(run([dir,'--apply',hash]),/authorization/i));
  assert.equal(readFileSync(file,'utf8'),original);
  if (process.platform !== 'win32') assert.equal(statSync(file).mode & 0o777,0o600);
  assert.equal(readFileSync(join(dir,'.ssf-publication.json'),'utf8'),receipt);
});

test('three cold handoffs preserve side effects, a failing assertion and target-only work', t => {
  const {cwd,dir,ok,fail,put,workflow,approve} = setup(t,'--tasks','--approval','spec');
  put('spec.md','- [R1] Run migration once\n- [R2] Deny at six and keep existing denials\n- [R3] Verify on target');
  const plan = '- [ ] [R1] migrate\n- [ ] [R2] rule\n- [ ] [R3] target';
  put('tasks.md',plan + '\n## Handoff\nCheck migration.log before replay.');
  approve(workflow('request'));
  const run = code => spawnSync(process.execPath,['-e',code],{cwd,encoding:'utf8'});
  const resume = () => JSON.parse(ok('resume','--json')).tasks;

  // Execution ended after the side effect but before the checkbox was saved.
  const migrate = "require('node:fs').appendFileSync('migration.log','applied\\n')";
  assert.equal(run(migrate).status,0);
  const interrupted = resume();
  assert.equal(interrupted.open.length,3);
  assert.match(interrupted.handoff,/migration.log/);
  const log = join(cwd,'migration.log');
  if (!existsSync(log)) assert.equal(run(migrate).status,0);
  assert.equal(readFileSync(log,'utf8'),'applied\n');

  const verify = "const deny = require('./rule.cjs'); const equal = require('node:assert/strict').equal;" +
    "equal(deny(5,false),false); equal(deny(6,false),true); equal(deny(7,false),true); equal(deny(5,true),true)";
  writeFileSync(join(cwd,'rule.cjs'),'module.exports = n => n >= 6');
  const failed = run(verify);
  assert.equal(failed.status,1);
  assert.match(failed.stderr,/AssertionError/);
  writeFileSync(join(cwd,'failure.log'),failed.stderr);
  const migrated = plan.replace('[ ] [R1]','[x] [R1]');
  put('tasks.md',migrated + '\n## 交接说明\nPrior denial failed. See failure.log');
  const second = resume();
  assert.deepEqual(second.open,['[R2] rule','[R3] target']);
  assert.match(second.handoff,/failure.log/);
  writeFileSync(join(cwd,'rule.cjs'),'module.exports = (n, prior) => prior || n >= 6');
  assert.equal(run(verify).status,0);

  put('tasks.md',migrated.replace('[ ] [R2]','[x] [R2]') + '\n## Handoff\nLocal pass. No target access.');
  const last = resume();
  assert.deepEqual(last.open,['[R3] target']);
  assert.match(last.handoff,/No target access/);
  const pending = JSON.parse(fail('workflow','check',dir,'--json'));
  assert.equal(pending.approval,'valid');
  assert.equal(pending.outcome,null);
  assert.deepEqual(pending.blockers,['Open tasks remain']);
  assert.equal(readFileSync(log,'utf8'),'applied\n');
});
