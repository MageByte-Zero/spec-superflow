# Install

`spec-superflow` 是一个自包含插件，**不需要**在运行时安装 OpenSpec 或 Superpowers。

源码血缘：

- [Fission-AI/OpenSpec](https://github.com/Fission-AI/OpenSpec) — 规划引擎（Schema 验证、Delta Spec、工件解析）
- [obra/superpowers](https://github.com/obra/superpowers) — 执行纪律（TDD 铁律、SDD、系统化调试、代码审查）

当前发布版本：**v2.1.0**。

每个安装渠道都把 Skill 与 CLI runtime 作为同一个版本单元部署和升级；Skill 只运行该安装包内的 runtime，不依赖 `PATH` 中其他渠道留下的 `ssf`。

---

## 默认流程：直接执行或规划后执行

新任务只有两个入口，不再先填任务/文件数量问卷或选择五种工作流。

- **直接执行**：目标和验证方式明确时，`ssf workflow start <dir> --path direct --scope "请求的结果与边界"`。不创建规划包或执行计划。
- **规划后执行**：一起写 proposal.md（范围、验收、风险）、design.md（技术决策与「受影响能力」清单）、design 声明的每个能力对应的 `specs/<capability>/spec.md`、以及 tasks.md（有序任务、证明）；缺 design 或任一能力的 spec 时拒绝登记。先运行 `ssf workflow start <dir> --path planned` 登记待批准单（输出逐文件 hash、artifacts hash 与 token，未批准时拒绝执行）；把所有规划产物展示给用户，用户明确批准后运行 `ssf workflow approve <dir> --proposal-hash <hash> --artifacts-hash <artifacts hash> --token <token> --approval-quote "<用户原话>"`，再运行 `ssf workflow start <dir> --path planned` 进入 executing；已覆盖当前产物的批准会被直接复用，`--reason` 只在需要记录具体决定时添加。纯文档、配置或工具改动可改用 `--minimal-plan "<一句话描述>"` 显式豁免，描述会进入待批准单与回执。批准后任何规划产物改动都会使回执失效，必须重新展示并重新批准；批准过期、无效或缺失时，`workflow complete`（含 `--accept-risk`）也会在重新批准前阻止收尾。升级前未改动规划产物的旧格式 schema v2 计划按旧摘要继续可执行并保留原批准与审查历史，改动后同样需重新批准。默认 Native + final，不手写契约、不生成模式推荐凭据、不逐阶段确认。
- **交付**：`ssf workflow complete <dir> --verification-command "npm test"` 执行最终验证一次；planned 还检查当前审查、任务完成、已有 delta specs 同步以及覆盖当前规划产物的有效批准。不要先重复跑同一套全量检查。普通调试留在 executing。
- **接受风险**：只有用户明确接受已知问题时使用 `workflow complete --accept-risk --confirm --reason "决定与未解决问题"`；保留 fail/未完成任务，结果为 accepted-risk，不自动合并或删除分支。

默认当前目录特性分支；worktree 和 SDD 分别需要显式选择。相同问题的失败复审用稳定 `--issue <finding-id>`，三次未解决失败才要求裁决，不累计无关问题。流程偏好是建议，证据损坏、错误目录和真实失败不能伪装为通过。

以下旧路径、DP 和命令说明用于兼容已有任务；新任务使用上面的入口。不会自动迁移或丢弃旧审批和审查记录。

## 平台总览

| 平台 | 安装 | 升级 | 卸载 |
|------|------|------|------|
| Claude Code | marketplace | `/plugin update` | `/plugin uninstall` |
| Cursor | skills 目录 / GitHub 导入 / 一键脚本 | 重新运行脚本 | 删除 `.cursor/skills/` |
| OpenAI Codex CLI | Plugin Directory / marketplace | marketplace refresh + re-add | `codex plugin remove` |
| OpenAI Codex App | Plugins 面板 / marketplace | CLI 更新后 App 面板启用 | App 面板禁用 |
| GitHub Copilot CLI | marketplace | `copilot plugin update` | `copilot plugin uninstall` |
| Gemini CLI | `gemini extensions install` | `gemini extensions update` | `gemini extensions uninstall` |
| OpenCode | plugin entry / skills 目录 | `git pull` | 删除 plugin/skills |
| WorkBuddy | `ssf install-workbuddy` | 重新运行安装器 | 删除 marketplace 插件并禁用 |
| CatPaw（妙手，预览） | `ssf package-catpaw <new-dir>` 后在客户端导入 | 重新生成并导入整个文件夹 | 在妙手技能管理中卸载 |
| CodeBuddy Code CLI | `ssf install-codebuddy` | 重新运行安装器 | `ssf uninstall-codebuddy` |
| Trae IDE / TRAE Work | `.trae/skills` / 上传 zip 或 .skill / marketplace | `git pull` + 重新导入 | UI 卸载或删除技能目录 |
| Cline | `ssf install-cline` | 重新运行脚本 | 删除 `.cline/skills/`、`.clinerules/` |
| Kiro | `ssf install-kiro` | 重新运行脚本 | 删除 `.kiro/skills/`、`.kiro/steering/` |
| Windsurf | `ssf install-windsurf` | 重新运行脚本 | 删除 `.windsurf/skills/`、`.windsurf/rules/` |
| Qwen Code | `ssf install-qwen` | 重新运行脚本 | 删除 `.qwen/skills/`、`.qwen/rules/` |
| Amazon Q Developer | `ssf install-amazon-q` | 重新运行脚本 | 删除 `.amazonq/skills/`、`.amazonq/rules/` |
| Roo Code | `ssf install-roocode` | 重新运行脚本 | 删除 `.roo/skills/`、`.roo/rules/` |
| Continue | `ssf install-continue` | 重新运行脚本 | 删除 `.continue/skills/`、`.continue/rules/` |
| Pi | `ssf install-pi` | 重新运行脚本 | 删除 `.pi/skills/` |
| ZCODE | `ssf install-zcode` | 重新运行脚本 | 删除 `.zcode/skills/`、`.zcode/rules/` |

---

## Claude Code

### 安装（推荐：Marketplace）

```bash
/plugin marketplace add MageByte-Zero/spec-superflow
/plugin install spec-superflow@spec-superflow
```

两行命令搞定。零拷贝、零配置。安装后自动加载 `hooks/hooks.json`，每次新会话自动注入上下文。

### 升级

```bash
/plugin update spec-superflow@spec-superflow
```

另外，每次启动 workflow 时，`workflow-start` 也会检查版本并提示是否需要升级。

### 卸载

```bash
/plugin uninstall spec-superflow@spec-superflow
```

### 本地安装（开发 / 离线）

```bash
git clone https://github.com/MageByte-Zero/spec-superflow.git

# 在 Claude Code 中执行：
/plugin install file:/absolute/path/to/spec-superflow
```

---

## Cursor

Cursor 原生发现 `.cursor/skills/`、`.agents/skills/`、`~/.cursor/skills/`，并兼容 `.claude/skills/`、`.codex/skills/` 等目录。安装脚本会把 `skills/` 复制到 `.cursor/skills/`，并生成 `.cursor/rules/phase-guard.mdc`（`alwaysApply: true`）。

### 安装（推荐：一键脚本）

```bash
curl -fsSL https://raw.githubusercontent.com/MageByte-Zero/spec-superflow/main/scripts/install-cursor.mjs | node -
```

脚本会自动从 GitHub latest release 拉取最新版。

### 升级

重新运行安装命令即可（自动覆盖旧文件）：

```bash
curl -fsSL https://raw.githubusercontent.com/MageByte-Zero/spec-superflow/main/scripts/install-cursor.mjs | node -
```

### 卸载

```bash
rm -rf .cursor/skills/
rm -f .cursor/rules/phase-guard.mdc
```

> `.cursor/` 是本地生成目录，已在 `.gitignore` 中，不需要提交到仓库。

### 从本地仓库部署（开发 / 测试）

```bash
git clone https://github.com/MageByte-Zero/spec-superflow.git
cd your-project
node /absolute/path/to/spec-superflow/scripts/install-cursor.mjs --local /absolute/path/to/spec-superflow
```

### 手动部署

```bash
git clone https://github.com/MageByte-Zero/spec-superflow.git
mkdir -p .cursor/skills
cp -R /absolute/path/to/spec-superflow/skills/* .cursor/skills/
mkdir -p .cursor/rules
# 手动创建 phase-guard.mdc，内容参考 scripts/install-cursor.mjs
```

### Session-Start Hook（Cursor）

安装脚本会自动把 `hooks/hooks-cursor.json` 写入 `.cursor/hooks.json`。如果手动部署，需要自行复制：

```bash
cp /path/to/spec-superflow/hooks/hooks-cursor.json .cursor/hooks.json
```

### GitHub 导入

也可以在 Cursor 的 **Customize → Rules → Add Rule → Remote Rule (Github)** 中输入仓库 URL 导入。对于需要 `scripts/`、`docs/`、`templates/` 的完整工作流，仍推荐一键脚本。

### 验证

在 Cursor Agent 中输入：

```
/workflow-start
```

如果能被调用，说明安装成功。

---

## OpenAI Codex CLI

Codex CLI 的主流方式是打开 `/plugins` 插件目录安装；自动化或社区分发场景使用 `codex plugin marketplace add`。

> Codex CLI / App 当前加载插件声明的 skills，但本插件通过 `.codex-plugin/plugin.json` 中的 `"hooks": {}` 明确不启用 SessionStart hooks。新会话中请显式调用 `workflow-start`。

### 安装（推荐：插件目录）

```bash
codex
/plugins
```

在插件目录中切换到相应 marketplace，选择 `spec-superflow` 并安装。

### 安装（命令行 marketplace）

```bash
codex plugin marketplace add hashgraph-online/awesome-codex-plugins
codex plugin add spec-superflow@awesome-codex-plugins
```

### 直接安装指定 release tag

当社区 marketplace 镜像尚未同步时，可直接指定本仓库的 release tag：

```bash
codex plugin marketplace add MageByte-Zero/spec-superflow --ref v2.1.0
codex plugin add spec-superflow@spec-superflow
```

这条路径绕过社区镜像延迟。

### 升级

```bash
codex plugin marketplace upgrade awesome-codex-plugins
codex plugin add spec-superflow@awesome-codex-plugins
codex plugin list | rg spec-superflow
```

### 卸载

```bash
codex plugin remove spec-superflow@awesome-codex-plugins
```

### 验证

```bash
codex plugin list | rg spec-superflow
```

---

## OpenAI Codex App

Codex App 的主流方式是 **Plugins** 面板。仓库已提供 `.codex-plugin/plugin.json` 和 `.agents/plugins/marketplace.json`，可被 Codex marketplace/目录读取。

### 安装（推荐：App 面板）

打开 **Plugins**，搜索或切换到对应 marketplace，选择 `spec-superflow`，点击 **Add to Codex** / install。

### 安装（CLI 预装）

先通过 CLI 添加 marketplace 和插件：

```bash
codex plugin marketplace add hashgraph-online/awesome-codex-plugins
codex plugin add spec-superflow@awesome-codex-plugins
```

然后**重启 Codex App**，在 **Plugins** 面板中启用 `spec-superflow`。

### 升级

```bash
codex plugin marketplace upgrade awesome-codex-plugins
codex plugin add spec-superflow@awesome-codex-plugins
codex plugin list | rg spec-superflow
```

更新后重启 Codex App 并新开会话；旧会话不会热加载 skills。

### 卸载

在 Codex App 的 **Plugins** 面板中禁用即可。也可以 CLI 移除：

```bash
codex plugin remove spec-superflow
```

---

## GitHub Copilot CLI

Copilot CLI 的主流方式是 marketplace。仓库已提供根目录 `plugin.json` 和 `.github/plugin/marketplace.json`；Copilot CLI 也兼容 `.claude-plugin/marketplace.json`。

### 安装

```bash
copilot plugin marketplace add MageByte-Zero/spec-superflow
copilot plugin install spec-superflow@spec-superflow
```

### 升级

```bash
copilot plugin update spec-superflow
```

### 卸载

```bash
copilot plugin uninstall spec-superflow
```

> 如果安装失败，请检查根目录 `plugin.json` 的 `author` 字段是否为对象格式（`{ "name": "..." }`），而非字符串。

---

## Gemini CLI

### 安装

```bash
gemini extensions install https://github.com/MageByte-Zero/spec-superflow
```

### 升级

```bash
gemini extensions update spec-superflow
```

### 卸载

```bash
gemini extensions uninstall spec-superflow
```

---

## OpenCode

OpenCode 支持本地 plugin 文件和 Agent Skills 目录。仓库已提供 `.opencode/plugins/spec-superflow.js` 插件入口，以及 `.agents/skills -> ../skills` 兼容入口。

### 安装（推荐：Plugin Mode）

```bash
git clone https://github.com/MageByte-Zero/spec-superflow.git
```

在 OpenCode 的插件配置或 UI 中指向仓库内的插件文件：

```text
/absolute/path/to/spec-superflow/.opencode/plugins/spec-superflow.js
```

不要只复制这个 `.js` 文件到另一个项目；它会按相对路径读取仓库里的 `skills/` 和 `GEMINI.md`。如果希望项目内零配置，使用下面的 skills symlink 方式。

### 安装（Skills Symlink）

```bash
git clone https://github.com/MageByte-Zero/spec-superflow.git
mkdir -p your-project/.agents
ln -s /absolute/path/to/spec-superflow/skills your-project/.agents/skills
```

如果 symlink 不方便，直接复制：

```bash
mkdir -p your-project/.agents
cp -R /absolute/path/to/spec-superflow/skills your-project/.agents/skills
```

### 升级

```bash
cd /path/to/spec-superflow && git pull
```

如果用的是复制而非 symlink，升级后需要重新复制。

### 卸载

```bash
rm -rf your-project/.agents/skills
```

详细说明见 [.opencode/INSTALL.md](.opencode/INSTALL.md)。

---

## WorkBuddy

WorkBuddy 把 Skill 作为 marketplace 插件管理。安装器把 spec-superflow 部署为单个插件，包含 9 个 skill、运行时依赖（scripts/docs/templates/dist/hooks）、phase-guard 规则和 `.codebuddy-plugin/plugin.json` 清单，写入 `~/.workbuddy/plugins/marketplaces/<marketplace>/plugins/spec-superflow/`。

安装器同时在 `~/.workbuddy/plugins/installed_plugins.json` 登记本地插件的路径与版本，并在 `settings.json` 启用。仅复制文件和写入 `enabledPlugins` 无法让当前桌面客户端识别插件。安装器不修改官方市场清单，也不表示已上架官方市场。

安装器还会分发三份 canonical Markdown command adapter：`/ssf:resume`、`/ssf:switch`、`/ssf:save`。它们仅在 CodeBuddy/WorkBuddy 的 command 机制中提供这些 slash 名称，并调用同一组 CLI guard；不表示所有平台都有完全相同的 slash 命令。

### 安装（推荐：一键脚本）

```bash
npx spec-superflow@latest install-workbuddy
```

本地仓库调试：

```bash
node /absolute/path/to/spec-superflow/scripts/spec-superflow.mjs install-workbuddy --local /absolute/path/to/spec-superflow
```

`--dry-run` 预览部署计划：

```bash
ssf install-workbuddy --dry-run
```

### 部署结构

```text
~/.workbuddy/plugins/marketplaces/cb_teams_marketplace/plugins/spec-superflow/
├── .codebuddy-plugin/plugin.json   ← 插件清单（name, version, skills[]）
├── commands/ssf/                   ← resume、switch、save Markdown command adapter
├── skills/                         ← 9 个 skill（${CLAUDE_PLUGIN_ROOT} 已重写）
├── rules/phase-guard.md            ← phase-guard 规则（WorkBuddy 自动加载）
├── scripts/  docs/  templates/     ← 运行时依赖
├── dist/  hooks/
├── package.json                    ← 同包 CLI 的版本元数据
```

`~/.workbuddy/settings.json` 中启用键为 `spec-superflow@cb_teams_marketplace`（单个键，非每 skill 一个）。

### 升级

重新运行安装命令即可覆盖旧插件，更新安装登记，并保留其他插件的配置与登记。登记文件损坏时会停止安装，保留原插件供排查。

### 卸载

```bash
rm -rf ~/.workbuddy/plugins/marketplaces/cb_teams_marketplace/plugins/spec-superflow
```

然后从 `~/.workbuddy/settings.json` 的 `enabledPlugins` 和 `~/.workbuddy/plugins/installed_plugins.json` 的 `plugins` 中移除 `spec-superflow@cb_teams_marketplace` 的本地安装记录，保留其他插件记录。

### 验证

```bash
ls ~/.workbuddy/plugins/marketplaces/cb_teams_marketplace/plugins/spec-superflow/skills   # 应有 9 个 skill 目录
cat ~/.workbuddy/plugins/marketplaces/cb_teams_marketplace/plugins/spec-superflow/rules/phase-guard.md
cat ~/.workbuddy/plugins/marketplaces/cb_teams_marketplace/plugins/spec-superflow/.codebuddy-plugin/plugin.json
```

重启 WorkBuddy 后，在对话中输入「用 workflow-start 开始」即可启动工作流。

---

## CatPaw（妙手，导入包预览）

针对新版妙手工作台，使用[官方支持的本地技能文件夹导入](https://catpaw.meituan.com/docs#/desktop/skills-market)，不写入未经确认的内部目录。此命令随下一版本发布；在当前仓库可先运行：

```bash
node scripts/spec-superflow.mjs package-catpaw ./catpaw-spec-superflow
```

输出目录必须不存在。生成的目录包含根 `SKILL.md`、九个流程技能以及同版本 CLI 和所需资源。在妙手「技能」→ 导入本地技能中选择这个文件夹；应用仅需发现根技能 `spec-superflow`，其余流程按需读取包内文件。若选择 ZIP 导入，先压缩完整文件夹，不要只上传 `SKILL.md`。

使用时选择 `spec-superflow` 技能，或明确要求使用 spec-superflow。执行端需要 Node.js 20+ 和 Git。升级时用新版本 CLI 重新生成完整文件夹，再通过妙手导入；不要仅替换技能正文或单独升级全局 `ssf`。

当前已验证生成包移动后仍能运行 CLI、读取参考文档及启动 direct 流程；尚未进行妙手客户端导入和模型调用验收，也未验证云端模式。

---

## CodeBuddy Code CLI

CodeBuddy Code CLI 直接从 `~/.codebuddy/skills/` 读取 skill，从 `~/.codebuddy/rules/*.md` 自动加载规则（支持 frontmatter 控制是否总是应用），SessionStart hook 从 `~/.codebuddy/settings.json` 的 `hooks` 字段加载（**不是** `~/.codebuddy/hooks/hooks.json`——CodeBuddy 用户级 `hooks.json` 不会被自动加载）。与 WorkBuddy 的 marketplace 插件模型不同，CodeBuddy CLI 把 skill 直接放进共享 `skills/` 目录，与其他 skill 共存；运行时依赖（scripts/docs/templates/dist/hooks）放在独立的 `~/.codebuddy/spec-superflow/` 目录下作为 `${CLAUDE_PLUGIN_ROOT}`。安装器还会把三个 recovery command adapter 重写为调用已部署的本地 runtime（而非固定版本的 `npx` 包），并把 `phase-guard.md` 设为 `alwaysApply: false` 以避免影响普通项目。

### 安装（推荐：一键脚本）

```bash
npx spec-superflow@latest install-codebuddy
```

安装完成后，安装器会：

- 在 `~/.codebuddy/spec-superflow/bin/` 生成 `ssf`（POSIX）、`ssf.cmd` / `ssf.ps1`（Windows）命令 shim，指向已部署的 `scripts/spec-superflow.mjs`；
- 默认把 `bin/` 目录加入用户 PATH（幂等，重复安装不会产生重复条目），**新开终端**后即可像 `npm install -g spec-superflow` 一样直接使用 `ssf` 命令。

> **Windows 前置依赖**：SessionStart hook 通过 `bash "<path>"` 执行（`hooks/session-start` 是 bash 脚本），因此 Windows 上需要 `bash` 在 PATH 中——请先安装 **Git for Windows**（自带 Git Bash）或启用 **WSL**。普通目录中 hook 不注入内容；仅当当前目录存在 `.spec-superflow.yaml` 时注入恢复提示。

如果不想修改用户 PATH，用 `--no-path` 跳过（shim 仍会生成，可手动把 `bin/` 加入 PATH）：

```bash
ssf install-codebuddy --no-path
```

本地仓库调试：

```bash
node /absolute/path/to/spec-superflow/scripts/spec-superflow.mjs install-codebuddy --local /absolute/path/to/spec-superflow
```

`--dry-run` 预览部署计划：

```bash
ssf install-codebuddy --dry-run
```

指定 CodeBuddy 配置目录（默认 `~/.codebuddy`）：

```bash
ssf install-codebuddy --config-dir /path/to/.codebuddy
```

### 部署结构

```text
~/.codebuddy/
├── spec-superflow/              ← pluginRoot（运行时依赖；${CLAUDE_PLUGIN_ROOT} 目标）
│   ├── scripts/  docs/  templates/  dist/  hooks/
│   │   └── session-start        ← 输出 hookSpecificOutput（CodeBuddy 分支）
│   ├── bin/                     ← ssf 命令 shim（ssf / ssf.cmd / ssf.ps1，已加入用户 PATH）
│   └── package.json
├── skills/                      ← 部署的 skill（路径已重写；其他 skill 保留）
│   ├── workflow-start/
│   └── ... (9 skills)
├── commands/ssf/                ← canonical recovery command adapters（共享目录，可含用户自建 command）
│   ├── resume.md                ← 已重写：node <plugin>/scripts/spec-superflow.mjs（非 npx）
│   ├── save.md                  ← allowed-tools: Bash(node:*)
│   └── switch.md
├── rules/
│   └── phase-guard.md           ← alwaysApply:false（其他 rules 不受影响；普通项目不强制走 workflow）
└── settings.json                ← SessionStart hook 合并到此处（保留其他字段）
```

安装器只会清理源仓库中存在的同名 skill 目录——其他 skill 会被保留。`settings.json` 采用合并策略：只替换引用 spec-superflow 的 `SessionStart` 条目，保留其他事件 hook、`permissions`、`enabledPlugins` 等字段。

### 升级

重新运行安装命令即可覆盖运行时依赖、刷新 skill、重写 recovery command adapter、合并 `settings.json` 的 SessionStart hook：

```bash
npx spec-superflow@latest install-codebuddy
```

### 卸载

推荐使用专用卸载命令——它会从 `settings.json` 精确移除 spec-superflow 的 `SessionStart` 条目（保留其他 hook 与所有设置字段），删除运行时目录（含 `bin/` 下的 ssf shim）、commands、phase-guard 规则与 9 个 skill 目录，并从用户 PATH 中移除 `~/.codebuddy/spec-superflow/bin` 条目（Windows 用户环境变量 / POSIX shell 配置文件；其他 PATH 条目保持不变）：

```bash
ssf uninstall-codebuddy
```

`--dry-run` 预览卸载计划：

```bash
ssf uninstall-codebuddy --dry-run
```

指定 CodeBuddy 配置目录（默认 `~/.codebuddy`）：

```bash
ssf uninstall-codebuddy --config-dir /path/to/.codebuddy
```

> 卸载不会删除其他 skill、其他 rules、其他 hook 条目，也不会删除 `settings.json` 本身——只移除 spec-superflow 自己注入的内容。卸载后需重启 CodeBuddy Code CLI（或通过 `/hooks` 菜单审查）以刷新 hook 快照。

### 验证

```bash
ssf --version                                               # 新终端中应可执行（若已注册 PATH）
ls ~/.codebuddy/skills/                                       # 应包含 9 个 spec-superflow skill
ls ~/.codebuddy/spec-superflow/bin/                           # 应含 ssf / ssf.cmd / ssf.ps1
ls ~/.codebuddy/spec-superflow/hooks/session-start            # hook 脚本存在
cat ~/.codebuddy/settings.json | grep -A4 SessionStart        # SessionStart 指向 spec-superflow/hooks/session-start
grep allowed-tools ~/.codebuddy/commands/ssf/resume.md        # 应为 Bash(node:*)（非 npx）
head -2 ~/.codebuddy/rules/phase-guard.md                    # frontmatter 应含 alwaysApply: false
cat ~/.codebuddy/spec-superflow/package.json | grep version   # 期望版本，如 0.12.1
```

重启 CodeBuddy Code CLI 后，在对话中输入「用 workflow-start 开始」即可启动工作流。

---

## Trae

Trae IDE / TRAE Work 原生支持 `SKILL.md`。项目技能目录是 `.trae/skills/`，全局技能目录是 `~/.trae/skills/`；TRAE Work 也支持上传包含根级 `SKILL.md` 的 zip 或 `.skill` 文件，并可从内置 skill marketplace 安装。

### 安装（本地目录）

```bash
git clone https://github.com/MageByte-Zero/spec-superflow.git
mkdir -p .trae/skills
cp -R spec-superflow/skills/* .trae/skills/
```

全局安装：

```bash
mkdir -p ~/.trae/skills
cp -R spec-superflow/skills/* ~/.trae/skills/
```

### 升级

```bash
cd /path/to/spec-superflow && git pull
cp -R skills/* ~/.trae/skills/
```

### 卸载

```bash
rm -rf .trae/skills/
rm -rf ~/.trae/skills/
```

---

## Qoder

Qoder 读取 `.qoder/rules/*.md` 作为常驻上下文。安装脚本部署 skills 到 `.qoder/skills/`、运行时依赖到 `.qoder/spec-superflow/`、phase-guard 规则到 `.qoder/rules/phase-guard.md`（Qoder 自动加载，无需手动引用）。

### 安装

```bash
npx spec-superflow@latest install-qoder
```

或从本地仓库（开发 / 离线）：

```bash
node scripts/install-qoder.mjs --local /path/to/spec-superflow
```

### 升级

```bash
npx spec-superflow@latest install-qoder
```

### 卸载

```bash
rm -rf .qoder/skills .qoder/spec-superflow .qoder/rules/phase-guard.md
```

### 验证

```bash
ls .qoder/skills          # 应有 9 个 skill 目录
cat .qoder/rules/phase-guard.md
```

---

## Trae CN / 其他本地技能客户端

任何支持本地 `skills/` 目录的客户端，都可以用同样方式接入：

### 安装

```bash
git clone https://github.com/MageByte-Zero/spec-superflow.git
```

然后配置客户端从以下路径加载技能：

- `<repo>/skills`（直接指向仓库）
- 或复制 / symlink 到客户端指定的技能目录

### 升级

```bash
cd /path/to/spec-superflow && git pull
```

如果用的是复制方式，升级后需要重新复制到客户端技能目录。

### 卸载

删除客户端技能目录中的 spec-superflow 技能即可。

---

## Cline

Cline 原生读取 `.clinerules/*.md` 作为常驻上下文。安装脚本部署 skills 到 `.cline/skills/`、运行时依赖到 `.cline/spec-superflow/`、phase-guard 规则到 `.clinerules/phase-guard.md`（Cline 自动加载，无需手动引用）。

### 安装

```bash
npx spec-superflow@latest install-cline
```

或从本地仓库（开发 / 离线）：

```bash
node scripts/install-cline.mjs --local /path/to/spec-superflow
```

### 升级

```bash
npx spec-superflow@latest install-cline
```

### 卸载

```bash
rm -rf .cline/skills .cline/spec-superflow .clinerules/phase-guard.md
```

### 验证

```bash
ls .cline/skills          # 应有 9 个 skill 目录
cat .clinerules/phase-guard.md
```

---

## Kiro

AWS Kiro IDE 读取 `.kiro/steering/*.md` 作为 steering 规则。安装脚本部署 skills 到 `.kiro/skills/`、运行时依赖到 `.kiro/spec-superflow/`、phase-guard 规则到 `.kiro/steering/phase-guard.md`。

### 安装

```bash
npx spec-superflow@latest install-kiro
```

### 升级

```bash
npx spec-superflow@latest install-kiro
```

### 卸载

```bash
rm -rf .kiro/skills .kiro/spec-superflow .kiro/steering/phase-guard.md
```

### 验证

```bash
ls .kiro/skills
cat .kiro/steering/phase-guard.md
```

---

## Windsurf

Codeium Windsurf 读取 `.windsurf/rules/*.md` 作为规则。安装脚本部署 skills 到 `.windsurf/skills/`、运行时依赖到 `.windsurf/spec-superflow/`、phase-guard 规则到 `.windsurf/rules/phase-guard.md`。

### 安装

```bash
npx spec-superflow@latest install-windsurf
```

### 升级 / 卸载 / 验证

```bash
# 升级
npx spec-superflow@latest install-windsurf
# 卸载
rm -rf .windsurf/skills .windsurf/spec-superflow .windsurf/rules/phase-guard.md
# 验证
ls .windsurf/skills && cat .windsurf/rules/phase-guard.md
```

---

## Qwen Code

Qwen Code CLI（Gemini CLI fork）读取 `.qwen/rules/*.md` 作为规则。安装脚本部署 skills 到 `.qwen/skills/`、运行时依赖到 `.qwen/spec-superflow/`、phase-guard 规则到 `.qwen/rules/phase-guard.md`。

### 安装

```bash
npx spec-superflow@latest install-qwen
```

### 升级 / 卸载 / 验证

```bash
npx spec-superflow@latest install-qwen
rm -rf .qwen/skills .qwen/spec-superflow .qwen/rules/phase-guard.md
ls .qwen/skills && cat .qwen/rules/phase-guard.md
```

---

## Amazon Q Developer

Amazon Q Developer CLI 读取 `.amazonq/rules/*.md` 作为规则。安装脚本部署 skills 到 `.amazonq/skills/`、运行时依赖到 `.amazonq/spec-superflow/`、phase-guard 规则到 `.amazonq/rules/phase-guard.md`。

### 安装

```bash
npx spec-superflow@latest install-amazon-q
```

### 升级 / 卸载 / 验证

```bash
npx spec-superflow@latest install-amazon-q
rm -rf .amazonq/skills .amazonq/spec-superflow .amazonq/rules/phase-guard.md
ls .amazonq/skills && cat .amazonq/rules/phase-guard.md
```

---

## Roo Code

Roo Code（Roo Cline）读取 `.roo/rules/*.md` 作为规则。安装脚本部署 skills 到 `.roo/skills/`、运行时依赖到 `.roo/spec-superflow/`、phase-guard 规则到 `.roo/rules/phase-guard.md`。

### 安装

```bash
npx spec-superflow@latest install-roocode
```

### 升级 / 卸载 / 验证

```bash
npx spec-superflow@latest install-roocode
rm -rf .roo/skills .roo/spec-superflow .roo/rules/phase-guard.md
ls .roo/skills && cat .roo/rules/phase-guard.md
```

---

## Continue

Continue（VS Code 扩展）读取 `.continue/rules/*.md` 作为规则。安装脚本部署 skills 到 `.continue/skills/`、运行时依赖到 `.continue/spec-superflow/`、phase-guard 规则到 `.continue/rules/phase-guard.md`。

### 安装

```bash
npx spec-superflow@latest install-continue
```

### 升级 / 卸载 / 验证

```bash
npx spec-superflow@latest install-continue
rm -rf .continue/skills .continue/spec-superflow .continue/rules/phase-guard.md
ls .continue/skills && cat .continue/rules/phase-guard.md
```

---

## Pi

Pi agent 从 `.pi/skills/`（全局 `.pi/agent/skills/`）读取技能。Pi 没有规则目录，安装脚本只部署 skills 到 `.pi/skills/`、运行时依赖到 `.pi/spec-superflow/`；启动工作流时需手动调用 `/workflow-start`。

### 安装

```bash
npx spec-superflow@latest install-pi
```

### 升级 / 卸载 / 验证

```bash
npx spec-superflow@latest install-pi
rm -rf .pi/skills .pi/spec-superflow
ls .pi/skills   # 应有 9 个 skill 目录
```

> Pi 无 phase-guard 规则自动注入，会话中请显式 `用 workflow-start 开始`。

---

## 使用

安装完成后，告诉 Agent：

```
用 workflow-start 开始
```

`workflow-start` 会检查当前工件目录，判断你处于探索 / 规格 / 桥接 / 执行 / 收口的哪个阶段，然后自动路由到正确的下一个 skill。

- 启动新的变更 → `用 workflow-start 开始`
- 恢复旧的变更 → `继续上次的工作流`
- 不确定当前状态 → `帮我看看现在该干什么`

## 工作流目录约定

对于名为 `<change-name>` 的变更：

```text
changes/<change-name>/
├── proposal.md
├── design.md
├── tasks.md
├── specs/
│   └── <capability>/
│       └── spec.md
└── execution-contract.md
```

流程线：`proposal/specs/design/tasks -> execution-contract.md -> 用户批准 -> execution plan -> 开始实现`

规划本身不等于可以实现。如果 `execution-contract.md` 缺失、过时或未被用户批准，工作流会拒绝进入实现阶段。

### 受 guard 保护的执行计划

Full/legacy Hotfix 在 DP-4 必须保存 current execution plan 到
`<change>/.superpowers/sdd/execution-plan.json`；它不属于 `execution-contract.md`。
先运行 `ssf execution recommend`：它按任务量和 wave 策略列出 `inline`、
`batch-inline`、`sdd` 并给出推荐，并保存当前 wave 的推荐凭据到
`<change>/.superpowers/sdd/execution-recommendation.json`。Agent 展示候选项和理由后，
`plan` 与 `revise` 必须消费匹配当前 artifact、contract 和 wave 的凭据；用户用 `--confirm`
确认；若选择非推荐方式，必须用 `--acknowledge-recommendation` 记录风险确认。Batch
Inline 始终串行，不会表示并行。Quick、direct Hotfix 与 `tweak`
免除 contract、execution plan、review receipt 和 DP gate；它们在边界内验证后持久化 `test_result: pass`。

```bash
ssf execution recommend changes/my-change \
  --wave foundation:parallel:1.1,1.2 \
  --wave integration:serial:2.1:foundation --json
ssf execution plan changes/my-change --mode sdd --confirm --acknowledge-recommendation --reason "independent work" \
  --wave foundation:parallel:1.1,1.2 \
  --wave integration:serial:2.1:foundation
ssf execution show changes/my-change --json
# 修订可以保留或切换模式；保留适用证据和未解决失败，不强制升级。
ssf execution recommend changes/my-change \
  --wave foundation:parallel:1.1,1.2 \
  --wave integration:serial:2.1:foundation --json
ssf execution revise changes/my-change --mode sdd --confirm --acknowledge-recommendation --reason "need parallel work" \
  --wave foundation:parallel:1.1,1.2 \
  --wave integration:serial:2.1:foundation
ssf execution review changes/my-change --wave foundation --base <sha> --head <sha> \
  --report .superpowers/sdd/reviews/foundation.md --verdict pass
ssf finish changes/my-change
```

`--report` 相对于 `<change>` 解析，且必须位于
`<change>/.superpowers/sdd/reviews/` 之下。`--base` 和 `--head` 必须是该
`<change>` Git 工作树中的真实 commit，且 `base` 必须是 `head` 的祖先。
`pass` 回执要求 `base` 与 `head` 之间存在实际文件差异；final review 的起点是**开工锚点** `review_base`——`ssf workflow start` 进入 executing 时记录当时的 commit 与分支（受保护主干另由隔离上下文记录）；重复确认或改 scope 重启不会把锚点改成当前 HEAD——缺锚点时优先继承隔离上下文已记录的起点，起点确实未知的执行中变更则留空，终评报错并要求补写，因此主干名不是 `main`/`master`、以及工作直接提交在该主干上的仓库同样可以终评；只有既无开工锚点也无可识别主干的旧/手工分支才回退到明确目标的 merge-base。不能用 `HEAD~1`。
`<change>/.superpowers/sdd/reviews/` 的目录层级必须是物理、非符号链接目录；
report 本身必须为普通、非空、非符号链接文件。
在记录开工锚点之前就已进入执行的变更，可以用
`ssf state set <change-dir> review_base <开工提交>` 补写一次（`target_branch` 同）。
该命令会在写入前校验取值是本仓库的有效提交并保存规范化的完整 SHA——有效短 SHA 会被
规范化为完整 SHA 后落盘；无效引用或不存在的提交一律拒绝、不落盘，避免先写坏锚点再被
只写一次挡住而无法更正。
`review_base` 与 `target_branch` 只写一次：已记录的值不能通过 `ssf state set` 覆盖或清空，
否则审查范围可以被悄悄缩小；锚点确实写错时只能在状态文件中显式更正。

`ssf isolate <change-dir>` 默认使用当前目录中的特性分支，只有显式 `--worktree` 才创建工作树。创建隔离上下文后会自动递归初始化子模块（存在
`.gitmodules` 时），并向 `<change>/.superpowers/sdd/progress.md` 追加 cwd 不持续警告。
`ssf execution review` 在记录 receipt 前校验 head 必须被至少一个非 `main`/`master`
分支包含——head 只落在主干上会被拒绝且不写 receipt。当前 review policy 所要求的审查通过后，
`ssf finish <change-dir>` 一条命令完成收尾：`merge --no-ff` 回主干、验证主干包含
隔离分支全部提交；worktree 模式删除 worktree 与分支，branch 模式只删除隔离分支。`finish` 与 `review` 在 cwd 位于
worktree 之外时会输出含 worktree 绝对路径的 WARN（不阻断执行）。

每一个 wave 均须有当前 `pass` review receipt，才可启动依赖 wave 或进入 closing；
修订计划会废止旧 receipt。恢复、切换和手动保存属于 control-plane overlay，不增加第九个状态。

Delta spec 的规范路径是 `specs/<capability>/spec.md`。扁平的 `specs/<capability>.md` 和根级 `specs/spec.md` 都不会被当作合法规范静默通过。

### `ssf inject` 用法

```bash
ssf inject changes/my-change --platforms cursor
ssf inject changes/my-change --platforms all
```

省略 `--platforms` 时，只有在项目里**恰好检测到一个**平台标记时才会自动注入；如果检测到多个平台，必须显式传 `--platforms <platform>` 或 `--platforms all`。

### 会话恢复与可选 prototype

```bash
ssf resume                         # 恰好一个活跃 change 时才自动选择
ssf resume changes/my-change       # 只读恢复指定 change 摘要
ssf switch changes/another-change  # 只读返回明确 change 的恢复上下文
ssf save changes/my-change --task 1.1 --next "Run focused tests"
ssf checkpoint save changes/my-change --task 1.1 --next "Run focused tests"
ssf checkpoint list changes/my-change
ssf checkpoint show changes/my-change 1.1
ssf handoff create changes/my-change --type research --objective "Compare approaches" --expected-output "Recommendation" --acceptance "Evidence recorded"
ssf handoff list changes/my-change
ssf handoff finish changes/my-change <handoff-id>
ssf handoff resolve changes/my-change <handoff-id> --decision accept
```

`resume` 与 `switch` 是只读恢复操作；`resume` 只会在恰好一个活跃 change 时自动选择。`switch` 只返回明确目标的恢复上下文，不修改 cwd、TUI 会话或任何隐藏指针；CLI 本身不切换当前对话关注对象，CodeBuddy/WorkBuddy adapter 或宿主 Agent 可用该上下文完成该动作。`save` 只手动复用既有 checkpoint 协议，不自动 commit、push 或 sync。`/ssf:resume`、`/ssf:switch`、`/ssf:save` 是 CodeBuddy/WorkBuddy Markdown command adapter，会分发至相同的 CLI guard，不为其他平台承诺完全相同的 slash 名称。

Checkpoint 是任务级恢复上下文。`result-ready` handoff 在继续受影响的工作前必须显式审阅并 resolve。Prototype 只在用户明确确认后创建；后端、CLI、配置和内部重构不会自动进入 prototype 流程。handoff 结果不会自动修改 `design.md` 或 `tasks.md`。

## 验证

安装后验证：

- `workflow-start` skill 已可用
- 其余 8 个 skill 全部可见

## 故障排查

### Agent 找不到 skill

- 检查 skill 目录名是否与 skill 名一致
- 检查目录下是否存在 `SKILL.md`

### 工作流过早开始实现

从 `workflow-start` 入口开始，不要直接调用 `build-executor`。

Full/legacy 推荐流程：`exploring -> specifying -> bridging -> approved-for-build -> execution plan -> executing -> closing`

Quick（≤3 单模块代码文件/任务）与 direct Hotfix（incident，≤2）走 `exploring -> approved-for-build -> executing`。Quick 低风险时同轮推荐/接受；若涉及 PRD、Spec/Design、API、数据/权限或跨模块，必须展示风险并由用户选择 Quick 或 Full。选择 Quick 时记录 `tdd`、`new-test` 或 `bounded` 验证策略；direct Hotfix 必须复现原症状回归。legacy Hotfix 才走最小契约、DP-3、plan/review 路径。

Execution efficiency: Native = `inline`, default review policy `final`; SDD = optional delegation with `wave` review. `execution revise` may retain or change mode. Reports are immutable snapshots. `closing` is logical completion; recorded pending physical finish remains resumable. `finish` uses the recorded target and never force-removes work.


### Recovery and execution cost boundaries

Default isolation uses a feature branch in the current checkout; worktrees require explicit `--worktree`. Native execution reuses unchanged approvals and requires explicit authorization for delegation. Final reviews cover the full change through repairs. Unfinished physical finish remains recoverable and revalidates once per attempt.
