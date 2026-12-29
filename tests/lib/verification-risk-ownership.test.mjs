import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const MATRIX_PATH = join(process.cwd(), 'docs', 'examples', 'verification-risk-ownership.md');
describe('verification risk ownership matrix', () => {
  it('points to an existing test for each v3 risk', () => {
    const rows = readFileSync(MATRIX_PATH, 'utf8').trim().split(/\r?\n/).slice(2);
    const risks = rows.map(row => {
      const [, risk, file, result] = row.split('|').map(value => value.trim());
      assert.ok(existsSync(file) && result, row);
      return risk;
    });
    assert.deepEqual(risks, ['CLI 退出码', '上下文恢复', '审批范围', '发布回执新鲜度', '多能力写入', '随包运行时']);
  });
});
