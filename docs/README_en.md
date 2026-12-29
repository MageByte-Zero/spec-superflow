<h1 align="center">spec-superflow</h1>

<p align="center"><strong>On-demand engineering skills and recoverable handoffs</strong></p>

<p align="center">
  <a href="../LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License"></a>
  <a href="https://github.com/MageByte-Zero/spec-superflow/stargazers"><img src="https://img.shields.io/github/stars/MageByte-Zero/spec-superflow" alt="GitHub Stars"></a>
  <a href="https://www.npmjs.com/package/spec-superflow"><img src="https://img.shields.io/npm/v/spec-superflow" alt="npm version"></a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> · <a href="#materials">Materials</a> · <a href="#installation">Installation</a> · <a href="#commands">Commands</a> · <a href="../README.md">中文</a>
</p>

---

Current: `v3.0.0`

Opt in explicitly. This plugin combines OpenSpec-style deltas with Superpowers verification practices. No runtime dependencies.

## Quick start

Use `workflow-start` for implementation, delivery checks, recovery or general requests. Call a specialist directly when needed. There is no fixed sequence.

- `need-explorer` resolves consequential ambiguity.
- `spec-writer` addresses requirements and architecture. Load design references only for open questions.
- `bug-investigator` isolates difficult failures.
- `code-reviewer` independently examines designs or changes.
- `spec-merger` previews and applies separately authorized baseline updates.

A bounded fix needs no workflow files or commands. Verify the original failure and scope. For design or review alone, use the project document and stop at the requested boundary.

## Materials

Reuse existing project documents and checklists. Use plain Markdown. Keep acceptance in spec.md, architecture decisions and domain tradeoffs in design.md, and complex deliverables, evidence and handoff in tasks.md. Check access before handing off ignored files.

## Commands

Use the bundled CLI. For CLI recovery, formal approval or publication initialize a new change once. For example, to hand off work across sessions run

```bash
ssf init changes/limit --tasks
# Write changes/limit/tasks.md
# Only after context loss or takeover
ssf resume changes/limit --json
# Once at delivery, includes validate
ssf workflow check changes/limit --json
```

Use `ssf init changes/limit --extend --tasks --approval spec` to add safeguards without resetting progress. Record new baselines before drafting their Deltas. For complex work, reference identifiers like `[R1]` on both a Spec bullet and a task line. Recovery reports missing references and partial results even on error. Keep one short checkbox per outcome and update a single `## Handoff` in place with missing decisions, failures, constraints, receipts and evidence pointers. Use validate for drafts. The delivery check includes local and Delta validation and omits the handoff body. Reuse unchanged evidence. When critical test expectations change, replay original assertions against the new implementation in isolation or report the gap. The CLI does not run project tests. Publication needs hard links and a short project lock. Preserve recovery directories after conflicts.

Add `--approval spec,design` at initialization for formal approval of those files. Task progress stays independent. For publication capture each capability with `--base <name>` before work. Compare `sync <dir> --preview` against the original baseline. Only use `sync <dir> --apply <digest>` after verifying behavior and permission. A local check alone cannot establish acceptance. See the [bundled guide](../templates/v3.md).

## Installation

Use Node.js 20 or later. Until your channel offers v3, use the local source as described in [INSTALL.md](../INSTALL.md). Verify the bundled CLI version before use.

**Upgrading from v2**. Keep your existing task files. Start new work in a fresh directory. v3 does not migrate or resume older tasks. Upgrade the skills and CLI together and check that only the six skills above are active.

### Claude Code

```bash
/plugin marketplace add MageByte-Zero/spec-superflow
/plugin install spec-superflow@spec-superflow
```

### OpenAI Codex CLI / App

```bash
codex plugin marketplace add MageByte-Zero/spec-superflow --ref v3.0.0
codex plugin add spec-superflow@spec-superflow
```

Codex does not enable SessionStart injection. Call the requested specialist directly or use `workflow-start` for implementation, delivery and recovery.

### Cursor

```bash
npx spec-superflow@latest install-cursor
```

### GitHub Copilot CLI

```bash
copilot plugin marketplace add MageByte-Zero/spec-superflow
copilot plugin install spec-superflow@spec-superflow
```

### Gemini CLI

```bash
gemini extensions install https://github.com/MageByte-Zero/spec-superflow
```

### CatPaw (妙手, import preview)

```bash
node scripts/spec-superflow.mjs package-catpaw ./catpaw-spec-superflow
```

Import the generated folder from CatPaw's Skills page. It contains the matching CLI and all six independent skills. Reimport the whole folder when upgrading. Package structure and local CLI behavior have been tested. CatPaw client acceptance is pending.

The project also supports 19 AI coding platforms. See [INSTALL.md](../INSTALL.md) for every installer and uninstall path, and the [platform matrix](platform-matrix.md) for capability differences.

## Development

```bash
npm install
npm run build
npm test
npm run validate
npm run check-versions
```

See [CONTRIBUTING.md](../CONTRIBUTING.md) and [CHANGELOG.md](../CHANGELOG.md).

## License

[MIT](../LICENSE)
