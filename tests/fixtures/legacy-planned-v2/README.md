# Legacy planned-v2 fixture (captured from main baseline fb5d4d5)

These files were produced by running the pre-approval-gate CLI from
`fb5d4d5` (v2.1.0) in a temporary Git repository:

```bash
node <fb5d4d5>/scripts/spec-superflow.mjs workflow start changes/demo \
  --path planned --confirm --reason approved --json
```

The change contained only `proposal.md` and `tasks.md`. The command exited 0
and entered `executing`, writing `execution-plan.json` and
`.spec-superflow.yaml` with the legacy content-only artifacts digest.

`state.yaml` keeps the captured content. Tests replace only `review_base`
and `target_branch` with the temporary repository's base commit and branch;
the plan, legacy digest and state summary remain otherwise unchanged.
