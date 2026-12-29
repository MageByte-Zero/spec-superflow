import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const roles = {
  'workflow-start': /no workflow files/i,
  'need-explorer': /independent questions/i,
  'spec-writer': /domain practices/i,
  'bug-investigator': /intermittent/i,
  'code-reviewer': /review.only/i,
  'spec-merger': /--preview/,
};
const read = name => readFileSync('skills/' + name + '/SKILL.md', 'utf8');

test('one delivery entry and five independent specialists', () => {
  const dirs = readdirSync('skills', { withFileTypes: true }).filter(d => d.isDirectory());
  assert.deepEqual(dirs.map(d => d.name).sort(), Object.keys(roles).sort());
});

for (const [name, principle] of Object.entries(roles)) {
  test('independent skill ' + name, () => {
    const s = read(name);
    assert.match(s, principle, name);
    assert.match(s, /description: .*explicit.*spec-superflow/i, name);
    assert.doesNotMatch(s, /legacy-workflow|\.spec-superflow\.yaml|resolve-model|execution-contract/i);
    assert.doesNotMatch(s, /SSF (workflow start|isolate|finish|execution plan)|Never present a single path/);
    for (const other of Object.keys(roles)) {
      if (other !== name) assert.ok(!s.includes(other), name + ' should work without ' + other);
    }
  });
}

test('delivery keeps recovery and independent verification in one entry', () => {
  const skill = read('workflow-start');
  assert.match(skill, /tasks\.md.*Handoff/is);
  assert.match(skill, /resume .*reconcile.*never replay/is);
  assert.match(skill, /critical .*?(assertions|expectations).*?original.*?isolation/is);
  assert.equal(skill.match(/SSF workflow check/g)?.length, 1);
  assert.doesNotMatch(skill, /SSF validate /);
});
