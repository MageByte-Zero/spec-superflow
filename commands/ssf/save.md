---

description: 将本次进度写回 tasks.md
argument-hint: "<change-name-or-path>"
allowed-tools: Bash(node:*)
---

Before executing a CLI line below, replace its leading `SSF` with `node "<plugin-root>/scripts/spec-superflow.mjs"`; `<plugin-root>` is the absolute directory two levels above this file. Never run `SSF` literally or call an `ssf` from `PATH`.

将 $ARGUMENTS 解析为非空变更目录。已有当前上下文时直接核对清单。仅在接手或上下文丢失时将目标作为单一字面参数运行 `SSF resume --json "<change-dir>"`。根据本次对话中可核实的进展更新原 tasks.md，保留其他人的修改和全部验收引用。更新前重读清单，合并交接信息时不得丢弃限制或失败。每项交付保留一行。在原 `## Handoff` 就地更新必要的决定、限制、失败、不可重放操作的回执、证据位置与下一步，不复制日志。
