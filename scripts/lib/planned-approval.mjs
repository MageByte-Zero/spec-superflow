// scripts/lib/planned-approval.mjs — two-phase human approval for planned changes.
//
// A planned change may enter executing only after the user has seen the current
// planning artifacts and explicitly approved them. The CLI cannot read the chat,
// so it binds the approval to content hashes and records the user's own words in
// a separate receipt. This makes "start without showing the plan" fail closed and
// makes any post-approval edit invalidate the approval.
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { getOverlayPaths } from './sdd-overlay.mjs';
import { computeArtifactsHash } from './hash.mjs';
import { hashReceipt } from './execution-recommendation.mjs';

const HASH_PATTERN = /^sha256:[0-9a-f]{64}$/i;
const TOKEN_PATTERN = /^[0-9a-f]{32,128}$/i;
const SINGLE_LINE = /^[^\p{Cc}\p{Zl}\p{Zp}]+$/u;

export function proposalSha256(changeDir) {
  const file = join(changeDir, 'proposal.md');
  if (!existsSync(file)) throw new Error('proposal.md is required before planned approval');
  return `sha256:${createHash('sha256').update(readFileSync(file)).digest('hex')}`;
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
export function ensurePendingApproval(changeDir) {
  const current = currentPlanHashes(changeDir);
  const existing = readPendingApproval(changeDir);
  if (existing.valid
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
  });
}

/**
 * Record the user's approval for the pending request. The receipt is bound to
 * both the proposal-only hash and the full planning artifact hash, so editing
 * proposal.md, tasks.md, specs or design after approval invalidates it.
 */
export function recordApproval(changeDir, { proposalHash, token, quote }) {
  const current = currentPlanHashes(changeDir);
  const pending = readPendingApproval(changeDir);
  if (!pending.exists || !pending.valid) {
    throw new Error('No valid pending approval request; run workflow start <dir> --path planned first');
  }
  if (pending.record.proposal_sha256 !== current.proposal_sha256
    || pending.record.artifacts_hash !== current.artifacts_hash) {
    throw new Error('Planning artifacts changed after the approval request; rerun workflow start <dir> --path planned to register the current plan');
  }
  if (proposalHash !== current.proposal_sha256) {
    throw new Error('--proposal-hash does not match the current proposal.md');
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
 * quote and timestamp come from the receipt even when it is stale.
 */
export function describeApproval(changeDir) {
  const inspection = inspectApproval(changeDir);
  return {
    status: inspection.status,
    proposal_sha256: inspection.current.proposal_sha256,
    artifacts_hash: inspection.current.artifacts_hash,
    approval_quote: inspection.receipt?.approval_quote ?? null,
    approved_at: inspection.receipt?.approved_at ?? null,
    failures: inspection.failures,
  };
}
