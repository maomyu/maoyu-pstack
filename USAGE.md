# `maoyu-pstack` 使用指南（全项目通用 · Gemini / Antigravity / Orca 版）

这套技能已完整复刻上游 `cursor/plugins/pstack` v0.15.51（全部 **60 个子技能、22 个剧本、24 条工程原则、2 个审查/执行代理、11 篇官方指南与配套脚本**），并针对你本机的 Gemini / Antigravity / Orca 工具做了 1:1 映射。

全套打包在单一入口 `~/.agents/skills/maoyu-pstack/`（同时软链到 `~/.gemini/skills/maoyu-pstack`），**任何项目开新对话都能直接用，且只占 1 个全局 Skill 槽位，不撑爆上下文**。

---

## 一、在不同项目里怎么触发？

**不需要记 60 个技能名，也不需要配置每个项目。** 打开任意项目目录，直接给 Agent 下达**「目标 + 怎么算验收通过」**，开头提一句 `用 maoyu-pstack`（或 `走 pstack`）即可：

### 1. 做新功能（自动走 `feature` 剧本 + `architect` + `prove-it-works`）
> 用 `maoyu-pstack` 给这个项目加一个「导出 CSV」按钮。先给数据结构和改动计划，我确认后再写代码，最后跑真实页面验证导出的文件无乱码。

### 2. 修疑难 Bug（自动走 `bug-fix` 剧本：先复现再修根因）
> 用 `maoyu-pstack` 查一下这个 Bug：页面刷新两次后登录态丢失。先复现并定位根因，不要直接打补丁，修完用真实流程复验。

### 3. 做视觉/交互方案对比（自动走 `prototype` 剧本）
> 用 `maoyu-pstack` 的 prototype 剧本，给这个首页做 2 套风格完全不同的可点击小样，同屏对比后再决定合进正式代码。

### 4. 先看懂陌生代码库，不急着改（`how` / `why` / `blast-radius`）
> 用 `maoyu-pstack` 的 `how` 和 `why`，讲清楚这套支付回调是怎么流转的，以及改这个字段的影响半径（`blast-radius`）。

### 5. 给项目建立专属实机验收 Skill（`create-verification-skill`）
> 用 `maoyu-pstack` 的 `create-verification-skill`，给当前仓库建一个项目级验收 skill，以后每次改完能自动跑真实入口并截图证明没坏。

### 6. 交付前去 AI 味、删废话注释、深度挑刺（`interrogate` / `unslop` / `no-comments`）
> 用 `maoyu-pstack` 的 `interrogate` 和 `no-comments` 审查当前分支的改动，只报真能复现的问题，并清理多余注释。

### 7. 给项目规则或文档瘦身（`no-prose`）
> 用 `maoyu-pstack` 的 `no-prose` 检查当前项目的 `AGENTS.md` 和本地 skill，把没用的废话删掉，能改成脚本/lint 检查的改成硬检查。

### 8. 调整子代理模型档位（`setup-pstack`）
> 用 `maoyu-pstack` 的 `setup-pstack`，重新设置我的预算档位（large / medium / small）和各角色模型。
> 当前配置文件位置：`~/.gemini/pstack-models.md`（直接编辑也可以）。

---

## 二、怎么给不同项目配独立验收？

`pstack` 推崇**「全局 1 个通用底座 + 每个项目各自 1 个本地验收 Skill」**：
- 全局底座：就是现在的 `maoyu-pstack`（已经装好，所有项目共用）。
- 单个项目专属验收：进入某个项目后，让 Agent 跑一次 `maoyu-pstack` 的 `create-verification-skill`，它会把验收流程生成在该项目自己的 `.agents/skills/verify-<项目名>/` 里，**不污染全局**。

---

## 三、以后上游 `cursor/plugins/pstack` 更新了怎么同步？

只需要两条命令（会自动重跑全套 23 项工具映射检查和 0 断链检查）：

```bash
claude plugin update pstack@cursor-plugins
node ~/.agents/skills/maoyu-pstack/scripts/sync-from-upstream.mjs
```

---

## 四、目录结构一览

- `SKILL.md`：唯一对外暴露的顶层入口（防止 Codex / DSH / Antigravity 递归扫出 60 个 skill 撑爆上下文）
- `docs/harness-gemini.md`：完整的 Gemini / Antigravity / Orca 工具与模型映射表
- `docs/guide/`：官方 11 篇完整教程（`01-setup.md` ～ `10-recipes-and-pitfalls.md`）
- `bundle/`：全部 60 个子技能（含 `poteto-mode/playbooks/` 全部 22 个剧本、24 条 `principle-*` 原则和全套脚本）
- `agents/`：`poteto-agent.md` 与 `comment-sicko.md` 子代理规范
- `scripts/sync-from-upstream.mjs`：一键从上游同步并自检的构建脚本
