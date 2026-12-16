// scripts/lib/planned-approval.mjs — two-phase human approval for planned changes.
//
// A planned change may enter executing only after the user has seen the current
// planning artifacts and explicitly approved them. The CLI cannot read the chat,
// so it binds the approval to content hashes and records the user's own words in
// a separate receipt. This makes "start without showing the plan" fail closed and
// makes any post-approval edit invalidate the approval.
//
// Approval also requires a complete planning set: proposal, design, tasks and one
// delta spec per capability declared in design's affected-capability section. A
// docs/config-only change may opt out with an explicit, described minimal plan.
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, sep } from 'node:path';
import { getOverlayPaths } from './sdd-overlay.mjs';
import { computeArtifactsHash } from './hash.mjs';
import { findCanonicalSpecFiles } from './spec-paths.mjs';
import { hashReceipt } from './execution-recommendation.mjs';
import { inspectTemplateConformance } from './template-conformance.mjs';

const HASH_PATTERN = /^sha256:[0-9a-f]{64}$/i;
const TOKEN_PATTERN = /^[0-9a-f]{32,128}$/i;
const SINGLE_LINE = /^[^\p{Cc}\p{Zl}\p{Zp}]+$/u;
const AFFECTED_HEADING = /^##\s+.*(?:受影响能力|Affected Capabilities).*$/i;
const AFFECTED_BULLET = /^[-*]\s+(.+?)\s*$/;
const CAPABILITY_NAME = /^[a-z0-9][a-z0-9-]*$/;

function toPosix(value) {
  return value.split(sep).join('/');
}

function fileSha256(file) {
  return `sha256:${createHash('sha256').update(readFileSync(file)).digest('hex')}`;
}

function hasText(file) {
  return existsSync(file) && readFileSync(file, 'utf8').trim().length > 0;
}

function specCapability(changeDir, file) {
  return toPosix(relative(join(changeDir, 'specs'), dirname(file)));
}

/**
 * Read the capability list from design.md. Returns null when the section is
 * absent, so callers can distinguish "no declaration" from "empty declaration".
 */
export function parseAffectedCapabilities(designText) {
  const lines = designText.split(/\r?\n/);
  const start = lines.findIndex(line => AFFECTED_HEADING.test(line.trim()));
  if (start < 0) return null;
  const names = [];
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^##\s+/.test(lines[index])) break;
    const match = lines[index].match(AFFECTED_BULLET);
    if (!match) continue;
    const name = match[1].replace(new RegExp(String.fromCharCode(96), 'g'), '').trim().split(/[\s,，:：—–]+/)[0];
    if (name) names.push(name);
  }
  return [...new Set(names)];
}

/**
 * Every planning file with its current hash. Missing files stay in the list so
 * the approval request can show what the user is approving and what is absent.
 */
export function planInventory(changeDir) {
  const entries = [];
  const add = file => entries.push({
    path: toPosix(relative(changeDir, file)),
    present: hasText(file),
    sha256: existsSync(file) ? fileSha256(file) : null,
  });
  add(join(changeDir, 'proposal.md'));
  add(join(changeDir, 'design.md'));
  for (const file of findCanonicalSpecFiles(changeDir)) add(file);
  add(join(changeDir, 'tasks.md'));
  return entries;
}

/**
 * Completeness is deliberately not inferred from the hash: computeArtifactsHash
 * accepts any single present file, so a proposal-only plan would otherwise pass.
 */
export function inspectPlanCompleteness(changeDir) {
  const artifacts = planInventory(changeDir);
  const missing = artifacts.filter(artifact => !artifact.present).map(artifact => artifact.path);
  const errors = [];

  const designPath = join(changeDir, 'design.md');
  let capabilities = [];
  if (hasText(designPath)) {
    const parsed = parseAffectedCapabilities(readFileSync(designPath, 'utf8'));
    if (parsed === null) {
      errors.push('design.md needs a "## 受影响能力（Affected Capabilities）" section');
    } else if (parsed.length === 0) {
      errors.push('the affected-capability list in design.md is empty');
    }
    const invalid = (parsed ?? []).filter(name => !CAPABILITY_NAME.test(name));
    if (invalid.length) errors.push(`invalid affected capability name(s): ${invalid.join(', ')} (use kebab-case)`);
    capabilities = (parsed ?? []).filter(name => CAPABILITY_NAME.test(name));
  }

  const specCapabilities = [...new Set(
    findCanonicalSpecFiles(changeDir).filter(file => hasText(file)).map(file => specCapability(changeDir, file)),
  )];
  for (const capability of capabilities) {
    if (!specCapabilities.includes(capability)) missing.push(`specs/${capability}/spec.md`);
  }
  for (const capability of specCapabilities) {
    if (!capabilities.includes(capability)) {
      errors.push(`specs/${capability}/spec.md is not declared in design.md affected capabilities`);
    }
  }

  const templateErrors = inspectTemplateConformance(changeDir).issues.map(issue => issue.message);
  const uniqueMissing = [...new Set(missing)];
  return {
    complete: uniqueMissing.length === 0 && errors.length === 0 && templateErrors.length === 0,
    missing: uniqueMissing,
    errors,
    templateErrors,
    capabilities,
    artifacts,
  };
}

function templateFailure(inspection) {
  return [
    'Planning artifacts must follow the bundled SSF templates.',
    ...(inspection.templateErrors?.length ? [inspection.templateErrors.join(' ')] : []),
  ].join(' ');
}

function completenessFailure(inspection) {
  const details = [];
  if (inspection.missing.length) details.push(`missing or empty: ${inspection.missing.join(', ')}`);
  details.push(...inspection.errors);
  if (inspection.templateErrors?.length) details.push(...inspection.templateErrors);
  return [
    'Planned approval requires the complete planning set: proposal.md, design.md, tasks.md, and one non-empty specs/<capability>/spec.md for every capability declared in the design.md "## 受影响能力（Affected Capabilities）" section.',
    ...(details.length ? [`${details.join('; ')}.`] : []),
    'For a docs, config or tooling-only change, rerun with --minimal-plan "<one-line description of the change>" to record the exemption explicitly.',
  ].join(' ');
}

function normalizeMinimalPlan(value) {
  if (value === undefined || value === null || value === false) return null;
  const description = typeof value === 'string' ? value.trim() : '';
  if (!description || !SINGLE_LINE.test(description)) {
    throw new Error('--minimal-plan must contain a non-empty single-line description of the change');
  }
  return description;
}

export function assertPlannablePlan(changeDir, options = {}) {
  const description = normalizeMinimalPlan(options.minimalPlan);
  const inspection = inspectPlanCompleteness(changeDir);
  if (inspection.templateErrors.length) throw new Error(templateFailure(inspection));
  if (!description && !inspection.complete) throw new Error(completenessFailure(inspection));
  return {
    ...inspection,
    minimal_plan: Boolean(description),
    minimal_plan_description: description,
  };
}

export function proposalSha256(changeDir) {
  const file = join(changeDir, 'proposal.md');
  if (!existsSync(file)) throw new Error('proposal.md is required before planned approval');
  return fileSha256(file);
}

export function currentPlanHashes(changeDir) {
  return {
    proposal_sha256: proposalSha256(changeDir),
    artifacts_hash: computeArtifactsHash(changeDir),
  };
}

function isTimestamp(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)
    && Number.isFinite(Date.parse(value));
}

function readRecord(filePath, label) {
  if (!existsSync(filePath)) {
    return { exists: false, valid: false, record: null, failures: [`${label} is missing`] };
  }
  try {
    const record = JSON.parse(readFileSync(filePath, 'utf8'));
    const failures = validateStructure(record, label);
    if (record?.hash !== hashReceipt(record)) failures.push(`${label} hash mismatch`);
    return { exists: true, valid: failures.length === 0, record, failures };
  } catch (error) {
    return { exists: true, valid: false, record: null, failures: [error.message] };
  }
}

function validateStructure(record, label) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return [`${label} must be a JSON object`];
  }
  const failures = [];
  if (record.schema_version !== 1) failures.push(`${label} schema_version must be 1`);
  if (!HASH_PATTERN.test(record.proposal_sha256 ?? '')) failures.push(`${label} proposal_sha256 is invalid`);
  if (!HASH_PATTERN.test(record.artifacts_hash ?? '')) failures.push(`${label} artifacts_hash is invalid`);
  if (record.minimal_plan !== undefined && typeof record.minimal_plan !== 'boolean') {
    failures.push(`${label} minimal_plan must be a boolean`);
  }
  if (record.minimal_plan === true
    && (typeof record.minimal_plan_description !== 'string' || !SINGLE_LINE.test(record.minimal_plan_description))) {
    failures.push(`${label} minimal_plan_description must be non-empty single-line text`);
  }
  if (record.capabilities !== undefined && !Array.isArray(record.capabilities)) {
    failures.push(`${label} capabilities must be an array`);
  }
  if (record.artifacts !== undefined && !Array.isArray(record.artifacts)) {
    failures.push(`${label} artifacts must be an array`);
  }
  if (label === 'approval-pending') {
    if (!TOKEN_PATTERN.test(record.token ?? '')) failures.push('approval-pending token is invalid');
    if (!isTimestamp(record.requested_at)) failures.push('approval-pending requested_at is invalid');
  } else {
    if (typeof record.approval_quote !== 'string' || !SINGLE_LINE.test(record.approval_quote)) {
      failures.push('approval approval_quote must be non-empty single-line text');
    }
    if (!isTimestamp(record.approved_at)) failures.push('approval approved_at is invalid');
  }
  return failures;
}

function writeRecord(filePath, record) {
  const stored = { ...record, hash: hashReceipt(record) };
  mkdirSync(dirname(filePath), { recursive: true });
  const temporary = `${filePath}.tmp-${process.pid}-${randomBytes(6).toString('hex')}`;
  writeFileSync(temporary, `${JSON.stringify(stored, null, 2)}\n`, 'utf8');
  renameSync(temporary, filePath);
  return stored;
}

export function readPendingApproval(changeDir) {
  return readRecord(getOverlayPaths(changeDir).approvalPending, 'approval-pending');
}

export function readApprovalReceipt(changeDir) {
  return readRecord(getOverlayPaths(changeDir).approval, 'approval');
}

/**
 * Create (or reuse) the pending approval request for the current planning
 * artifacts. A new request is issued whenever the artifacts changed, so the
 * token the user was shown always belongs to one concrete plan snapshot.
 */
export function ensurePendingApproval(changeDir, options = {}) {
  const plan = assertPlannablePlan(changeDir, options);
  const current = currentPlanHashes(changeDir);
  const existing = readPendingApproval(changeDir);
  const sameOptOut = existing.valid
    && Boolean(existing.record.minimal_plan) === plan.minimal_plan
    && (existing.record.minimal_plan_description ?? null) === plan.minimal_plan_description;
  if (existing.valid
    && sameOptOut
    && existing.record.proposal_sha256 === current.proposal_sha256
    && existing.record.artifacts_hash === current.artifacts_hash) {
    return existing.record;
  }
  return writeRecord(getOverlayPaths(changeDir).approvalPending, {
    schema_version: 1,
    proposal_sha256: current.proposal_sha256,
    artifacts_hash: current.artifacts_hash,
    token: randomBytes(16).toString('hex'),
    requested_at: new Date().toISOString(),
    change_name: basename(changeDir),
    minimal_plan: plan.minimal_plan,
    minimal_plan_description: plan.minimal_plan_description,
    capabilities: plan.capabilities,
    artifacts: plan.artifacts,
  });
}

/**
 * Record the user's approval for the pending request. The receipt is bound to
 * both the proposal-only hash and the full planning artifact hash, so editing
 * proposal.md, tasks.md, specs or design after approval invalidates it.
 */
export function recordApproval(changeDir, { proposalHash, artifactsHash = null, token, quote }) {
  const current = currentPlanHashes(changeDir);
  const pending = readPendingApproval(changeDir);
  if (!pending.exists || !pending.valid) {
    throw new Error('No valid pending approval request; run workflow start <dir> --path planned first');
  }
  if (pending.record.proposal_sha256 !== current.proposal_sha256
    || pending.record.artifacts_hash !== current.artifacts_hash) {
    throw new Error('Planning artifacts changed after the approval request; rerun workflow start <dir> --path planned to register the current plan');
  }
  if (pending.record.minimal_plan !== true) {
    const completeness = inspectPlanCompleteness(changeDir);
    if (!completeness.complete) {
      throw new Error(`${completenessFailure(completeness)} This pending request predates the completeness gate; rerun workflow start <dir> --path planned.`);
    }
  }
  if (proposalHash !== current.proposal_sha256) {
    throw new Error('--proposal-hash does not match the current proposal.md');
  }
  if (artifactsHash !== null) {
    if (!HASH_PATTERN.test(artifactsHash)) throw new Error('--artifacts-hash must be sha256:<64 hex characters>');
    if (artifactsHash !== current.artifacts_hash) {
      throw new Error('--artifacts-hash does not match the current planning snapshot');
    }
  }
  if (token !== pending.record.token) {
    throw new Error('--token does not match the pending approval request');
  }
  if (typeof quote !== 'string' || !SINGLE_LINE.test(quote)) {
    throw new Error("--approval-quote must be the user's non-empty single-line approval");
  }
  const receipt = writeRecord(getOverlayPaths(changeDir).approval, {
    schema_version: 1,
    proposal_sha256: current.proposal_sha256,
    artifacts_hash: current.artifacts_hash,
    approval_quote: quote,
    approved_at: new Date().toISOString(),
    change_name: basename(changeDir),
    token_sha256: `sha256:${createHash('sha256').update(token).digest('hex')}`,
    minimal_plan: pending.record.minimal_plan === true,
    minimal_plan_description: pending.record.minimal_plan_description ?? null,
    capabilities: pending.record.capabilities ?? [],
    artifacts: pending.record.artifacts ?? [],
  });
  rmSync(getOverlayPaths(changeDir).approvalPending, { force: true });
  return receipt;
}

/**
 * Inspect whether the current planning artifacts are covered by a valid
 * approval. Status is one of: valid, stale (content changed after approval),
 * invalid (receipt tampered or malformed), missing.
 */
export function inspectApproval(changeDir) {
  const current = currentPlanHashes(changeDir);
  const approval = readApprovalReceipt(changeDir);
  const pending = readPendingApproval(changeDir);
  const pendingRecord = pending.valid ? pending.record : null;
  if (!approval.exists) {
    return { status: 'missing', current, receipt: null, pending: pendingRecord, failures: approval.failures };
  }
  if (!approval.valid) {
    return { status: 'invalid', current, receipt: approval.record, pending: pendingRecord, failures: approval.failures };
  }
  const proposalMatches = approval.record.proposal_sha256 === current.proposal_sha256;
  const artifactsMatch = approval.record.artifacts_hash === current.artifacts_hash;
  const failures = [];
  if (!proposalMatches) failures.push('proposal.md changed after approval');
  if (!artifactsMatch) failures.push('planning artifacts changed after approval');
  return {
    status: proposalMatches && artifactsMatch ? 'valid' : 'stale',
    current,
    receipt: approval.record,
    pending: pendingRecord,
    failures,
  };
}

/**
 * Audit view for workflow show: the current hashes always come from disk; the
 * quote, artifacts and opt-out come from whichever record represents the plan.
 */
export function describeApproval(changeDir) {
  const inspection = inspectApproval(changeDir);
  const source = inspection.receipt ?? inspection.pending ?? null;
  return {
    status: inspection.status,
    proposal_sha256: inspection.current.proposal_sha256,
    artifacts_hash: inspection.current.artifacts_hash,
    approval_quote: inspection.receipt?.approval_quote ?? null,
    approved_at: inspection.receipt?.approved_at ?? null,
    minimal_plan: Boolean(source?.minimal_plan),
    minimal_plan_description: source?.minimal_plan_description ?? null,
    capabilities: source?.capabilities ?? [],
    artifacts: source?.artifacts ?? [],
    failures: inspection.failures,
  };
}
