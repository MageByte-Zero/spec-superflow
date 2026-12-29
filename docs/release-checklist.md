# Release Checklist

Use this checklist before publishing a new version of `spec-superflow`.

## Repository Shape

- `README.md` is current
- `docs/README_en.md` is current
- `INSTALL.md` matches the supported installation story
- `CHANGELOG.md` contains the new release entry
- `LICENSE` is present
- `ssf version <semver>` covers all manifests (JSON) + documentation (Markdown/shell)
- `node scripts/check-version-consistency.mjs` passes (also runs in CI)
- Verify all runtime-dependent canonical skills invoke the CLI bundled with the same release, and local installer output binds them to its bundled `scripts/spec-superflow.mjs`; do not add independent npm version pins to source skills.
- Verify `.github/plugin/marketplace.json` and `.claude-plugin/marketplace.json` versions match

## Workflow Integrity

- Check all six skills and their bundled references. A bounded fix must need no workflow command.
- Exercise a fresh `init --tasks`, a handoff through tasks.md and read-only resume/switch.
- Verify formal approval, revocation, changed scope and missing evidence. Confirm preview never writes and a changed baseline blocks application.
- Verify engineering tests independently of `workflow check`. Report limitations and preserve failures.

## Interrupted publication

- Test competing edits, approval withdrawal between files, permissions and rollback on the target filesystem. Use a filesystem supporting hard links. POSIX mode checks do not certify ACLs or extended attributes.
- After interruption, stop writers. Preserve the affected change and `specs/<capability>/.ssf-*/` directories. Compare `original`, `next`, any `rollback`, the current file and the publication receipt before restoring any file. Resolve divergent edits explicitly.
- Only clear abandoned `changes/.ssf-publish.lock` or `changes/<name>/.ssf-write.lock` after checking ownership, pending writes and recovery evidence. Preview again. Never treat an interrupted run as successful.

## CLI And Config

- `node scripts/spec-superflow.mjs doctor` — all checks pass
- `node scripts/spec-superflow.mjs version <version> --dry-run` — reports all files in sync
- `node scripts/check-version-consistency.mjs` — exits 0
- `node scripts/spec-superflow.mjs --help` — all subcommands listed
- Verify `commands/ssf/resume.md`, `commands/ssf/switch.md`, and `commands/ssf/save.md` are complete canonical Markdown command assets.
- `node --test tests/lib/recovery-command-assets.test.mjs` — scans every command asset for checkout-specific absolute paths; any failure is a release blocker.
- `node scripts/spec-superflow.mjs install-workbuddy --local "$PWD" --dry-run` — finds all 6 skills, all 3 recovery commands, and target paths.
- Run `install-workbuddy` against a temporary home and verify it installs `ssf:resume`, `ssf:switch`, and `ssf:save` as complete command assets.

  ```bash
  # Local release-candidate smoke: never writes ~/.workbuddy or downloads latest.
  SSF_WORKBUDDY_SMOKE_HOME="$(mktemp -d)"
  if grep -R -F "$PWD/" commands/ssf; then
    echo "Canonical command assets contain the local checkout path" >&2
    exit 1
  fi
  node scripts/spec-superflow.mjs install-workbuddy --local "$PWD" --home "$SSF_WORKBUDDY_SMOKE_HOME"
  SSF_WORKBUDDY_PLUGIN="$SSF_WORKBUDDY_SMOKE_HOME/.workbuddy/plugins/marketplaces/cb_teams_marketplace/plugins/spec-superflow"
  test -f "$SSF_WORKBUDDY_PLUGIN/commands/ssf/resume.md"
  test -f "$SSF_WORKBUDDY_PLUGIN/commands/ssf/switch.md"
  test -f "$SSF_WORKBUDDY_PLUGIN/commands/ssf/save.md"
  if grep -R -F "$PWD/" "$SSF_WORKBUDDY_PLUGIN/commands/ssf"; then
    echo "Installed command assets contain the local checkout path" >&2
    exit 1
  fi
  test "$(find "$SSF_WORKBUDDY_PLUGIN/skills" -mindepth 1 -maxdepth 1 -type d | wc -l | tr -d ' ')" = 6
  test -d "$SSF_WORKBUDDY_PLUGIN/scripts"
  test -d "$SSF_WORKBUDDY_PLUGIN/templates"
  test -d "$SSF_WORKBUDDY_PLUGIN/dist"
  test -d "$SSF_WORKBUDDY_PLUGIN/hooks"
  test -f "$SSF_WORKBUDDY_PLUGIN/rules/phase-guard.md"
  test -f "$SSF_WORKBUDDY_PLUGIN/.codebuddy-plugin/plugin.json"
  node --input-type=module -e 'import { readFileSync } from "node:fs"; const settings = JSON.parse(readFileSync(process.argv[1], "utf8")); if (settings.enabledPlugins?.["spec-superflow@cb_teams_marketplace"] !== true) throw new Error("WorkBuddy plugin is not enabled");' "$SSF_WORKBUDDY_SMOKE_HOME/.workbuddy/settings.json"
  node --test tests/lib/cmd-install-workbuddy.test.mjs
  ```
- Run `install-codebuddy` against a temporary config dir and verify the `settings.json` SessionStart contract, command rewrite, phase-guard frontmatter, and safe uninstall.

  ```bash
  # POSIX shell only. Use the Windows CI smoke for Windows shims.
  SSF_CODEBUDDY_SMOKE_HOME="$(mktemp -d)"
  node scripts/spec-superflow.mjs install-codebuddy --local "$PWD" --config-dir "$SSF_CODEBUDDY_SMOKE_HOME" --no-path
  test -f "$SSF_CODEBUDDY_SMOKE_HOME/settings.json"
  grep -q '"SessionStart"' "$SSF_CODEBUDDY_SMOKE_HOME/settings.json"
  grep -q 'alwaysApply: false' "$SSF_CODEBUDDY_SMOKE_HOME/rules/phase-guard.md"
  ! grep -q 'npx --yes --package spec-superflow@' "$SSF_CODEBUDDY_SMOKE_HOME/commands/ssf/resume.md"
  grep -q 'Bash(node:\*)' "$SSF_CODEBUDDY_SMOKE_HOME/commands/ssf/resume.md"
  test "$(find "$SSF_CODEBUDDY_SMOKE_HOME/skills" -mindepth 1 -maxdepth 1 -type d | wc -l | tr -d ' ')" = 6
  # Uninstall must preserve unrelated skills/settings.
  mkdir -p "$SSF_CODEBUDDY_SMOKE_HOME/skills/other-skill"
  printf -- '---\nname: other-skill\n---\n' > "$SSF_CODEBUDDY_SMOKE_HOME/skills/other-skill/SKILL.md"
  # Uninstall also checks the shell profile, so isolate HOME on POSIX.
  HOME="$SSF_CODEBUDDY_SMOKE_HOME" node scripts/spec-superflow.mjs uninstall-codebuddy --config-dir "$SSF_CODEBUDDY_SMOKE_HOME"
  test -d "$SSF_CODEBUDDY_SMOKE_HOME/skills/other-skill"
  test ! -d "$SSF_CODEBUDDY_SMOKE_HOME/spec-superflow"
  node --test tests/lib/cmd-install-codebuddy.test.mjs
  ```
- `npm run test:raw-mode` — packs the current source and runs a canonical runtime in an empty directory with no plugin-root variables or global `ssf`.
- Run a representative local-installer smoke test.
- Confirm the packaged CLI works without any project configuration in a fresh directory.
- `package.json` `bin` field points to correct entry script

## AI Agent Marketplace Delivery

- Review `README.md`, `INSTALL.md`, and `CHANGELOG.md` so their installation, upgrade, and release messages match.
- Before requesting marketplace review, use the Plugin Scanner result for the exact merged source commit and put its SHA, version, numeric score/grade, `policy_pass`, `verify_pass`, severity counts, and run URL in the PR body. Existing-entry updates can skip the catalog scan; a missing numeric score is still a review blocker.
- Verify external marketplace delivery instead of treating a tag or npm publish as completion:

  ```bash
  node scripts/verify-marketplace-release.mjs \
    --manifest-url https://raw.githubusercontent.com/hashgraph-online/awesome-codex-plugins/main/plugins/MageByte-Zero/spec-superflow/.codex-plugin/plugin.json \
    --expected-version <semver>
  ```

- This is an **advisory release CI check**. Marketplace lag does not block the release tag, GitHub Release or npm publication. Submit the synchronization PR and verify marketplace delivery separately after maintainers merge it and the generator finishes.

- Before creating the marketplace sync branch, fast-forward the personal fork to the upstream default branch. After opening the PR, verify its diff is limited to the intended catalog entry (normally `README.md`); do not carry generated marketplace files or unrelated fork history into the PR.

  ```bash
  gh repo sync MageByte-Zero/awesome-codex-plugins \
    --source hashgraph-online/awesome-codex-plugins
  gh pr diff <pr-number> --repo hashgraph-online/awesome-codex-plugins --name-only
  ```

- Use one 干净 Codex configuration directory for marketplace add, plugin add, and plugin list:

  ```bash
  CODEX_HOME="$(mktemp -d)"
  export CODEX_HOME
  codex plugin marketplace add hashgraph-online/awesome-codex-plugins
  codex plugin add spec-superflow@awesome-codex-plugins
  codex plugin list | rg spec-superflow
  ```

- If the remote marketplace version lags, submit and track the 同步 PR; wait for maintainers to merge and the generator to finish, then rerun the delivery verification and clean-Codex installation check.

## npm trusted publishing

- npm trusts GitHub Actions for `MageByte-Zero/spec-superflow` and the workflow filename `ci.yml`. Keep the repository and filename in sync with [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/). The GitHub-hosted release job uses Node 24 and `id-token: write`. No npm secret is needed.
- After changing this configuration run `gh workflow run ci.yml --ref main`. Confirm **Verify npm trusted publishing** passes and **Release** is skipped. The disposable version is used only for a dry run. Check the npm CLI verbose message if a CLI upgrade changes its wording.
- Only push a release tag after authorization. The tag must match `v` plus the package version. If GitHub Release already exists and npm rejected the upload, confirm the version is still missing and no submission is processing before retrying the failed job. Never move a published tag.
- After npm accepts an upload, wait until `npm view spec-superflow@latest version` matches. Install from the public registry in a clean project and run `ssf doctor` and `npm audit signatures`.

## Publishing Checks

- Release preparation does not authorize `git tag`, `npm publish`, GitHub Release creation, marketplace publication, issue closure, or external issue comments. Perform those only after the maintainer explicitly authorizes publication.
- there are no stray `TODO` or `TBD` markers
- links and referenced paths are still valid
- no local-only junk files are included
- `.gitignore` still excludes editor and OS artifacts

## Recommended Final Pass

Do one last read of:

- `README.md`
- `docs/README_en.md`
- `INSTALL.md`
- `skills/workflow-start/SKILL.md`
- `templates/v3.md`

If those five files feel coherent together, the release is usually in good shape.
