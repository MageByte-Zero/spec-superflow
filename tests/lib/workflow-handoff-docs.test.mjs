import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const SKILLS = readdirSync(join(ROOT, 'skills'), { withFileTypes: true }).filter(d => d.isDirectory());

function readSkill(skill) {
  return readFileSync(join(ROOT, 'skills', skill, 'SKILL.md'), 'utf8');
}

describe('concise workflow handoff documentation', () => {
  it('does not duplicate a mandatory report template across skills', () => {
    for (const { name } of SKILLS) assert.doesNotMatch(readSkill(name), /## Standard User-Facing Handoff/);
  });
  it('preserves failures and separates publication from delivery', () => {
    assert.match(readSkill('workflow-start'), /Delivery grants no merge or release/i);
    assert.match(readSkill('workflow-start'), /Report failures and unverified scope/i);
  });
});
