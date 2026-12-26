import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateTemplateArtifact } from '../../scripts/lib/template-conformance.mjs';

const ROOT = process.cwd();
const read = file => readFileSync(join(ROOT, file), 'utf8').replace(/\r\n?/g, '\n');

describe('planning template conformance', () => {
  it('accepts the bundled proposal, design and tasks templates', () => {
    for (const file of ['proposal.md', 'design.md', 'tasks.md']) {
      assert.deepEqual(
        validateTemplateArtifact(file, read(`templates/${file}`)),
        [],
        `templates/${file} must satisfy its own contract`,
      );
    }
  });

  it('rejects historical/custom section headings with template guidance', () => {
    const issues = validateTemplateArtifact('proposal.md',
      '# proposal: demo\n\n## Why\n\nCopied from history.\n\n## What Changes\n\n- Custom format.\n');
    const message = issues.join('\n');
    assert.match(message, /templates\/proposal\.md/);
    assert.match(message, /ssf runtime asset read/);
    assert.match(message, /changes\/\*/);
    assert.match(message, /docs\/examples\//);
  });

  it('rejects empty template sections and non-numbered checkbox tasks', () => {
    const proposal = read('templates/proposal.md')
      .replace('用 2–4 句说明已经观察到的问题、受影响的人或场景，以及现在处理的原因。写事实和影响，\n不要把“提升体验”“增强能力”当作结论。', '');
    assert.match(validateTemplateArtifact('proposal.md', proposal).join('\n'), /template section "## 背景（Why）" is empty/);

    const tasks = '# 实现任务\n\n## 交付与证明\n\n| 批次 | 交付结果 | 依赖 | 证明 |\n|---|---|---|---|\n| 1 | x | 无 | tests |\n\n## 任务\n\n- [ ] no number\n';
    assert.match(validateTemplateArtifact('tasks.md', tasks).join('\n'), /unique numbered checkbox tasks/);
  });

  it('requires workflow-start to point planned drafting at bundled templates', () => {
    const skill = read('skills/workflow-start/SKILL.md');
    assert.match(skill, /SSF runtime asset read/);
    assert.match(skill, /templates\/proposal\.md/);
    assert.match(skill, /templates\/design\.md/);
    assert.match(skill, /templates\/tasks\.md/);
    assert.match(skill, /templates\/spec\.md/);
    assert.match(skill, /never copy the structure of historical `changes\/\*` artifacts or `docs\/examples\/`/);
  });
});
