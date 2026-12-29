import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const read = file => readFileSync(join(ROOT, file), 'utf8');

describe('minimality discipline: broad reviewer', () => {
  it('traces unrequested complexity to the missing requirement and diff line', () => {
    const skill = read('skills/code-reviewer/SKILL.md');
assert.match(skill, /Minimality And Scope/);
    assert.match(skill, /missing task requirement and diff line/);
    assert.match(skill, /Important for merge-blocking complexity/);
    assert.match(skill, /Minor for safe/);
    assert.match(skill, /never score by line count/i);
    assert.match(skill, /Protect necessary tests, validation and error handling/);
  });

  it('records #38 without adding a Ponytail dependency', () => {
    const changelog = read('CHANGELOG.md');
    const pkg = JSON.parse(read('package.json'));
    const lock = JSON.parse(read('package-lock.json'));
    assert.match(changelog, /#38/);
    assert.match(changelog, /不引入 Ponytail 或任何 runtime dependency/);
    assert.equal(pkg.dependencies?.ponytail, undefined);
    assert.equal(pkg.devDependencies?.ponytail, undefined);
    assert.equal(lock.packages['node_modules/ponytail'], undefined);
  });
});
