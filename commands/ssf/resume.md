---

description: 恢复一个 spec-superflow change，核对待办与交接证据
argument-hint: "[change-name-or-path]"
allowed-tools: Bash(node:*)
---

Before executing a CLI line below, replace its leading `SSF` with `node "<plugin-root>/scripts/spec-superflow.mjs"`; `<plugin-root>` is the absolute directory two levels above this file. Never run `SSF` literally or call an `ssf` from `PATH`.

先检查 `$ARGUMENTS` 是否为非空目标：为空时运行 `SSF resume --json`，让 CLI 按唯一活跃 change 的既有确定性规则选择；非空时运行 `SSF resume --json "$ARGUMENTS"`，将整个目标作为单一字面参数。

即使命令返回非零退出码，也要检查输出中的缺口和可读事实。逐段核对交接说明，检查未覆盖的验收项，核对原始需求、变更差异、验证证据、授权与已发生的副作用。补回遗漏并重开过期检查。缺少依据时只读盘点，禁止重放未知结果的操作。依据当前请求决定下一步。
