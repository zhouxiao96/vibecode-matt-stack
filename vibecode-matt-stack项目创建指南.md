vibecode-matt-stack 项目创建指南

本文档用于指导本地 Codex / Claude Code 按照方案在 D:\workspaces\vibecode-matt-stack 目录下完整创建项目工程。

使用方法：将此文件交给 Codex，并说："请按照此文档在 D:\workspaces\vibecode-matt-stack 目录下创建所有文件"。

一、项目概述

vibecode-matt-stack​ 是一个混合 AI 编码工具栈，将 vibecode-pro-max-kit（流程治理框架）与 mattpocock/skills（工程纪律技能）结合。

vibecode​ 负责：RIPER-5 七阶段门禁流程、磁盘化记忆、自愈循环、autopilot
matt skills​ 负责：TDD 红绿重构、 disciplined 调试、需求拷问、共享术语、架构体检

两者通过 agent 补丁衔接，互不侵入对方核心文件。

二、目录结构

请在 D:\workspaces\vibecode-matt-stack 下创建以下结构：

纯文本
vibecode-matt-stack/
├── package.json
├── install.sh
├── README.md
├── LICENSE
├── scripts/
│   ├── install.sh
│   ├── download-matt-skills.sh
│   ├── patch-agents.sh
│   └── setup-codex-links.sh
├── agents/
│   ├── vc-execute-agent.patch.md
│   ├── vc-validate-agent.patch.md
│   ├── vc-spec-agent.patch.md
│   └── vc-update-process-agent.patch.md
├── skills/
│   └── .gitkeep
└── .github/
    └── workflows/
        └── test.yml
三、文件内容
1. package.json
json
{
  "name": "vibecode-matt-stack",
  "version": "1.0.0",
  "description": "Hybrid AI coding harness: vibecode-pro-max-kit + mattpocock/skills",
  "bin": {
    "vibecode-matt-stack": "./install.sh"
  },
  "scripts": {
    "install": "./install.sh",
    "update": "./install.sh"
  },
  "repository": {
    "type": "git",
    "url": "https://github.com/zhouxiao96/vibecode-matt-stack.git"
  },
  "keywords": ["ai", "claude", "codex", "vibecode", "skills", "tdd"],
  "license": "MIT"
}
2. install.sh（项目根目录）
bash
#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec "$SCRIPT_DIR/scripts/install.sh"
3. README.md
markdown
# vibecode-matt-stack

> vibecode-pro-max-kit (流程治理) + mattpocock/skills (工程纪律) 的混合安装器

## 安装

### 方式一：npx（推荐）

\`\`\`bash
npx vibecode-matt-stack
\`\`\`

### 方式二：curl

\`\`\`bash
curl -fsSL https://raw.githubusercontent.com/zhouxiao96/vibecode-matt-stack/main/install.sh | bash
\`\`\`

## 前提条件

- Node.js ≥ 22
- git
- bash（macOS / Linux / WSL / Git Bash）
- 已安装 Claude Code 或 Codex CLI

## 安装流程

1. 首次运行会安装 vibecode-pro-max-kit
2. 提示你在 Claude Code 中运行 \`vc-setup\`（扫描代码库）
3. 再次运行此脚本，完成 matt skills 安装和 agent 补丁

## 包含的 skills

| Skill | 来源 | 用途 |
|-------|------|------|
| tdd | mattpocock | 红-绿-重构测试纪律 |
| diagnosing-bugs | mattpocock | disciplined 调试循环 |
| grill-me | mattpocock | 需求拷问 |
| grill-with-docs | mattpocock | 带文档的拷问 + 共享术语 |
| improve-codebase-architecture | mattpocock | 架构深度体检 |
| shared-language | mattpocock | 共享术语表 |

## 工作原理

vibecode 负责流程（RIPER-5 七阶段门禁），matt skills 负责代码质量纪律。
补丁将 matt skills 挂载到 vibecode 的 4 个关键 agent 中：
- vc-spec-agent → 模糊时调用 grill
- vc-validate-agent → 用 tdd 生成验收清单
- vc-execute-agent → 写代码走 tdd，修 bug 走 diagnosing-bugs
- vc-update-process-agent → 收尾后建议跑架构体检

## 更新

\`\`\`bash
npx vibecode-matt-stack@latest
\`\`\`

## License

MIT
4. LICENSE
text
MIT License

Copyright (c) 2024 vibecode-matt-stack contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
5. scripts/install.sh
bash
#!/usr/bin/env bash
set -e

echo "╔══════════════════════════════════════════════╗"
echo "║   vibecode-matt-stack installer              ║"
echo "║   vibecode (process) + matt (discipline)     ║"
echo "╚══════════════════════════════════════════════╝"
echo

# 必须在项目根目录运行
if [ ! -d ".git" ]; then
  echo "❌ 错误：请在 git 仓库根目录运行此脚本"
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(pwd)"

# Step 1: 安装 vibecode-pro-max-kit（如果还没装）
if [ ! -f ".claude/agents/vc-execute-agent.md" ]; then
  echo "📦 安装 vibecode-pro-max-kit..."
  curl -fsSL https://raw.githubusercontent.com/withkynam/vibecode-pro-max-kit/main/install.sh | bash
  echo
  echo "⚠️  vibecode 已安装。请先在 Claude Code 中运行 vc-setup，然后重新运行此脚本。"
  echo "   （vc-setup 需要扫描你的代码库，无法自动化）"
  exit 0
else
  echo "✅ vibecode-pro-max-kit 已存在，跳过安装"
fi

# Step 2: 下载 matt 的 skills
echo "📥 安装 matt 的 skills..."
bash "$SCRIPT_DIR/download-matt-skills.sh" "$PROJECT_ROOT"

# Step 3: 打补丁到 agent 文件
echo "🔧 给 vibecode agents 打补丁..."
bash "$SCRIPT_DIR/patch-agents.sh" "$PROJECT_ROOT" "$SCRIPT_DIR/.."

# Step 4: 配置 Codex 符号链接
echo "🔗 配置 Codex 链接..."
bash "$SCRIPT_DIR/setup-codex-links.sh" "$PROJECT_ROOT"

echo
echo "╔══════════════════════════════════════════════╗"
echo "║   ✅ 安装完成！                              ║"
echo "╠══════════════════════════════════════════════╣"
echo "║   现在你可以使用：                            ║"
echo "║   autopilot full: <你的任务>                  ║"
echo "║                                              ║"
echo "║   手动触发 matt 的技能：                      ║"
echo "║   /tdd, /diagnosing-bugs, /grill-me          ║"
echo "║   /improve-codebase-architecture             ║"
echo "╚══════════════════════════════════════════════╝"
6. scripts/download-matt-skills.sh
bash
#!/usr/bin/env bash
set -e

PROJECT_ROOT="$1"
SKILLS_DIR="$PROJECT_ROOT/.claude/skills"
mkdir -p "$SKILLS_DIR"

BASE_URL="https://raw.githubusercontent.com/mattpocock/skills/main/skills"

SKILLS=(
  "tdd.md"
  "diagnosing-bugs.md"
  "grill-me.md"
  "grill-with-docs.md"
  "improve-codebase-architecture.md"
  "shared-language.md"
)

for skill in "${SKILLS[@]}"; do
  echo "  ↓ $skill"
  curl -sL "$BASE_URL/$skill" -o "$SKILLS_DIR/$skill"
done

echo "✅ matt 的 skills 已安装到 .claude/skills/"
7. scripts/patch-agents.sh
bash
#!/usr/bin/env bash
set -e

PROJECT_ROOT="$1"
REPO_ROOT="$2"
AGENTS_DIR="$PROJECT_ROOT/.claude/agents"
MARKER="## Integrated Skills (Matt Pocock)"

patch_agent() {
  local agent_file="$1"
  local patch_file="$2"
  local full_path="$AGENTS_DIR/$agent_file"
  
  if [ ! -f "$full_path" ]; then
    echo "  ⚠️  $agent_file 不存在，跳过"
    return
  fi
  
  if grep -q "$MARKER" "$full_path"; then
    echo "  ⏭️  $agent_file 已打过补丁，跳过"
    return
  fi
  
  echo "  🔧 打补丁: $agent_file"
  echo "" >> "$full_path"
  cat "$REPO_ROOT/agents/$patch_file" >> "$full_path"
}

patch_agent "vc-execute-agent.md" "vc-execute-agent.patch.md"
patch_agent "vc-validate-agent.md" "vc-validate-agent.patch.md"
patch_agent "vc-spec-agent.md" "vc-spec-agent.patch.md"
patch_agent "vc-update-process-agent.md" "vc-update-process-agent.patch.md"

echo "✅ Agent 补丁完成"
8. scripts/setup-codex-links.sh
bash
#!/usr/bin/env bash
set -e

PROJECT_ROOT="$1"
CODEX_DIR="$PROJECT_ROOT/.codex"

if [ ! -d "$CODEX_DIR" ]; then
  echo "  ⚠️  .codex/ 不存在，跳过（vibecode 尚未为 Codex 初始化）"
  exit 0
fi

# 备份原有目录（如果存在且不是链接）
for d in agents skills; do
  if [ -d "$CODEX_DIR/$d" ] && [ ! -L "$CODEX_DIR/$d" ]; then
    mv "$CODEX_DIR/$d" "$CODEX_DIR/${d}.bak.$(date +%s)"
  fi
done

# 创建符号链接
ln -sf "../.claude/agents" "$CODEX_DIR/agents"
ln -sf "../.claude/skills" "$CODEX_DIR/skills"

echo "✅ Codex 符号链接已创建"
9. agents/vc-execute-agent.patch.md
markdown
## Integrated Skills (Matt Pocock)

- **TDD (`tdd` skill)**: Before writing any feature code, you MUST invoke the `tdd` skill to create a failing test first. Follow red-green-refactor strictly. Do not mark a task complete until the test goes green.
- **Diagnosing Bugs (`diagnosing-bugs` skill)**: When a bug is encountered during execution, immediately switch to the `diagnosing-bugs` skill. Follow its disciplined loop: reproduce → falsifiable hypothesis → instrumentation → regression → cleanup. Do NOT attempt ad-hoc fixes.
- **Grill with Docs (`grill-with-docs` skill)**: If at any point requirements become ambiguous (ambiguity score ≥ 2), pause and invoke `grill-with-docs` to clarify with the user and build shared language. Resume only after alignment.
10. agents/vc-validate-agent.patch.md
markdown
## Integrated Skills (Matt Pocock)

- Use the `tdd` skill to generate the acceptance test checklist. The validation must include red-green-refactor evidence — a failing test written first, then passing after the fix. This is the measuring stick for VALIDATE.
11. agents/vc-spec-agent.patch.md
markdown
## Integrated Skills (Matt Pocock)

- If ambiguity score ≥ 2, invoke `grill-me` or `grill-with-docs` before finalizing the SPEC. These skills ensure the user's intent is truly understood and documented in plain language. Do not proceed to INNOVATE until ambiguity is resolved.
12. agents/vc-update-process-agent.patch.md
markdown
## Integrated Skills (Matt Pocock)

- After completing the update process, suggest running `improve-codebase-architecture` to survey the codebase for deepening opportunities. This is a manual step — run it once every 3-5 features, not after every single update.
13. .github/workflows/test.yml
yaml
name: Test
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Validate shell scripts
        run: bash -n scripts/*.sh
14. skills/.gitkeep

（空文件，仅用于保留目录）

四、创建步骤（Codex 执行）

请按以下顺序操作：

在 D:\workspaces\` 下创建目录 vibecode-matt-stack`
将上述所有文件按路径写入
给所有 .sh 文件添加可执行权限：chmod +x install.sh scripts/*.sh
初始化 git 仓库：
bash
cd D:\workspaces\vibecode-matt-stack
git init
git add .
git commit -m "Initial release: vibecode + matt skills hybrid stack"
（可选）推送到 GitHub：
bash
gh repo create vibecode-matt-stack --public --push
五、使用方式

安装完成后，在任意项目中运行：

bash
npx vibecode-matt-stack

或在项目目录中执行：

bash
curl -fsSL https://raw.githubusercontent.com/zhouxiao96/vibecode-matt-stack/main/install.sh | bash
六、注意事项
命名空间隔离：永远不要给自定义 skills 或 agents 加 vc- 前缀
更新冲突：运行 vc-update 后可能需要重新打补丁，重新运行安装脚本即可
matt skills 更新：可定期重新下载覆盖 .claude/skills/ 下的对应文件
共享术语合并：matt 的 shared-language.md 和 vibecode 的 process/context/all-context.md 功能重叠，建议二选一

文档结束。Codex 请按照上述结构在 D:\workspaces\vibecode-matt-stack 中创建所有文件。
