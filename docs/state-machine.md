# State Machine

新任务走紧凑流程：draft（尚未批准的 proposal/design/specs/tasks）→ executing → closing，abandoned 为取消。直接请求从 executing 开始。普通调试和验证是执行活动，不单独扭转状态。`workflow start --path planned` 先登记待批准单（缺 design 或任一声明能力的 delta spec 时拒绝；纯文档/配置改动用 `--minimal-plan "<描述>"` 显式豁免）；`workflow approve` 记录绑定当前规划产物 hash 与用户原话的批准后，`workflow start --path planned` 直接复用该批准并生成计划；路径、文件边界或内容任一变化都会使批准失效，重新展示并批准即可；`workflow complete` 验证交付。planned 的权威执行记录是 schema_version 2 plan，派生状态摘要不构成门禁；不要求 execution-contract、推荐凭据或 DP-0..DP-4。用户可明确选择 accepted-risk 结束，不能伪造测试通过，且不自动物理集成。

**下文保留旧八状态和 DP 协议，仅供既有 legacy 任务恢复。不要为新任务重走这些步骤。**


`spec-superflow` treats workflow progression as explicit state transitions.

## States

### `exploring`

- intent is still fuzzy
- options are still being compared
- no implementation is allowed
- `need-explorer` is active

#### Workflow Path Intake

At entry, `workflow-start` reads the persisted `workflow` selection first. An
an explicit `full` selection wins. A selected `hotfix`, `tweak`, or `quick` stays
active only while it remains within its boundary; a scope or risk increase refreshes
the recommendation before escalating to Full. Otherwise it runs `ssf
workflow show`, asks only for `missing_facts`, runs `ssf workflow recommend`,
and presents Observed, Available, Recommended, and Why. Recommendation does
not change state. Full, legacy Hotfix, and Tweak are selected explicitly with
`ssf workflow select --confirm`; a non-recommended selection requires
`--acknowledge-recommendation`. A recommended Quick or incident Hotfix may be
accepted with `ssf workflow accept --source direct-request --verification <tdd|new-test|bounded>`, which records the
valid direct receipt needed by its short path. The legacy `runtime infer`
compatibility API may return `full` for an empty directory, but it never
replaces the user's intake selection.

Low-risk Quick uses direct acceptance. A risk-signalled Quick is selectable only
with an acknowledgement and an explicit verification strategy. To change a
Quick, direct Hotfix, or Tweak choice, run `ssf workflow recommend` with the updated
facts, then confirm `ssf workflow select --mode full`; that replaces the short
selection with an auditable Full intake receipt.

Full and legacy Hotfix intake completes before DP-0 is marked confirmed.
Artifact language may be resolved first, but `dp_0_confirmed=true` is written
only after the selected path summary and the remaining scope, constraints, and
communication decisions are confirmed together. Quick, direct Hotfix, and
Tweak do not mark DP-0 or create planning artifacts. The full selection
receipt lives at
`.superpowers/sdd/workflow-selection.json`; DP-0 state stores only the
idempotent summary while preserving scope and `artifact_language`.

For Full and legacy Hotfix, this is the DP-0 planning-path decision. DP-4
remains their separate execution-mode decision among Inline, Batch Inline, and
SDD. Neither recommendation nor selection creates a ninth state or performs a
phase transition; the direct receipt then permits the short transition from
`exploring` to `approved-for-build`.

### `specifying`

- planning artifacts are being written or revised
- proposal, specs, design, and tasks are refined
- `spec-writer` is active
- schema validation runs on every artifact generation

### `bridging`

- planning artifacts are translated into `execution-contract.md`
- ambiguity is compressed into explicit approved decisions
- `contract-builder` is active
- parsing engine auto-extracts intent/scope/test-obligations/constraints/batches
- legacy Hotfix passes through this state with a fresh minimal contract and DP-3 approval; direct Hotfix does not

### `approved-for-build`

- Full/legacy Hotfix have an approved execution contract and current plan; Quick/direct Hotfix use a valid direct receipt, while Tweak uses its explicitly selected short path

### `executing`

- Full/legacy Hotfix implementation follows the execution contract, with TDD,
  SDD (subagent-driven), review gates, and escalation rules
- Quick/direct Hotfix/Tweak execute only their accepted boundary and focused
  verification; they persist `test_result: pass` instead of a plan/review receipt
- `build-executor` is active for the applicable path; `code-reviewer` is invoked
  after each Full/legacy execution batch
- Full/legacy release verification, delta-spec sync, and audit evidence complete
  in this state before the final transition

## Execution Plan Control Plane

For Full/legacy Hotfix, DP-4 is the persisted execution plan created by `ssf execution
plan` at `<change>/.superpowers/sdd/execution-plan.json`, not an arbitrary
state value or content stored in `execution-contract.md`. Before planning, run
`ssf execution recommend`; it lists applicable `inline`, `batch-inline`, and
`sdd` modes with evidence and one recommendation, and persists a receipt at
`<change>/.superpowers/sdd/execution-recommendation.json`. `plan` and `revise`
accept only a receipt whose artifacts, contract, and waves still match. The user must record the
selected mode with `--confirm`; a non-recommended selection also requires
`--acknowledge-recommendation`. Batch Inline remains serial and is never a
substitute for parallel execution.
Quick, direct Hotfix, and Tweak are exempt from execution-plan and review-receipt requirements on their normal bounded path; each closes with `test_result: pass`. If Quick, direct Hotfix, Tweak, or lightweight enters DP-5 debugging, a valid workflow receipt matching the current selection authorizes planless attempts and binds the ledger to its stable authorization identity. Full/legacy Hotfix continues to require a current execution plan.

For Full/legacy Hotfix, the plan names ordered execution waves, dependencies,
and parallel/serial strategy. `ssf execution show <change-dir> --json` reports
which current waves are eligible. Native defaults to `inline` and `review_policy: final`: task dependencies permit continuous implementation, with one local whole-range review and no reviewer subagent. SDD defaults to `wave`; omitted policy preserves legacy wave receipt gates. `ssf execution revise` may retain or switch any confirmed mode. Mode-only revisions preserve applicable evidence; scope changes invalidate passing evidence conservatively and retain unresolved failures. Recovery, switching, and
manual save are a control-plane overlay; they do not create a ninth workflow
state.

### `debugging`

- execution has hit a bug, test failure, or unexpected behavior
- `bug-investigator` is active
- 4-phase debugging (Root Cause → Pattern Analysis → Hypothesis → Implementation)
- After debugging completes, returns to `executing`

### `closing`

- successful terminal state（成功终态）；验证、同步和审计证据已在 `executing` 完成
- 已完成物理收尾时 next skill 为 `none`，不能重开。唯一修复出口是 recorded `verify-pending` 的 `closing -> debugging`；保留原批准快照，修复后重新验证和审查。
- isolation 为 pending / cleanup-pending 时恢复物理收尾；verify-pending 时先诊断，禁止无新证据反复 finish。
- 合并仍需已有用户授权；branch-only 不删除 checkout。

### `abandoned`

- the change has been abandoned by the user or after bug-investigator escalation
- no delta spec merge is allowed
- no further state transitions are allowed
- delta specs are preserved for reference only

## Terminal States

- `closing` — successful logical terminal completion；验证、同步、审计在 executing 完成，物理收尾独立记录
- `abandoned` — change abandoned (no delta spec merge, no further transitions allowed)

## Recovery Overlays

Checkpoints, handoffs, and prototypes are durable overlays, not workflow states.
They do not add transitions to the state machine or change the meaning of the
eight core states.

- `ssf resume [change-dir]` is read-only and returns a recovery summary. With no
  target, it auto-selects only the unique active change.
- `ssf switch <change-dir>` is read-only and returns the explicit target's
  recovery context; it never changes cwd, a TUI session, or a hidden pointer.
- `ssf save <change-dir> --task <id> --next <text>` manually writes a compatible
  checkpoint. It never commits, pushes, or syncs automatically.
- `ssf checkpoint save <change-dir> --task <id> --next <text>` records task-level
  recovery context under `.superpowers/sdd/checkpoints/`.
- `ssf handoff create <change-dir> --type <type> ...` creates explicit side-work
  contracts under `.superpowers/sdd/handoffs/`.
- `workflow-start` 仅对非终态在正常路由前列出 overlays；`closing` 会在
  overlay recovery 前短路。`result-ready` handoff 在受影响工作恢复前仍需显式
  审查和 resolve；stale checkpoint 仅保留为历史证据。
- Prototype work is optional and requires explicit user confirmation. Results
  are reviewed manually and never mutate `design.md` or `tasks.md`.
- `/ssf:resume`, `/ssf:switch`, and `/ssf:save` are CodeBuddy/WorkBuddy Markdown
  command adapters for these CLI guards. The switch adapter may use its returned
  context to focus a conversation; these names are not promised on every platform.

## Transitions

```text
  exploring ──── legacy Hotfix ──> bridging ──> approved-for-build
  exploring ──── Quick/direct Hotfix/Tweak ──> approved-for-build (short path)

  exploring -> specifying -> bridging -> approved-for-build -> executing -> closing
                ^              ^             |                 ^    |
                |              |             v                 |    |
                |              |         debugging ────────────┘    |
                |              |                                    |
                |              +------------------------------------+
                |              (contract drift → re-bridge)
                +---------------------------------------------------+
                     (scope change in a non-terminal state → re-specify)

  closing ─── scope change ───> create new change

  (any non-terminal state) ──> abandoned
                                (terminal, no further transitions)
```

## Mandatory Rewind

The workflow must move back to `specifying` or `bridging` when:

- new scope appears
- a critical interface changes
- a key design assumption is wrong
- current artifacts no longer define the intended behavior
- `execution-contract.md` intent lock no longer matches `proposal.md` scope
- the execution plan is stale, its mode no longer matches state, or its waves
  need different dependencies

## Debugging State

During `executing`, if a bug, test failure, or unexpected behavior blocks progress:

1. Pause `executing` and enter `debugging`
2. `bug-investigator` performs 4-phase root cause analysis
3. If root cause found → fix (with TDD) → return to `executing`
4. Before recording an attempt, require a current execution plan for Full/legacy Hotfix; for Quick/direct Hotfix/Tweak/lightweight, require a valid workflow receipt matching the current selection and bind the ledger to its stable authorization identity. Then record one distinct evidence-backed attempt with `ssf debug attempt record`; Wave Review repair failures remain separate
5. If 3+ recorded fix attempts fail → question architecture → present the ledger to the user
6. Persist DP-5 only through `ssf debug escalate ... --confirm`; raw `state set dp_5_*` is blocked

## Anti-Pattern

Do not stay in `executing` and "just adjust things in chat" when scope or behavior changes.

If the contract changed, the artifacts changed.

## Fast-Path Notes

- **direct Hotfix** (incident, ≤2 files/tasks) and **Quick** (≤3 files/tasks) follow `exploring -> approved-for-build -> executing` with a valid direct receipt; no artifacts, contract, plan, review receipt, or DP approval. Direct Hotfix proves the original symptom; Quick runs focused verification.
- **legacy Hotfix** follows `exploring -> bridging -> approved-for-build -> executing` and retains its minimal contract and DP-3.
- **Tweak** (≤4 configuration/doc files) also jumps directly from `exploring` to `approved-for-build`.

Execution efficiency: Native = `inline`, default review policy `final`; SDD = optional delegation with `wave` review. `execution revise` may retain or change mode. Reports are immutable snapshots. `closing` is logical completion; recorded pending physical finish remains resumable. `finish` uses the recorded target and never force-removes work.
