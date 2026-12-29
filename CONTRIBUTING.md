# Contributing

Thanks for considering a contribution to `spec-superflow`.

Read [the overview](README.md) and [the workflow guide](templates/v3.md). Keep the six skills independent. Bounded tasks should need no workflow files, commands or fixed sequence. Put deterministic checks in the bundled CLI and load reference materials only where needed.

Use `npm run build` before `npm test`. Include a focused regression for changed behavior. If you change a runtime asset, update its allowlist, callers and installer tests.

## Repository Conventions

### Repository Artifact Boundaries

`docs/examples/` is the public location for complete example change sets.
The following root-local paths are working artifacts and must remain local and
uncommitted:

- `changes/`
- `.superpowers/`
- `docs/superpowers/`
- `contest-2026/`
- `scripts/sdd-workspace/`

### Prefer operational wording

Skill text should help an agent decide:

- when to trigger
- what to inspect
- what to block
- what to do next

Avoid vague motivational language when an operational rule would be clearer.

## Pull Request Guidance

When opening a change, explain:

- what problem you are solving
- which workflow stage or artifact is affected
- whether any behavior, trigger logic, or guardrails changed
- whether docs and examples were updated to match

## Quality Checklist

Before submitting:

- remove placeholder text like `TODO` or `TBD`
- verify all markdown links still make sense
- keep README and docs/README_en.md aligned when behavior changes
- keep example indexes aligned with actual example folders
- update `CHANGELOG.md` for user-visible repository changes
- review `docs/release-checklist.md` if the change affects release readiness

## Large Changes

If you want to make a major workflow or architecture change, start by writing a design note in:

- `docs/`

Then update the relevant skills, templates, and examples together so the repository stays coherent.
