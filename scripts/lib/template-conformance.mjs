// scripts/lib/template-conformance.mjs — planning artifacts must follow bundled templates.
// Historical changes/* artifacts and docs/examples/ are evidence, not formats; these checks
// catch non-template section structures before a plan is presented for approval.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseTasks } from './task-parser.mjs';

const HEADING = /^(#{1,6})\s+(.+?)\s*$/;
const FENCE = /^\s*(```|~~~)/;

function parseDocument(content) {
  const lines = content.split(/\r?\n/);
  const headings = [];
  let fence = null;
  for (let line = 0; line < lines.length; line += 1) {
    const text = lines[line];
    const fenceMatch = text.match(FENCE);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (fence === null) fence = marker;
      else if (fence === marker) fence = null;
      continue;
    }
    if (fence) continue;
    const match = text.match(HEADING);
    if (match) headings.push({ level: match[1].length, text: match[2].trim(), line });
  }
  return { lines, headings };
}

function sectionHasContent(doc, heading) {
  let end = doc.lines.length;
  for (const next of doc.headings) {
    if (next.line > heading.line && next.level <= heading.level) {
      end = next.line;
      break;
    }
  }
  return doc.lines.slice(heading.line + 1, end).some(line => {
    const trimmed = line.trim();
    return trimmed.length > 0 && !HEADING.test(trimmed);
  });
}

function checkSection(doc, spec) {
  const levels = spec.levels ?? [2];
  const candidates = doc.headings.filter(heading =>
    levels.includes(heading.level)
    && spec.pattern.test(heading.text)
    && (!spec.exclude || !spec.exclude.test(heading.text)));
  if (!candidates.length) return `missing template section "${spec.label}"`;
  if (!candidates.some(heading => sectionHasContent(doc, heading))) {
    return `template section "${spec.label}" is empty`;
  }
  return null;
}

const PROPOSAL_SECTIONS = [
  { label: '## 背景（Why）', pattern: /\bwhy\b|背景/i },
  { label: '## 变更内容（What Changes）', pattern: /what\s+changes|变更内容/i },
  { label: '## 范围（Scope）', pattern: /\bscope\b|范围/i, exclude: /in[-\s]?scope|out[-\s]?of[-\s]?scope|范围内|范围外/i },
  { label: '### 范围内（In Scope）', pattern: /in[-\s]?scope|范围内/i, levels: [2, 3] },
  { label: '### 范围外（Out of Scope）', pattern: /out[-\s]?of[-\s]?scope|范围外/i, levels: [2, 3] },
  { label: '## 影响与验证', pattern: /影响.*验证|impact\s*(?:and|&|\/)\s*verif|verification\s*(?:and|&|\/)\s*impact/i },
];

const DESIGN_SECTIONS = [
  { label: '## 受影响能力（Affected Capabilities）', pattern: /受影响能力|affected\s+capabilities/i },
  { label: '## 已知事实与约束', pattern: /已知事实.*约束|known\s+facts?\s*(?:and|&|\/)\s*constraints?/i },
  { label: '## 目标与非目标', pattern: /目标.*非目标|goals?\s*(?:and|&|\/)\s*non[-\s]?goals?/i },
  { label: '## 决策（Decisions）', pattern: /决策|decisions?/i },
  { label: '## 风险与验证', pattern: /风险.*验证|risks?\s*(?:and|&|\/)\s*verif/i },
];

const TASK_SECTIONS = [
  { label: '## 交付与证明', pattern: /交付与证明|deliverables?\s*(?:and|&|\/)\s*proof/i },
  { label: '## 任务', pattern: /任务|tasks?/i },
];

function templateHint(templateFile) {
  return `Read it with \`ssf runtime asset read templates/${templateFile}\`; do not copy historical changes/* or docs/examples/ structure.`;
}

function validateArtifact(file, content, templateFile, sections) {
  const doc = parseDocument(content);
  const issues = [];
  for (const spec of sections) {
    const failure = checkSection(doc, spec);
    if (failure) issues.push(`${file} must follow templates/${templateFile}: ${failure}. ${templateHint(templateFile)}`);
  }
  if (file === 'tasks.md') {
    const tasks = parseTasks(content);
    const invalidIds = tasks.some(task => !task.id);
    const duplicateIds = new Set(tasks.map(task => task.id).filter(Boolean)).size !== tasks.filter(task => task.id).length;
    if (!tasks.length || invalidIds || duplicateIds) {
      issues.push(`${file} must follow templates/${templateFile}: task list needs unique numbered checkbox tasks such as "- [ ] **1.1 ...**". ${templateHint(templateFile)}`);
    }
  }
  return issues;
}

/**
 * Validate one planning artifact against its bundled template sections.
 * Returns an array of actionable error strings.
 */
export function validateTemplateArtifact(file, content) {
  if (file === 'proposal.md') return validateArtifact(file, content, 'proposal.md', PROPOSAL_SECTIONS);
  if (file === 'design.md') return validateArtifact(file, content, 'design.md', DESIGN_SECTIONS);
  if (file === 'tasks.md') return validateArtifact(file, content, 'tasks.md', TASK_SECTIONS);
  throw new Error(`Unknown planning artifact: ${file}`);
}

/**
 * Inspect every present planning artifact in a change directory.
 * Missing files are handled by the caller's completeness checks.
 */
export function inspectTemplateConformance(changeDir) {
  const issues = [];
  for (const file of ['proposal.md', 'design.md', 'tasks.md']) {
    const path = join(changeDir, file);
    if (!existsSync(path)) continue;
    for (const message of validateTemplateArtifact(file, readFileSync(path, 'utf8'))) {
      issues.push({ path: file, message });
    }
  }
  return { valid: issues.length === 0, issues };
}
