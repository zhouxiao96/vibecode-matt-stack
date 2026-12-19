# vibecode-matt-stack

> vibecode-pro-max-kit（流程治理）+ mattpocock/skills（工程纪律）的混合安装器

## 安装方式

### 推荐：Codex 全局离线安装

全局安装会把 vibecode agents 和 matt skills 安装到当前用户的
`CODEX_HOME`，对所有项目生效，不会在具体项目内创建 `.claude/` 或
`.codex/` 副本。

默认安装位置：

```text
Windows:     %USERPROFILE%\.codex
macOS/Linux: ~/.codex
```

安装内容：

```text
CODEX_HOME/
├── skills/                      # 41 个全局 skill
├── agents/                      # 15 个全局 agent
├── AGENTS.md                    # 追加全局 vibecode-matt-stack 受管区块
├── config.toml                  # 合并全局 Codex 配置
└── vibecode-matt-stack.json     # 安装清单和上游 commit
```

全局安装器会：

- 从本地 `vendor/` 读取全部内容，不下载上游仓库；
- 安装 41 个 skill 和 15 个 agent；
- 合并全局 `AGENTS.md`，保留已有内容；
- 合并 `config.toml`，保留已有配置；
- 将冲突文件备份到 `CODEX_HOME/.vibecode-backups/`；
- 支持重复执行，相同文件不会重复覆盖。

#### 前提条件

- Node.js 22 或更高版本；
- 已安装 Codex CLI；
- 目标电脑不需要网络访问 GitHub 或 npm。

离线包只包含 vibecode 和 mattpocock 内容。Codex CLI、Node.js、Git 和
Codex 登录凭据需要另行准备。

#### 源电脑打包

Windows PowerShell：

```powershell
cd D:\workspaces\vibecode-matt-stack
tar --exclude=.git -czf D:\vibecode-matt-stack-offline.tar.gz .
```

macOS/Linux：

```bash
cd /path/to/vibecode-matt-stack
tar --exclude=.git -czf /tmp/vibecode-matt-stack-offline.tar.gz .
```

#### 目标电脑解压并安装

Windows PowerShell：

```powershell
New-Item -ItemType Directory C:\tools\vibecode-matt-stack -Force
tar -xzf D:\vibecode-matt-stack-offline.tar.gz -C C:\tools\vibecode-matt-stack

cd C:\tools\vibecode-matt-stack
node scripts\install-global.mjs
```

也可以使用 npm 命令：

```powershell
cd C:\tools\vibecode-matt-stack
npm run global:install
```

macOS/Linux：

```bash
mkdir -p ~/tools/vibecode-matt-stack
tar -xzf /tmp/vibecode-matt-stack-offline.tar.gz \
  -C ~/tools/vibecode-matt-stack

cd ~/tools/vibecode-matt-stack
node scripts/install-global.mjs
```

#### 自定义 CODEX_HOME

```powershell
node scripts\install-global.mjs --codex-home "D:\codex-home"
```

```bash
node scripts/install-global.mjs --codex-home /opt/codex-home
```

也可以通过环境变量指定：

```powershell
$env:CODEX_HOME = "D:\codex-home"
node scripts/install-global.mjs
```

#### 验证全局安装

Windows PowerShell：

```powershell
Get-ChildItem "$env:USERPROFILE\.codex\skills" -Directory
Get-ChildItem "$env:USERPROFILE\.codex\agents" -File
Get-Content "$env:USERPROFILE\.codex\vibecode-matt-stack.json"

Test-Path "$env:USERPROFILE\.codex\skills\vc-setup\SKILL.md"
Test-Path "$env:USERPROFILE\.codex\skills\vc-autopilot\SKILL.md"
Test-Path "$env:USERPROFILE\.codex\skills\tdd\SKILL.md"
```

macOS/Linux：

```bash
ls ~/.codex/skills
ls ~/.codex/agents
cat ~/.codex/vibecode-matt-stack.json

test -f ~/.codex/skills/vc-setup/SKILL.md
test -f ~/.codex/skills/vc-autopilot/SKILL.md
test -f ~/.codex/skills/tdd/SKILL.md
```

安装完成后重新打开 Codex 会话。首次在具体项目中使用时运行：

```text
Run vc-setup
```

之后可使用：

```text
autopilot full: <任务描述>
```

或直接调用：

```text
/tdd
/diagnosing-bugs
/grill-me
/improve-codebase-architecture
```

#### 全局安装测试

```bash
npm run global:test
```

### 项目级安装（可选）

项目级安装会在目标项目内创建 `.claude/`、`.codex/`、`AGENTS.md` 和
`process/`，只对当前项目生效。

#### npx

首次使用需要能够访问 npm registry：

```bash
npx vibecode-matt-stack
```

#### curl

```bash
curl -fsSL https://raw.githubusercontent.com/zhouxiao96/vibecode-matt-stack/main/install.sh | bash
```

项目级离线安装：

```bash
cd /path/to/target-repository
bash /path/to/vibecode-matt-stack/install.sh "$(pwd)"
```

## 前提条件

- Node.js >= 22
- git
- bash（macOS / Linux / WSL / Git Bash）
- 已安装 Claude Code 或 Codex CLI

## 安装流程

1. 首次运行会安装 vibecode-pro-max-kit，并继续安装 matt skills、应用 agent 补丁和配置 Codex 链接。
2. 在 Claude Code 中运行 `vc-setup`，完成代码库扫描。

当前工程已经内置两个上游的最新快照：

- `vendor/vibecode-pro-max-kit`
- `vendor/mattpocock-skills`

正常安装过程只读取工程内的 `vendor/`，不会在执行 `npx` 后再次下载上游仓库。
当前锁定的仓库与 commit 记录在 `vendor/UPSTREAM.json`。
安装器会把较大的上游 Codex 指令拆分为精简入口 `AGENTS.md` 和完整参考
`AGENTS.full.md`，确保普通 Codex 启动不会截断核心 RIPER-5 规则。
安装器兼容 mattpocock/skills 的旧扁平布局（`skills/*.md`）和新分类布局
（`skills/<category>/<name>/SKILL.md`），并按整目录安装 skill 依赖文件。

## 包含的 skills

| Skill | 来源 | 用途 |
|-------|------|------|
| tdd | mattpocock | 红-绿-重构测试纪律 |
| diagnosing-bugs | mattpocock | disciplined 调试循环 |
| grill-me | mattpocock | 需求拷问 |
| grill-with-docs | mattpocock | 带文档的拷问与共享术语 |
| improve-codebase-architecture | mattpocock | 架构深度体检 |
| domain-modeling | mattpocock | 共享术语、术语表与 ADR |
| grilling | mattpocock | 多轮设计拷问 |
| codebase-design | mattpocock | TDD 使用的模块与接口词汇 |

## 工作原理

vibecode 负责流程（RIPER-5 七阶段门禁），matt skills 负责代码质量纪律。

补丁将 matt skills 挂载到 vibecode 的 4 个关键 agent：

- `vc-spec-agent`：模糊时调用 grill。
- `vc-validate-agent`：用 TDD 生成验收清单。
- `vc-execute-agent`：写代码走 TDD，修 bug 走 diagnosing-bugs。
- `vc-update-process-agent`：收尾后建议运行架构体检。

安装器也可以重复运行。已经存在的补丁不会重复追加；Codex 中非链接的
`agents` / `skills` 目录会先重命名备份，再创建指向 `.claude/` 的软链接；
无法创建链接时会自动回退为复制目录。

## 更新

```bash
npx vibecode-matt-stack@latest
```

维护离线快照时，在联网环境执行：

```bash
npm run vendor:update
```

该命令会重新抓取两个上游的当前 `main`，并更新 `vendor/UPSTREAM.json`。

## 验证

```bash
npm test
```

测试会安装一套完整离线栈，并检查：

- 15 个 vibecode agent 是否全部存在；
- agent 和 skill 名称是否重复或跨命名空间冲突；
- agent 引用的 skill 是否全部可解析；
- 4 个关键 agent 是否只应用一次 Matt Pocock 补丁；
- `.codex/agents` 和 `.codex/skills` 是否与 `.claude/` 内容一致。

## IoT TCP 网关

工程内包含独立网关实现：

```text
gateway/
```

运行测试和压测：

```bash
npm run gateway:test
npm run gateway:load -- --connections 1000 --batch-size 50
```

设计、阶段验证和压测报告位于：

```text
process/features/iot-tcp-gateway/active/iot-tcp-gateway_10-12-26/
```

## License

MIT
