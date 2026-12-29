# Install

`spec-superflow` 是一个自包含插件，**不需要**在运行时安装 OpenSpec 或 Superpowers。

源码血缘：

- [Fission-AI/OpenSpec](https://github.com/Fission-AI/OpenSpec) — 规划引擎（Schema 验证、Delta Spec、工件解析）
- [obra/superpowers](https://github.com/obra/superpowers) — 执行纪律（TDD 铁律、SDD、系统化调试、代码审查）

当前源码版本：**v3.0.0**。

每个安装渠道都把 Skill 与 CLI runtime 作为同一个版本单元部署和升级；Skill 只运行该安装包内的 runtime，不依赖 `PATH` 中其他渠道留下的 `ssf`。

---

## 本地使用

使用 Node.js 20+。在源码根目录运行 `npm ci`、`npm run build`，再用 `node scripts/spec-superflow.mjs --version` 和 `node scripts/spec-superflow.mjs runtime asset read templates/v3.md` 核对版本和资源。远程安装命令需要对应渠道已发布 v3，使用 `@latest` 前先核对版本。

## 从旧版升级

v3 不读取或迁移旧任务。保留旧目录，需要继续的工作先核实现状，再在新目录记录剩余事项。按原渠道更新完整插件，避免同时启用不同来源的副本。使用过同版本预览包的用户也要核对实际文件。

共享技能目录中先核对来源和本地改动。手工安装的旧版可能留下 `contract-builder`、`build-executor`、`release-archivist`，只移除确认属于旧安装的副本。重启客户端后应看到[六个入口](README.md#skills)。

## 共享目录卸载

仅移除确认由本插件安装的六个技能、对应的 `spec-superflow/` 运行时和规则文件。保留整个共享目录及其他插件的文件。若安装前已有同名文件，应从备份恢复。

## 平台总览

| 平台 | 安装 | 升级 | 卸载 |
|------|------|------|------|
| Claude Code | marketplace | `/plugin update` | `/plugin uninstall` |
| Cursor | `ssf install-cursor` | 重新运行脚本 | [按来源卸载](#共享目录卸载) |
| OpenAI Codex CLI | Plugin Directory / marketplace | marketplace refresh + re-add | `codex plugin remove` |
| OpenAI Codex App | Plugins 面板 / marketplace | CLI 更新后 App 面板启用 | App 面板禁用 |
| GitHub Copilot CLI | marketplace | `copilot plugin update` | `copilot plugin uninstall` |
| Gemini CLI | `gemini extensions install` | `gemini extensions update` | `gemini extensions uninstall` |
| OpenCode | plugin entry / skills 目录 | `git pull` | 移除插件配置或专用链接 |
| WorkBuddy | `ssf install-workbuddy` | 重新运行安装器 | 删除 marketplace 插件并禁用 |
| CatPaw（妙手，预览） | `ssf package-catpaw <new-dir>` 后在客户端导入 | 重新生成并导入整个文件夹 | 在妙手技能管理中卸载 |
| CodeBuddy Code CLI | `ssf install-codebuddy` | 重新运行安装器 | `ssf uninstall-codebuddy` |
| Trae IDE / TRAE Work | `.trae/skills` / 上传 zip 或 .skill / marketplace | `git pull` + 重新导入 | UI 卸载或删除技能目录 |
| Cline | `ssf install-cline` | 重新运行脚本 | [按来源卸载](#共享目录卸载) |
| Kiro | `ssf install-kiro` | 重新运行脚本 | [按来源卸载](#共享目录卸载) |
| Windsurf | `ssf install-windsurf` | 重新运行脚本 | [按来源卸载](#共享目录卸载) |
| Qwen Code | `ssf install-qwen` | 重新运行脚本 | [按来源卸载](#共享目录卸载) |
| Amazon Q Developer | `ssf install-amazon-q` | 重新运行脚本 | [按来源卸载](#共享目录卸载) |
| Roo Code | `ssf install-roocode` | 重新运行脚本 | [按来源卸载](#共享目录卸载) |
| Continue | `ssf install-continue` | 重新运行脚本 | [按来源卸载](#共享目录卸载) |
| Pi | `ssf install-pi` | 重新运行脚本 | [按来源卸载](#共享目录卸载) |
| Qoder | `ssf install-qoder` | 重新运行脚本 | [按来源卸载](#共享目录卸载) |
| ZCODE（兼容安装，先备份 `.zcode/hooks.json`） | `ssf install-zcode` | 重新运行脚本 | [按来源卸载](#共享目录卸载) |

---

## Claude Code

### 安装（推荐：Marketplace）

```bash
/plugin marketplace add MageByte-Zero/spec-superflow
/plugin install spec-superflow@spec-superflow
```

安装后加载 `hooks/hooks.json`。仅在检测到活动变更时提示可恢复，普通会话不注入内容。

### 升级

```bash
/plugin update spec-superflow@spec-superflow
```

普通任务启动时不运行版本检查。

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

### 安装与升级

在目标项目中运行。安装器会写入 `.cursor/hooks.json`。已有自定义钩子时先备份，安装后合并原有配置。

```bash
npx spec-superflow@latest install-cursor
```

本地源码安装时，改用以下命令，整套技能会绑定到同一份运行时。

```bash
node /absolute/path/to/spec-superflow/scripts/install-cursor.mjs --local /absolute/path/to/spec-superflow
node .cursor/spec-superflow/scripts/spec-superflow.mjs --version
```

### 卸载

按[共享目录卸载](#共享目录卸载)处理，并仅移除 `.cursor/hooks.json` 中本插件的 sessionStart 条目。

---

## OpenAI Codex CLI

Codex CLI 的主流方式是打开 `/plugins` 插件目录安装；自动化或社区分发场景使用 `codex plugin marketplace add`。

> Codex CLI / App 当前加载插件声明的 skills，但本插件通过 `.codex-plugin/plugin.json` 中的 `"hooks": {}` 明确不启用 SessionStart hooks。新会话可直接调用所需的专业技能，实施和恢复使用 `workflow-start`。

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
codex plugin marketplace add MageByte-Zero/spec-superflow --ref v3.0.0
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

仅在 `.agents/skills` 尚不存在时创建链接。

```bash
git clone https://github.com/MageByte-Zero/spec-superflow.git
mkdir -p your-project/.agents
ln -s /absolute/path/to/spec-superflow/skills your-project/.agents/skills
```

无法使用链接时，请使用插件模式，以保留技能与运行时的相对路径。

### 升级与卸载

在源码目录更新整个仓库。卸载时移除插件配置，或确认 `.agents/skills` 指向本仓库后仅移除该链接。

详细说明见 [.opencode/INSTALL.md](.opencode/INSTALL.md)。

---

## WorkBuddy

WorkBuddy 把 Skill 作为 marketplace 插件管理。安装器把 spec-superflow 部署为单个插件，包含 6 个 skill、运行时依赖（scripts/templates/dist/hooks）、phase-guard 规则和 `.codebuddy-plugin/plugin.json` 清单，写入 `~/.workbuddy/plugins/marketplaces/<marketplace>/plugins/spec-superflow/`。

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
├── skills/                         ← 6 个 skill（${CLAUDE_PLUGIN_ROOT} 已重写）
├── rules/phase-guard.md            ← phase-guard 规则（WorkBuddy 自动加载）
├── scripts/  templates/     ← 运行时依赖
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
ls ~/.workbuddy/plugins/marketplaces/cb_teams_marketplace/plugins/spec-superflow/skills   # 应有 6 个 skill 目录
cat ~/.workbuddy/plugins/marketplaces/cb_teams_marketplace/plugins/spec-superflow/rules/phase-guard.md
cat ~/.workbuddy/plugins/marketplaces/cb_teams_marketplace/plugins/spec-superflow/.codebuddy-plugin/plugin.json
```

重启 WorkBuddy 后，在对话中输入「用 workflow-start 开始」即可启动工作流。

---

## CatPaw（妙手，导入包预览）

针对新版妙手工作台，使用[官方支持的本地技能文件夹导入](https://catpaw.meituan.com/docs#/desktop/skills-market)，不写入未经确认的内部目录。在源码根目录运行以下命令。

```bash
node scripts/spec-superflow.mjs package-catpaw ./catpaw-spec-superflow
```

输出目录必须不存在。生成的目录包含根 `SKILL.md`、六个独立技能以及同版本 CLI 和所需资源。在妙手「技能」→ 导入本地技能中选择这个文件夹；应用仅需发现根技能 `spec-superflow`，其余流程按需读取包内文件。若选择 ZIP 导入，先压缩完整文件夹，不要只上传 `SKILL.md`。

使用时选择 `spec-superflow` 技能，或明确要求使用 spec-superflow。执行端需要 Node.js 20+ 和 Git。升级时用新版本 CLI 重新生成完整文件夹，再通过妙手导入；不要仅替换技能正文或单独升级全局 `ssf`。

当前已验证生成包移动后仍能运行 CLI、读取参考文档及恢复任务清单；尚未进行妙手客户端导入和模型调用验收，也未验证云端模式。

---

## CodeBuddy Code CLI

CodeBuddy Code CLI 直接从 `~/.codebuddy/skills/` 读取 skill，从 `~/.codebuddy/rules/*.md` 自动加载规则（支持 frontmatter 控制是否总是应用），SessionStart hook 从 `~/.codebuddy/settings.json` 的 `hooks` 字段加载（**不是** `~/.codebuddy/hooks/hooks.json`——CodeBuddy 用户级 `hooks.json` 不会被自动加载）。与 WorkBuddy 的 marketplace 插件模型不同，CodeBuddy CLI 把 skill 直接放进共享 `skills/` 目录，与其他 skill 共存；运行时依赖（scripts/templates/dist/hooks）放在独立的 `~/.codebuddy/spec-superflow/` 目录下作为 `${CLAUDE_PLUGIN_ROOT}`。安装器还会把三个 recovery command adapter 重写为调用已部署的本地 runtime（而非固定版本的 `npx` 包），并把 `phase-guard.md` 设为 `alwaysApply: false` 以避免影响普通项目。

### 安装（推荐：一键脚本）

```bash
npx spec-superflow@latest install-codebuddy
```

安装完成后，安装器会：

- 在 `~/.codebuddy/spec-superflow/bin/` 生成 `ssf`（POSIX）、`ssf.cmd` / `ssf.ps1`（Windows）命令 shim，指向已部署的 `scripts/spec-superflow.mjs`；
- 默认把 `bin/` 目录加入用户 PATH（幂等，重复安装不会产生重复条目），**新开终端**后即可像 `npm install -g spec-superflow` 一样直接使用 `ssf` 命令。

> **Windows 前置依赖**：SessionStart hook 通过 `bash "<path>"` 执行（`hooks/session-start` 是 bash 脚本），因此 Windows 上需要 `bash` 在 PATH 中——请先安装 **Git for Windows**（自带 Git Bash）或启用 **WSL**。普通目录中 hook 不注入内容；仅当当前目录存在 `.ssf.json` 时注入恢复提示。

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
│   ├── scripts/  templates/  dist/  hooks/
│   │   └── session-start        ← 输出 hookSpecificOutput（CodeBuddy 分支）
│   ├── bin/                     ← ssf 命令 shim（ssf / ssf.cmd / ssf.ps1，已加入用户 PATH）
│   └── package.json
├── skills/                      ← 部署的 skill（路径已重写；其他 skill 保留）
│   ├── workflow-start/
│   └── ... (6 skills)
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

推荐使用专用卸载命令——它会从 `settings.json` 精确移除 spec-superflow 的 `SessionStart` 条目（保留其他 hook 与所有设置字段），删除运行时目录（含 `bin/` 下的 ssf shim）、commands、phase-guard 规则与 6 个 skill 目录，并从用户 PATH 中移除 `~/.codebuddy/spec-superflow/bin` 条目（Windows 用户环境变量 / POSIX shell 配置文件；其他 PATH 条目保持不变）：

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
ls ~/.codebuddy/skills/                                       # 应包含 6 个 spec-superflow skill
ls ~/.codebuddy/spec-superflow/bin/                           # 应含 ssf / ssf.cmd / ssf.ps1
ls ~/.codebuddy/spec-superflow/hooks/session-start            # hook 脚本存在
cat ~/.codebuddy/settings.json | grep -A4 SessionStart        # SessionStart 指向 spec-superflow/hooks/session-start
grep allowed-tools ~/.codebuddy/commands/ssf/resume.md        # 应为 Bash(node:*)（非 npx）
head -2 ~/.codebuddy/rules/phase-guard.md                    # frontmatter 应含 alwaysApply: false
cat ~/.codebuddy/spec-superflow/package.json | grep version   # 期望版本，与源码版本一致
```

重启 CodeBuddy Code CLI 后，在对话中输入「用 workflow-start 开始」即可启动工作流。

---

## Trae

Trae IDE / TRAE Work 原生支持 `SKILL.md`。项目技能目录是 `.trae/skills/`，全局技能目录是 `~/.trae/skills/`；TRAE Work 也支持上传包含根级 `SKILL.md` 的 zip 或 `.skill` 文件，并可从内置 skill marketplace 安装。

### 安装与升级

将整个仓库保存在固定位置。客户端支持目录链接且目标路径尚不存在时，可使用下面的项目级链接。全局安装将目标换为 `~/.trae/skills`。仅复制技能正文会丢失随包 CLI，上传单个技能时无法使用完整的恢复和审批功能。

```bash
mkdir -p .trae
ln -s /absolute/path/to/spec-superflow/skills .trae/skills
```

更新时同步整个仓库。卸载时确认链接指向本仓库后仅移除该链接。已有共享目录时保留其内容。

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

按[共享目录卸载](#共享目录卸载)核对 `.qoder/skills` 中的技能及 `.qoder/spec-superflow`、`.qoder/rules/phase-guard.md`。

### 验证

```bash
ls .qoder/skills          # 应有 6 个 skill 目录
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
- 或将客户端指定的技能目录链接到该路径，保留完整仓库

### 升级

```bash
cd /path/to/spec-superflow && git pull
```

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

按[共享目录卸载](#共享目录卸载)核对 `.cline/skills` 中的技能及 `.cline/spec-superflow`、`.clinerules/phase-guard.md`。

### 验证

```bash
ls .cline/skills          # 应有 6 个 skill 目录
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

按[共享目录卸载](#共享目录卸载)核对 `.kiro/skills` 中的技能及 `.kiro/spec-superflow`、`.kiro/steering/phase-guard.md`。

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

### 升级与验证

卸载请按[共享目录卸载](#共享目录卸载)处理。

```bash
npx spec-superflow@latest install-windsurf
ls .windsurf/skills && cat .windsurf/rules/phase-guard.md
```

---

## Qwen Code

Qwen Code CLI（Gemini CLI fork）读取 `.qwen/rules/*.md` 作为规则。安装脚本部署 skills 到 `.qwen/skills/`、运行时依赖到 `.qwen/spec-superflow/`、phase-guard 规则到 `.qwen/rules/phase-guard.md`。

### 安装

```bash
npx spec-superflow@latest install-qwen
```

### 升级与验证

卸载请按[共享目录卸载](#共享目录卸载)处理。

```bash
npx spec-superflow@latest install-qwen
ls .qwen/skills && cat .qwen/rules/phase-guard.md
```

---

## Amazon Q Developer

Amazon Q Developer CLI 读取 `.amazonq/rules/*.md` 作为规则。安装脚本部署 skills 到 `.amazonq/skills/`、运行时依赖到 `.amazonq/spec-superflow/`、phase-guard 规则到 `.amazonq/rules/phase-guard.md`。

### 安装

```bash
npx spec-superflow@latest install-amazon-q
```

### 升级与验证

卸载请按[共享目录卸载](#共享目录卸载)处理。

```bash
npx spec-superflow@latest install-amazon-q
ls .amazonq/skills && cat .amazonq/rules/phase-guard.md
```

---

## Roo Code

Roo Code（Roo Cline）读取 `.roo/rules/*.md` 作为规则。安装脚本部署 skills 到 `.roo/skills/`、运行时依赖到 `.roo/spec-superflow/`、phase-guard 规则到 `.roo/rules/phase-guard.md`。

### 安装

```bash
npx spec-superflow@latest install-roocode
```

### 升级与验证

卸载请按[共享目录卸载](#共享目录卸载)处理。

```bash
npx spec-superflow@latest install-roocode
ls .roo/skills && cat .roo/rules/phase-guard.md
```

---

## Continue

Continue（VS Code 扩展）读取 `.continue/rules/*.md` 作为规则。安装脚本部署 skills 到 `.continue/skills/`、运行时依赖到 `.continue/spec-superflow/`、phase-guard 规则到 `.continue/rules/phase-guard.md`。

### 安装

```bash
npx spec-superflow@latest install-continue
```

### 升级与验证

卸载请按[共享目录卸载](#共享目录卸载)处理。

```bash
npx spec-superflow@latest install-continue
ls .continue/skills && cat .continue/rules/phase-guard.md
```

---

## Pi

Pi agent 从 `.pi/skills/`（全局 `.pi/agent/skills/`）读取技能。Pi 没有规则目录，安装脚本只部署 skills 到 `.pi/skills/`、运行时依赖到 `.pi/spec-superflow/`；按任务显式调用对应技能。

### 安装

```bash
npx spec-superflow@latest install-pi
```

### 升级与验证

卸载请按[共享目录卸载](#共享目录卸载)处理。

```bash
npx spec-superflow@latest install-pi
ls .pi/skills   # 应有 6 个 skill 目录
```

> Pi 无 phase-guard 规则自动注入，会话中请直接指定所需技能。

---

## 使用

明确调用 spec-superflow 后，简单任务直接处理。需要交接时，运行 `ssf init changes/<name> --tasks`，在任务目录维护 `tasks.md`。使用 `ssf resume changes/<name> --json` 只读恢复。`/ssf:save` 由宿主更新同一份任务清单。审批和同步示例见 [README](README.md) 与[随包指南](templates/v3.md)。

## 验证

运行 `ssf --version` 和 `ssf runtime asset read templates/v3.md`。若客户端未发现技能，检查安装目录中的 `skills/workflow-start/SKILL.md` 和同包的 `scripts/spec-superflow.mjs`，再重新加载客户端。
