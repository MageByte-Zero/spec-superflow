# AGENTS.md

This file provides guidance to Codex (codex.ai) when working with code in this repository.

## Spec Superflow 3.0

Use only on explicit request. Work in the current checkout. Bounded work needs no workflow artifacts or commands. For complex delivery, record evidence and handoff in tasks.md. Reconcile with actual code and effects on recovery. Verify behavior independently of local checks. Obtain separate authorization for protected actions, delegation and Git operations.

This plugin is self-contained. See [platform matrix](docs/platform-matrix.md) for distribution.

## Commands

```bash
# Build TypeScript
npm run build

# Run integration tests
npm test

# Run single test (Node 20+ native test runner)
node --test --test-name-pattern="parseDeltaSpec" tests/e2e.test.mjs

# Validate artifacts (uses docs/examples/ data)
npm run validate
```

## Architecture

### Source Code (`src/`)

TypeScript interfaces + regex-based parsers. Compiles to `dist/` (ES2022 + NodeNext + strict).

- `schema/` — Type definitions: `base.ts` (Requirement, Scenario), `change.ts` (Delta operations), `spec.ts`
- `parsing/` — `requirement-blocks.ts` parses delta spec markdown. `change-parser.ts` extracts `## Why` + `## What Changes` + delta sections from proposal markdown.
- `validation/` — `validator.ts` validates artifacts against schema rules. `constants.ts` holds thresholds. All public API re-exported from `src/index.ts`.

### Validation Rules

- **spec.md**: Each Requirement must contain `SHALL` or `MUST`, at least 1 `#### Scenario:` block
- **Delta spec**: ADDED/MODIFIED must have requirement text + scenarios; cross-section conflicts blocked
- **proposal.md**: `## Why` ≥ 50 characters, `## What Changes` cannot be empty
- `Validator` returns `ValidationReport` with `{valid, issues: [{level, path, message}], summary}`. Strict mode treats warnings as errors.

### Skills and workflow

Load only the relevant skill. Use workflow-start for implementation, delivery, recovery or a general request. Specialists work directly without a mandatory first step. For persistent work, use `init changes/<name>` once in a new directory. Use `init <dir> --extend` to add safeguards without resetting evidence. `scripts/lib/v3.mjs` owns identity, scope, approval and task facts. `scripts/lib/cmd-sync.mjs` checks baselines, previews and applies authorized Delta updates. Keep validation and publication separate.

### Runtime and supporting assets

`scripts/spec-superflow.mjs` is the bundled CLI. Source skills use `SSF` as a placeholder for this runtime, never an arbitrary binary from PATH. Runtime references are read through its allowlisted `runtime asset read` command. Preserve this access path when moving guidance: installers must carry both skills and referenced assets.

`templates/v3.md` describes optional materials and operations. Hooks only supply recovery pointers for active changes. The fixtures in docs/examples exercise the parser.

## Design Decisions

- **`dist/` is committed** — the plugin is consumed via skills and scripts, not as an npm package. Tracking `dist/` lets validation scripts work immediately after cloning.
- **Tests import from `dist/`, not `src/`** — always run `npm run build` before `npm test`.
- **Content-level stale detection** — approval binds selected paths and contents. Mutable task progress is independent.
- **Self-contained** — does not require OpenSpec or Superpowers to be installed. Absorbed concepts are reimplemented here.
- **Zero runtime dependencies** — only TypeScript as devDependency.
- **Multi-platform, single source** — Same 6 skills across Claude Code, Cursor, Codex CLI/App, Copilot CLI, Gemini CLI, OpenCode, WorkBuddy, and Trae. Platform-specific wiring is isolated to hooks, plugin manifests, local skill directories, and installers (`.claude-plugin/`, `.cursor-plugin/`, `.codex-plugin/`, `.github/plugin/`, `.opencode/`, `.agents/`, `gemini-extension.json`, `scripts/lib/cmd-install-workbuddy.mjs`).

## CI/CD (`.github/workflows/ci.yml`)

- **Push/PR to `main`**: Build + test on a Node 20/22 matrix + Plugin Scanner
- **Tag push `v*`**: Build + test → `gh release create` → `npm publish --provenance --access public`
- npm trusts `MageByte-Zero/spec-superflow` workflow `ci.yml` via OIDC. Use Node 24 and `id-token: write` without a stored npm token. Manual dispatch on main verifies authentication only.

## Testing

Tests import from `dist/index.js` (compiled output), not source. Run `npm run build` before `npm test`.

Test data lives in `docs/examples/` — real proposal/spec/design artifacts from `add-dark-mode` and `refactor-auth-boundary` scenarios.

## Release Checklist

Refer to `docs/release-checklist.md` before publishing. Key items:
- Keep `README.md`, `docs/README_en.md`, `INSTALL.md`, `CHANGELOG.md`, and all plugin manifests/installers in sync. Use `ssf version <semver>`.
- Validate example data and run v3 public CLI tests.
- No stray `TODO` or `TBD` markers
- `package.json` version matches `.claude-plugin/plugin.json` version
