# 平台支持矩阵

spec-superflow 共支持 **19 个** AI 编程平台。每个平台按三层接入：

- **Skills** — 6 个 skill 部署到平台技能目录。本地安装器将运行时命令绑定到同包 CLI。
- **Rules** — phase-guard 规则文件部署到平台规则目录，被平台自动加载为常驻上下文（守卫机制）。
- **Hooks** — SessionStart 上下文注入钩子（仅在该平台原生支持且已验证时接入）。

## 矩阵

| # | 平台 | Skills | Rules（路径 / 格式） | Hooks |
|---|------|:------:|----------------------|:-----:|
| 1 | Claude Code | ✅ | `.claude/rules/` · md | ✅ SessionStart |
| 2 | Cursor | ✅ | `.cursor/rules/` · mdc | ✅ sessionStart |
| 3 | OpenAI Codex CLI | ✅ | marketplace · md | — |
| 4 | OpenAI Codex App | ✅ | marketplace · md | — |
| 5 | GitHub Copilot CLI | ✅ | `.github/instructions/` · copilot | ✅ |
| 6 | Gemini CLI | ✅ | `GEMINI.md`（无 rules 目录） | ✅ |
| 7 | OpenCode | ✅ | `.opencode/` · md | — |
| 8 | WorkBuddy | ✅ | `marketplace plugin rules/` · md | — |
| 9 | CodeBuddy Code CLI | ✅ | `~/.codebuddy/rules/` · md (`alwaysApply:false`) | ✅ SessionStart (`settings.json`) |
| 10 | Trae | ✅ | — | — |
| 11 | Cline | ✅ | `.clinerules/`（项目根）· md | — |
| 12 | Kiro | ✅ | `.kiro/steering/` · md | — ¹ |
| 13 | Windsurf | ✅ | `.windsurf/rules/` · md | — ¹ |
| 14 | Qwen Code | ✅ | `.qwen/rules/` · md | — ¹ |
| 15 | Amazon Q Developer | ✅ | `.amazonq/rules/` · md | — ¹ |
| 16 | Roo Code | ✅ | `.roo/rules/` · md | — |
| 17 | Continue | ✅ | `.continue/rules/` · md | — |
| 18 | Pi | ✅ | —（无规则目录） | — |
| 19 | Qoder | ✅ | `.qoder/rules/` · md | — |

> ¹ 这些平台的 SessionStart 钩子尚未逐一验证，安装器仅写入规则，提醒模型按需启用。

Codex manifest 通过 `"hooks": {}` 抑制 `hooks/hooks.json` 自动发现，因此 CLI / App 只加载 skills，不会自动注入 SessionStart 上下文；新会话可直接调用所需技能。

另提供新版 CatPaw（妙手）的导入包预览：`ssf package-catpaw <new-dir>` 生成包含同版本 CLI 和六个独立技能的单一 Skill 文件夹，通过客户端导入。已验证本地包与 CLI，妙手客户端和云端模式尚未验收，因此暂不计入上表的完整平台支持。

## 路径来源

所有 `skillsDir` / `rulesDir` / `rulesFormat` / `hookFormat` 均与 [comet](https://github.com/rpamis/comet) 的 `src/core/platforms.ts` 交叉核实，并对照各平台官方约定。spec-superflow 的守卫机制是 **phase-guard 规则文件**（平台自动加载），而非 comet 的 PreToolUse 钩子——这是两层架构的根本区别。

## 安装命令速查

```bash
npx spec-superflow@latest install-<id>
# <id> ∈ {cline, kiro, windsurf, qwen, amazon-q, roocode, continue, pi, qoder, cursor, workbuddy, codebuddy}
```

Claude Code / Codex / Copilot / Gemini / OpenCode / Trae 走各自 marketplace 或本地目录，详见 [INSTALL.md](../INSTALL.md)。
