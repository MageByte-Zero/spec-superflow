import { normalizeTaskCheckboxes } from './task-parser.mjs';
export { normalizeTaskCheckboxes } from './task-parser.mjs';
// scripts/lib/hash.mjs — SHA256 artifact hashing for fast staleness detection
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { findCanonicalSpecFiles } from './spec-paths.mjs';

function toPosix(value) {
  return value.split(path.sep).join('/');
}

// Bind each artifact's relative path, byte length and content boundary into the
// same digest. Content-only concatenation lets an unchanged spec keep its old
// approval after moving to another capability directory, and lets two files
// collide by shifting bytes across their boundary.
function updateArtifact(hash, relativePath, content) {
  hash.update(Buffer.from(`path:${relativePath}\n`, 'utf8'));
  hash.update(Buffer.from(`size:${content.length}\n`, 'utf8'));
  hash.update(content);
  hash.update(Buffer.from('\n', 'utf8'));
}

// Compute a joint SHA256 hash of all 4 planning artifacts.
// Input: proposal.md + specs/*/spec.md (sorted by relative path) + design.md + tasks.md
export function computeArtifactsHash(changeDir) {
  const hash = crypto.createHash('sha256');
  let hasContent = false;

  // proposal.md
  const proposal = path.join(changeDir, 'proposal.md');
  if (fs.existsSync(proposal)) {
    updateArtifact(hash, 'proposal.md', fs.readFileSync(proposal));
    hasContent = true;
  }

  // specs/*/spec.md (sorted for deterministic output)
  for (const f of findCanonicalSpecFiles(changeDir)) {
    updateArtifact(hash, toPosix(path.relative(changeDir, f)), fs.readFileSync(f));
    hasContent = true;
  }

  // design.md
  const design = path.join(changeDir, 'design.md');
  if (fs.existsSync(design)) {
    updateArtifact(hash, 'design.md', fs.readFileSync(design));
    hasContent = true;
  }

  // tasks.md
  const tasks = path.join(changeDir, 'tasks.md');
  if (fs.existsSync(tasks)) {
    updateArtifact(hash, 'tasks.md', Buffer.from(normalizeTaskCheckboxes(fs.readFileSync(tasks, 'utf-8')), 'utf8'));
    hasContent = true;
  }

  return hasContent ? `sha256:${hash.digest('hex')}` : null;
}

// Legacy digest recorded by pre-approval-gate plans: content concatenation
// without relative paths, byte lengths or file boundaries. Checked only to
// recognize an unchanged pre-upgrade snapshot; it never authorizes new work.
export function computeLegacyArtifactsHash(changeDir) {
  const hash = crypto.createHash('sha256');
  let hasContent = false;

  const proposal = path.join(changeDir, 'proposal.md');
  if (fs.existsSync(proposal)) {
    hash.update(fs.readFileSync(proposal, 'utf-8'));
    hasContent = true;
  }

  for (const f of findCanonicalSpecFiles(changeDir)) {
    hash.update(fs.readFileSync(f, 'utf-8'));
    hasContent = true;
  }

  const design = path.join(changeDir, 'design.md');
  if (fs.existsSync(design)) {
    hash.update(fs.readFileSync(design, 'utf-8'));
    hasContent = true;
  }

  const tasks = path.join(changeDir, 'tasks.md');
  if (fs.existsSync(tasks)) {
    hash.update(normalizeTaskCheckboxes(fs.readFileSync(tasks, 'utf-8')));
    hasContent = true;
  }

  return hasContent ? `sha256:${hash.digest('hex')}` : null;
}

// True only for an unchanged pre-upgrade snapshot: the stored digest equals
// the legacy content-only digest for the current files and is not the current
// path-bound digest. A changed legacy plan fails both checks.
export function isLegacyArtifactsSnapshot(changeDir, storedHash) {
  if (typeof storedHash !== 'string') return false;
  if (storedHash === computeArtifactsHash(changeDir)) return false;
  return storedHash === computeLegacyArtifactsHash(changeDir);
}

// Task completion is execution progress, not planning scope. Normalize only
// complete Markdown task lines; headings, prose, malformed lines, and task
// text continue to participate in stale-plan detection unchanged.


// Compute SHA256 hash of execution-contract.md alone.
export function computeContractHash(changeDir) {
  const contract = path.join(changeDir, 'execution-contract.md');
  if (!fs.existsSync(contract)) return null;
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(contract, 'utf-8'));
  return `sha256:${hash.digest('hex')}`;
}

// Fast staleness check: both the planning inputs and approved contract body
// must still match the hashes recorded in workflow state.
export function isContractFresh(changeDir) {
  const stateFile = path.join(changeDir, '.spec-superflow.yaml');
  if (!fs.existsSync(stateFile)) return false;

  const raw = fs.readFileSync(stateFile, 'utf-8');
  const storedArtifactsHash = extractYamlField(raw, 'artifacts_hash');
  const storedContractHash = extractYamlField(raw, 'contract_hash');
  if (!storedArtifactsHash || !storedContractHash) return false;

  return storedArtifactsHash === computeArtifactsHash(changeDir)
    && storedContractHash === computeContractHash(changeDir);
}

function extractYamlField(content, field) {
  for (const line of content.split('\n')) {
    const match = line.match(new RegExp(`^${field}:\\s*(.*)`));
    if (match) {
      const val = match[1].trim();
      return val === 'null' || val === '' ? null : val;
    }
  }
  return null;
}
