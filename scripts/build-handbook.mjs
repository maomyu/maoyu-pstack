#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PSTACK_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_PATH = process.argv[2] || join(PSTACK_ROOT, "handbook.html");

// 1. Collect all real Markdown sources verbatim from disk
const DOCS = {};
function addDoc(key, relPath, title) {
  const abs = join(PSTACK_ROOT, relPath);
  if (!existsSync(abs)) throw new Error(`Missing doc file: ${abs}`);
  DOCS[key] = {
    key,
    title,
    rel: relPath,
    abs: `~/.agents/skills/maoyu-pstack/${relPath}`,
    md: readFileSync(abs, "utf8"),
  };
}

addDoc("root:SKILL.md", "SKILL.md", "顶层入口 SKILL.md");
addDoc("root:USAGE.md", "USAGE.md", "中文使用指南 USAGE.md");
addDoc("root:harness-gemini.md", "docs/harness-gemini.md", "Gemini/Orca 适配表 harness-gemini.md");

const bundleDirs = readdirSync(join(PSTACK_ROOT, "bundle")).sort();
for (const slug of bundleDirs) {
  const rel = `bundle/${slug}/RULE.md`;
  if (existsSync(join(PSTACK_ROOT, rel))) {
    addDoc(`skill:${slug}`, rel, `${slug} (RULE.md)`);
  }
}

const playbookFiles = readdirSync(join(PSTACK_ROOT, "bundle/poteto-mode/playbooks"))
  .filter((f) => f.endsWith(".md"))
  .sort();
for (const f of playbookFiles) {
  const slug = f.replace(/\.md$/, "");
  addDoc(`playbook:${slug}`, `bundle/poteto-mode/playbooks/${f}`, `playbook: ${slug}.md`);
}

// 2. Structured catalog data (all docKeys validated below)
const SCENARIOS = [
  {
    id: "new-feature",
    group: "写功能与重构",
    cls: "tag-hot",
    title: "做一个新功能（先架构、我拍板、再写码验货）",
    when: "不想让 AI 一上来闷头堆面条代码，也不想听它口头说「应该没问题」。",
    vars: [
      { key: "goal", label: "要加的功能", placeholder: "例如：支持导出筛选后的订单 CSV" },
      { key: "verify", label: "怎么算通过", placeholder: "例如：真机点导出后文件无乱码且行数匹配" }
    ],
    template: "用 maoyu-pstack 走 feature 剧本给当前项目加上「{{goal}}」。先用 architect 给出核心数据结构、接口边界和分步计划，等我确认后再写代码；写完后按 prove-it-works 原则跑真实流程验证「{{verify}}」，拿出实测证据再汇报。",
    docs: ["playbook:feature", "skill:architect", "skill:principle-prove-it-works", "root:SKILL.md"]
  },
  {
    id: "ui-prototypes",
    group: "界面与原型",
    cls: "tag-hot",
    title: "重大页面 / 交互改版（先做 3 套迥异原型盲选）",
    when: "首页、工作台或核心交互改版拿不准方向，避免直接改废正式仓库。",
    vars: [
      { key: "page", label: "目标页面/产品", placeholder: "例如：官网首页与作品详情页" },
      { key: "ref", label: "参考方向/约束", placeholder: "例如：学习极简画廊风，但保留视频卡片自动播放" }
    ],
    template: "走 maoyu-pstack 的 prototype 剧本，针对「{{page}}」在隔离目录里做 3 套风格与交互结构明显不同的可点击原型（要求：{{ref}}）。先不要动正式代码，双端（桌面 1440px 与手机 390px）实机截图对比发我拍板，选定后再改入正式仓库。",
    docs: ["playbook:prototype", "skill:principle-exhaust-the-design-space", "skill:principle-experience-first"]
  },
  {
    id: "pixel-parity",
    group: "界面与原型",
    cls: "tag-hot",
    title: "按设计稿 / 参考站做像素级 1:1 复刻",
    when: "已有明确参考图或旧页面，要求对齐排版、间距、字号和响应式细节。",
    vars: [
      { key: "target", label: "要对齐的目标", placeholder: "例如：新版定价页对齐 Figma 设计稿" }
    ],
    template: "走 maoyu-pstack 的 visual-parity 剧本完成「{{target}}」。双端抓取参考与当前实现的渲染截图，逐项核对间距、字重、对齐和溢出，直到视觉差异清零再交付。",
    docs: ["playbook:visual-parity", "skill:principle-prove-it-works"]
  },
  {
    id: "bug-root-cause",
    group: "修 Bug 与性能",
    cls: "tag-ship",
    title: "修难缠 Bug（先稳定复现、追根因、禁止打补丁）",
    when: "遇到偶发错、状态错乱、改了半天反复复发的疑难 Bug。",
    vars: [
      { key: "symptom", label: "Bug 现象", placeholder: "例如：页面刷新两次后登录态偶发丢失" }
    ],
    template: "用 maoyu-pstack 的 bug-fix 剧本排查这个问题：「{{symptom}}」。先稳定复现并追踪到系统第一次出错的源头，禁止在下游加兜底判空糊弄症状；如果同一前提下连试两次未过，立刻按 attack-the-premise 推翻假设。修完后用真实路径复验并附实测日志/截图。",
    docs: ["playbook:bug-fix", "skill:principle-fix-root-causes", "skill:principle-attack-the-premise"]
  },
  {
    id: "perf-hillclimb",
    group: "修 Bug 与性能",
    cls: "tag-review",
    title: "页面卡顿 / 接口慢（测基线 → 找瓶颈 → 爬山优化）",
    when: "首屏加载慢、滚动掉帧、构建或接口耗时高，需要用真数字证明提速。",
    vars: [
      { key: "target", label: "优化对象", placeholder: "例如：首页 3D 卡片列表滚动帧率" },
      { key: "metric", label: "目标指标", placeholder: "例如：移动端稳定 60fps 且首屏 < 2s" }
    ],
    template: "用 maoyu-pstack 的 perf-issue 与 hillclimb 剧本优化「{{target}}」，目标「{{metric}}」。先按 benchmark-checklist 测出可复现的基线数字并查明真正限制因素，每轮只改一个假设并复测，保留正向收益、回滚无效改动。",
    docs: ["playbook:perf-issue", "playbook:hillclimb", "skill:benchmark-checklist", "skill:principle-explain-the-number"]
  },
  {
    id: "runtime-forensics",
    group: "修 Bug 与性能",
    cls: "tag-ship",
    title: "排查内存泄漏 / 空闲 CPU 飙高 / Trace 档案分析",
    when: "页面开久了变卡崩溃，或手里有一份 Chrome Trace / cpuprofile / heap snapshot。",
    vars: [
      { key: "clue", label: "故障线索或档案路径", placeholder: "例如：Canvas 页面停留 5 分钟内存涨到 2GB" }
    ],
    template: "用 maoyu-pstack 的 runtime-forensics（如有现成 profile 则走 trace-forensics）剧本定位「{{clue}}」。通过插桩采样或档案解剖拿出确凿热点证据，先给根因报告和最小修复方案，不要盲猜改代码。",
    docs: ["playbook:runtime-forensics", "playbook:trace-forensics", "skill:principle-fix-root-causes"]
  },
  {
    id: "arena-hard-problem",
    group: "写功能与重构",
    cls: "tag-think",
    title: "攻克核心难题（多方案并行竞技场 PK + 缝合最强版）",
    when: "关键算法、核心状态机或高风险架构，担心单次尝试陷入局部最优。",
    vars: [
      { key: "task", label: "核心难题描述", placeholder: "例如：实现离线优先的本地数据同步冲突合并" }
    ],
    template: "这个模块非常关键，请用 maoyu-pstack 的 arena 同时跑 3 个独立实现方案来解决「{{task}}」。用真实用例做盲评打分，选出最强底座，再把落选方案里的局部亮点嫁接进去，最后把对比结论和最终实测结果交给我。",
    docs: ["skill:arena", "skill:principle-prove-it-works"]
  },
  {
    id: "refactor-clean",
    group: "写功能与重构",
    cls: "tag-clean",
    title: "重构臃肿老模块（先做减法，保证外部行为 100% 不变）",
    when: "文件太长、封装层层套娃、废弃兼容层堆积，想瘦身又怕改坏线上。",
    vars: [
      { key: "module", label: "要重构的模块", placeholder: "例如：src/checkout/ 下的旧支付适配层" }
    ],
    template: "走 maoyu-pstack 的 refactoring 剧本重构「{{module}}」。先按 subtract-before-you-add 清理死代码与废弃兼容壳，按 laziness-protocol 压平无意义包装层，保持外部可见行为完全不变，并实机验证所有主流程无回归。",
    docs: ["playbook:refactoring", "skill:principle-subtract-before-you-add", "skill:principle-laziness-protocol", "skill:principle-minimize-reader-load"]
  },
  {
    id: "understand-legacy",
    group: "读懂老代码",
    cls: "tag-think",
    title: "动陌生老代码前先三连侦查（链路 + 动机 + 影响半径）",
    when: "接手久没动过的仓库或关键逻辑，改之前想彻底摸清底细避免踩雷。",
    vars: [
      { key: "topic", label: "要摸清的模块/字段", placeholder: "例如：激活码绑定与单端互踢的会话校验逻辑" }
    ],
    template: "先不要改代码。用 maoyu-pstack 的 how、why 和 blast-radius 帮我只读侦查「{{topic}}」：1) 完整链路怎么流转；2) 当初为什么要这么设计；3) 如果动它，哪些远端调用方可能受波及（拿真实代码证明而不是口头猜测）。",
    docs: ["skill:how", "skill:why", "skill:blast-radius", "playbook:investigation"]
  },
  {
    id: "pre-ship-review",
    group: "把关与验收",
    cls: "tag-review",
    title: "上线 / 合并前毒舌深审（多模型找盲区 + 清废话注释）",
    when: "功能写完了准备发版或合 PR，想提前揪出竞态、边界漏洞和脏改动。",
    vars: [
      { key: "scope", label: "待审分支/范围", placeholder: "例如：当前分支相对 main 的全部改动" }
    ],
    template: "对「{{scope}}」依次执行 maoyu-pstack 的 interrogate（多视角对抗审查，只报真实可复现的隐患）、blast-radius（实测影响半径）和 no-comments（清理多余废话注释）。输出按严重度排序的问题清单与对应代码位置。",
    docs: ["skill:interrogate", "skill:blast-radius", "skill:no-comments"]
  },
  {
    id: "build-verify-skill",
    group: "把关与验收",
    cls: "tag-review",
    title: "给当前项目建一套专属「本地实机验收 Skill」",
    when: "想让以后每次改完代码，Agent 都能一键拉起真实程序按用户路径走完并截图自证。",
    vars: [
      { key: "app", label: "项目名称", placeholder: "例如：motion3d 或 激活码管理台" }
    ],
    template: "用 maoyu-pstack 的 create-verification-skill，先只读摸清「{{app}}」的启动命令、真实入口和核心用户路径，再在当前仓库的 .agents/skills/ 下生成专属本地验收 skill，并端到端真跑通 1 条核心路径把证据留给我看。",
    docs: ["skill:create-verification-skill", "skill:maintain-verification-skill", "skill:principle-build-the-lever"]
  },
  {
    id: "multi-phase-pr",
    group: "写功能与重构",
    cls: "tag-ship",
    title: "大工程分阶段交付（拆成可逐个验证的小步 + 干净 PR）",
    when: "任务横跨很多模块，一次性改完风险太大、Review 看不动。",
    vars: [
      { key: "epic", label: "大任务目标", placeholder: "例如：全站统一换肤并保留自动播放" }
    ],
    template: "用 maoyu-pstack 的 multi-phase-plan 剧本把「{{epic}}」拆成若干个每步结束都可独立运行验证的阶段（按 sequence-verifiable-units）。先给我完整分期路线图与每期验收标准，确认后再按步推进；每期完成后用 opening-a-pr 整理提交说明。",
    docs: ["playbook:multi-phase-plan", "playbook:opening-a-pr", "skill:principle-sequence-verifiable-units"]
  },
  {
    id: "pickup-or-ketchup",
    group: "沟通与沉淀",
    cls: "tag-clean",
    title: "中断接力 / 离开一阵回来快速补课",
    when: "昨天做一半断了，或者刚切去忙别的事回来，想知道磁盘真实进度和待拍板事项。",
    vars: [
      { key: "context", label: "要接手或补课的项目", placeholder: "例如：刚才停下来的重构分支" }
    ],
    template: "用 maoyu-pstack 的 session-pickup 与 ketchup 帮我核实「{{context}}」的真实磁盘现状（不要盲信旧总结）：1) 实际改了什么、哪些真的测过了；2) 现在卡在哪里；3) 有哪些事项在等我拍板。",
    docs: ["playbook:session-pickup", "skill:ketchup", "skill:recall"]
  },
  {
    id: "sharpen-idea",
    group: "沟通与沉淀",
    cls: "tag-think",
    title: "把模糊念头打磨成行家级清晰需求（不盲目扩范围）",
    when: "脑子里只有一个大概想法，不知道业内标准叫法，怕直接派活让 AI 理解跑偏。",
    vars: [
      { key: "idea", label: "你的原始想法", placeholder: "例如：我想让用户逛案例时顺手点一下就把风格带进输入框" }
    ],
    template: "先别写代码。针对我的想法「{{idea}}」，先用 maoyu-pstack 的 reframe 告诉我业内怎么定义这类设计、相邻领域有什么成熟解法，再用 sharpen 把它打磨成边界清晰、可直接验收的高质量需求，最后用 in-your-own-words 复述确认我们理解一致。",
    docs: ["skill:reframe", "skill:sharpen", "skill:in-your-own-words"]
  },
  {
    id: "unslop-and-bro",
    group: "沟通与沉淀",
    cls: "tag-clean",
    title: "去 AI 味文案 / 规则文档瘦身 / 把黑话翻译成人话",
    when: "产品文案、文档或 AGENTS.md 太啰嗦、AI 腔重，或者 Agent 技术汇报太绕。",
    vars: [
      { key: "target", label: "要清理的内容或文件", placeholder: "例如：官网首页文案 / 当前项目的 AGENTS.md" }
    ],
    template: "用 maoyu-pstack 的 unslop（如果是规则/Skill 文档再叠用 no-prose）清理「{{target}}」：删光机器套话、空洞修饰词和废话规则，能改成硬校验的指出来。最后用 bro 风格三句话大白话告诉我改了哪几点。",
    docs: ["skill:unslop", "skill:no-prose", "skill:bro"]
  },
  {
    id: "reflect-and-correct",
    group: "沟通与沉淀",
    cls: "tag-clean",
    title: "复盘本次踩坑，把教训固化进 Skill 或用代码锁死",
    when: "刚经历一轮排坑或发现 AI 老犯同一个错，不想下次再一遍遍靠嘴提醒。",
    vars: [
      { key: "issue", label: "反复出现的坑或偏好", placeholder: "例如：每次加新页面总忘补移动端 390px 检查" }
    ],
    template: "针对「{{issue}}」，运行 maoyu-pstack 的 reflect 与 correct：先判断能不能用类型、脚本或 lint 从结构上彻底封死这个错误；能写进代码的直接给方案，需要沉淀成工作习惯的直接定位到对应 Skill 给出最小修改方案。",
    docs: ["skill:reflect", "skill:correct", "skill:automate-me", "skill:principle-encode-lessons-in-structure"]
  }
];

const TOP = [
  { slug: "feature", zh: "严谨做新功能（默认主力）", cat: "开发主力", cls: "tag-hot", desc: "先定数据结构与模块边界，再分小步实现，最后跑真实应用证明可用，禁止自吹「应该没问题」。", prompt: "用 maoyu-pstack 给当前项目加上 [功能]，先给数据结构与方案我拍板再写代码，最后真机验证。", docs: ["playbook:feature", "skill:architect", "skill:principle-prove-it-works"] },
  { slug: "prototype", zh: "多套迥异原型盲选（刚刚用过）", cat: "视觉/交互", cls: "tag-hot", desc: "重大页面改版或交互拿不准时，在隔离目录做 2–3 套风格完全不同的可点小样，同屏对比定稿后再改正式代码。", prompt: "走 maoyu-pstack 的 prototype 剧本，给这个页面做 3 套完全不同方向的可交互原型先对比。", docs: ["playbook:prototype", "skill:principle-exhaust-the-design-space"] },
  { slug: "bug-fix", zh: "先复现、挖根因、再根治", cat: "排错主力", cls: "tag-hot", desc: "强制先稳定复现问题并追到第一出错点，拒绝写防御性补丁糊弄症状，修完用真实流程复验。", prompt: "用 maoyu-pstack 的 bug-fix 剧本查这个问题：[现象]，先复现找根因再修，修完给出实测证据。", docs: ["playbook:bug-fix", "skill:principle-fix-root-causes"] },
  { slug: "create-verification-skill", zh: "给项目建专属实机验收工具", cat: "验收杠杆", cls: "tag-review", desc: "为当前仓库生成一个本地验收 skill，像真实用户一样打开页面/调接口并截图验货，以后每次改完一键复测。", prompt: "用 maoyu-pstack 的 create-verification-skill，给这个仓库建一套本地实机验收 skill。", docs: ["skill:create-verification-skill"] },
  { slug: "interrogate", zh: "多模型毒舌盲审挑刺", cat: "质量把关", cls: "tag-review", desc: "拉出多个独立审查员专门找盲区、竞态、边界漏洞和逻辑硬伤，只报能实锤的问题，上线前防翻车神器。", prompt: "用 maoyu-pstack 的 interrogate 深度审查当前分支改动，帮我挑出所有真实隐患。", docs: ["skill:interrogate"] },
  { slug: "arena", zh: "多路并行 PK + 缝合最强版", cat: "攻克难题", cls: "tag-think", desc: "派多个候选方案同时解同一道难题，盲选最佳底座，再把落选方案里最亮的局部优点嫁接进去。", prompt: "这个模块太关键了，用 maoyu-pstack 的 arena 同时跑 3 个实现方案，择优融合。", docs: ["skill:arena"] },
  { slug: "architect", zh: "先画骨架再填肉", cat: "架构设计", cls: "tag-think", desc: "写实现前先定清晰的类型、接口签名、状态流和文件归属，避免 AI 边写边堆出面条代码。", prompt: "用 maoyu-pstack 的 architect 先设计好这套模块的类型和目录边界，我确认后再写实现。", docs: ["skill:architect"] },
  { slug: "how / why / blast-radius", zh: "改老代码前的三连侦查", cat: "读懂代码", cls: "tag-think", desc: "how 讲清链路怎么跑；why 翻历史讲清当初为什么这么写；blast-radius 实测改动会波及哪些地方。", prompt: "用 maoyu-pstack 的 how、why 和 blast-radius，帮我摸清这块逻辑和改动影响半径。", docs: ["skill:how", "skill:why", "skill:blast-radius"] },
  { slug: "unslop / no-comments", zh: "去 AI 味文案 + 清废话注释", cat: "打磨收尾", cls: "tag-clean", desc: "unslop 删光文章/UI 里的机器套话；no-comments 派注释洁癖审查员删掉多余注释。", prompt: "用 maoyu-pstack 的 unslop 和 no-comments 清理一遍这次改动的文案和注释。", docs: ["skill:unslop", "skill:no-comments"] },
  { slug: "bro", zh: "把黑话翻译成人话", cat: "沟通减负", cls: "tag-clean", desc: "觉得 Agent 刚才说得太技术、太绕时，直接打一个 bro（或说人话），立刻零术语重讲一遍。", prompt: "用 maoyu-pstack 的 bro，把刚才那段技术汇报用大白话重新讲给我听。", docs: ["skill:bro"] },
  { slug: "reframe / sharpen", zh: "把模糊想法磨成行家需求", cat: "产品思考", cls: "tag-think", desc: "reframe 教你业内准确术语和相邻领域解法；sharpen 把泛泛任务打深打透并重写提示词。", prompt: "我想做 [模糊想法]，先用 maoyu-pstack 的 reframe 和 sharpen 帮我梳理成专业清晰的需求。", docs: ["skill:reframe", "skill:sharpen"] },
  { slug: "automate-me / reflect / correct", zh: "让 AI 越用越懂你、不犯二错", cat: "持续进化", cls: "tag-clean", desc: "automate-me 把你的习惯沉淀为专属 skill；reflect 从对话提炼经验改写 skill；correct 把反复犯的错用代码/lint 锁死。", prompt: "用 maoyu-pstack 的 reflect 复盘刚才踩的坑，把可复用规则沉淀进技能里。", docs: ["skill:automate-me", "skill:reflect", "skill:correct"] }
];

const PLAYBOOKS = [
  { slug: "feature", zh: "新功能开发", cat: "开发", cls: "tag-hot", desc: "先定核心数据结构与架构，分小步实现，实机证明工作正常。", prompt: "走 maoyu-pstack 的 feature 剧本实现 [功能]。", docs: ["playbook:feature"] },
  { slug: "bug-fix", zh: "Bug 根因修复", cat: "排错", cls: "tag-hot", desc: "先复现、追根因、拒绝打补丁、给出运行时修复证据。", prompt: "走 maoyu-pstack 的 bug-fix 剧本排查并根治 [Bug]。", docs: ["playbook:bug-fix"] },
  { slug: "prototype", zh: "多原型对比选型", cat: "设计", cls: "tag-hot", desc: "2–3 套迥异可丢弃原型并排体验对比，拍板后再写正式代码。", prompt: "走 maoyu-pstack 的 prototype 剧本做 3 套对比原型。", docs: ["playbook:prototype"] },
  { slug: "visual-parity", zh: "像素级视觉 1:1 复刻", cat: "设计", cls: "tag-hot", desc: "把两套实现的 UI 对齐到像素级一致，逐张截图比对差值。", prompt: "走 maoyu-pstack 的 visual-parity 剧本把新页面和参考图对齐到像素一致。", docs: ["playbook:visual-parity"] },
  { slug: "investigation", zh: "只读深度调研", cat: "认知", cls: "tag-think", desc: "不改任何文件，系统查清某功能怎么跑、为何这么设计或对比竞品。", prompt: "走 maoyu-pstack 的 investigation 剧本只读调研 [问题]。", docs: ["playbook:investigation"] },
  { slug: "refactoring", zh: "行为不变重构", cat: "开发", cls: "tag-hot", desc: "先做减法删死代码与冗余层，保持外部行为 100% 不变并实测验证。", prompt: "走 maoyu-pstack 的 refactoring 剧本精简重构 [模块]。", docs: ["playbook:refactoring"] },
  { slug: "perf-issue", zh: "性能瓶颈定位优化", cat: "性能", cls: "tag-review", desc: "先测基线并找到真正瓶颈限制因素，优化后再用同口径复测。", prompt: "走 maoyu-pstack 的 perf-issue 剧本排查 [页面/接口] 卡顿并优化。", docs: ["playbook:perf-issue"] },
  { slug: "hillclimb", zh: "指标爬山迭代优化", cat: "性能", cls: "tag-review", desc: "围绕量化指标提出假设，小步实验，保留正向收益并回滚无效改动。", prompt: "走 maoyu-pstack 的 hillclimb 剧本把 [指标] 从 X 优化到 Y。", docs: ["playbook:hillclimb"] },
  { slug: "runtime-forensics", zh: "运行时取证排障", cat: "排错", cls: "tag-ship", desc: "查内存泄漏、空闲 CPU 飙高、偶发画面抖动等活体运行故障。", prompt: "走 maoyu-pstack 的 runtime-forensics 剧本查清这个内存泄漏。", docs: ["playbook:runtime-forensics"] },
  { slug: "trace-forensics", zh: "性能档案深度解剖", cat: "排错", cls: "tag-ship", desc: "分析现成的 cpuprofile、Chrome Trace、heap snapshot 或 spindump 文件。", prompt: "走 maoyu-pstack 的 trace-forensics 剧本分析这份 trace 文件。", docs: ["playbook:trace-forensics"] },
  { slug: "multi-phase-plan", zh: "多阶段/叠栈规划", cat: "规划", cls: "tag-think", desc: "大型改造拆成多个各自可独立验证交付的阶段或叠栈 PR。", prompt: "走 maoyu-pstack 的 multi-phase-plan 剧本拆解这个大重构。", docs: ["playbook:multi-phase-plan"] },
  { slug: "opening-a-pr", zh: "高质量提交与开 PR", cat: "交付", cls: "tag-ship", desc: "整理干净有序的 commit，并写出直击重点的简报式 PR 说明。", prompt: "走 maoyu-pstack 的 opening-a-pr 剧本整理提交并生成 PR。", docs: ["playbook:opening-a-pr"] },
  { slug: "babysit", zh: "全程看护 PR 到可合并", cat: "交付", cls: "tag-ship", desc: "处理冲突、修复 Review 意见、盯 CI 直到全绿可合。", prompt: "走 maoyu-pstack 的 babysit 剧本把 PR #12 盯到全绿。", docs: ["playbook:babysit"] },
  { slug: "shipping", zh: "自底向上安全合并上线", cat: "交付", cls: "tag-ship", desc: "按依赖顺序逐个验证并合并一组叠栈 PR。", prompt: "走 maoyu-pstack 的 shipping 剧本逐个合入这组 PR。", docs: ["playbook:shipping"] },
  { slug: "autonomous-run", zh: "长任务无人值守跑到底", cat: "自动", cls: "tag-ship", desc: "给足明确验收标准后，让 Agent 持续自主推进直到全部达标。", prompt: "走 maoyu-pstack 的 autonomous-run 剧本持续跑完这份任务清单。", docs: ["playbook:autonomous-run"] },
  { slug: "autopilot-stack", zh: "多 PR 自动推进待人审", cat: "自动", cls: "tag-ship", desc: "自动完成多个独立 PR 的开发与验收，停在待人工审核合并前。", prompt: "走 maoyu-pstack 的 autopilot-stack 剧本推进这套多 PR 计划。", docs: ["playbook:autopilot-stack"] },
  { slug: "autopilot-full", zh: "多 PR 自动推进至合并", cat: "自动", cls: "tag-ship", desc: "全自动完成多 PR 开发、验证直至合并（需明确授权）。", prompt: "走 maoyu-pstack 的 autopilot-full 剧本推进这组已批准任务。", docs: ["playbook:autopilot-full"] },
  { slug: "session-pickup", zh: "接手中断的旧会话", cat: "接力", cls: "tag-clean", desc: "核实磁盘真实状态而不是轻信旧总结，无缝接手半途而废的活。", prompt: "走 maoyu-pstack 的 session-pickup 剧本接手上次未完的分支。", docs: ["playbook:session-pickup"] },
  { slug: "pause-safely", zh: "安全暂停留交接现场", cat: "接力", cls: "tag-clean", desc: "中途要停下来时，清理临时状态并留下可供下一次秒接手的交接快照。", prompt: "走 maoyu-pstack 的 pause-safely 剧本把当前进度安全封存。", docs: ["playbook:pause-safely"] },
  { slug: "worktree-cleanup", zh: "安全清理旧 worktree", cat: "维护", cls: "tag-clean", desc: "逐个核验未提交改动与合入状态，安全清理已合并/废弃的 worktree。", prompt: "走 maoyu-pstack 的 worktree-cleanup 剧本清理废弃工作区。", docs: ["playbook:worktree-cleanup"] },
  { slug: "authoring-a-skill", zh: "编写高质量新 Skill", cat: "技能", cls: "tag-clean", desc: "遵循零废话与可触发原则，规范编写或改写一个 SKILL.md。", prompt: "走 maoyu-pstack 的 authoring-a-skill 剧本帮我写一个 maoyu-xxx 技能。", docs: ["playbook:authoring-a-skill"] },
  { slug: "eval", zh: "Skill 效果盲测评估", cat: "技能", cls: "tag-review", desc: "对新写的 Skill 或提示词做前后对比盲测，证明真的变强了。", prompt: "走 maoyu-pstack 的 eval 剧本盲测一下这个新 skill 的效果。", docs: ["playbook:eval"] }
];

const SKILLS = [
  { slug: "poteto-mode", zh: "总控工程模式", cat: "总控", cls: "tag-hot", desc: "总路由器：自动匹配 22 个剧本，强制简洁详实、先验后交付、合理用子代理。", prompt: "开启 maoyu-pstack / poteto-mode 来做这件事。" },
  { slug: "poteto-help", zh: "技能选型向导", cat: "总控", cls: "tag-clean", desc: "不确定该用 60 个里的哪一个？问它，它会告诉你该用哪个剧本或技能。", prompt: "用 maoyu-pstack 的 poteto-help，我遇到 [场景] 该用哪个技能？" },
  { slug: "setup-pstack", zh: "配置子代理模型档位", cat: "总控", cls: "tag-clean", desc: "按预算（large / medium / small）分配开发、盲审、竞技场等角色用哪个模型。", prompt: "用 maoyu-pstack 的 setup-pstack 帮我调一下模型预算档位。" },
  { slug: "figure-it-out", zh: "复杂任务自造剧本", cat: "总控", cls: "tag-think", desc: "遇到 22 个剧本都装不下的超大迁移或跨模块工程，现场设计一套可审计打法。", prompt: "用 maoyu-pstack 的 figure-it-out 为这次架构大迁移设计一套执行剧本。" },
  { slug: "architect", zh: "架构与类型先行", cat: "设计", cls: "tag-think", desc: "先写清晰的类型定义、函数签名和模块分层，再填充实现并在过程中持续把关。", prompt: "用 maoyu-pstack 的 architect 先定好这套模块的数据结构和接口。" },
  { slug: "arena", zh: "N 路竞技场择优缝合", cat: "设计", cls: "tag-think", desc: "并发跑 N 个独立候选解，挑出最强底座并把其他方案的闪光点嫁接进来。", prompt: "用 maoyu-pstack 的 arena 同时试 3 种解法并取长补短。" },
  { slug: "swarm", zh: "并发蜂群横向作业", cat: "并发", cls: "tag-hot", desc: "一次性扇出多个独立子任务并行扫查、批量改造或测试，最后汇总成一份结论。", prompt: "用 maoyu-pstack 的 swarm 并行审计这 10 个模块并汇总报告。" },
  { slug: "interrogate", zh: "多模型对抗式深审", cat: "审查", cls: "tag-review", desc: "让多个不同模型从敌对视角猛攻你的代码和方案，专抓盲区与真实可复现漏洞。", prompt: "用 maoyu-pstack 的 interrogate 狠狠挑一下这段改动的所有毛病。" },
  { slug: "how", zh: "代码链路走读", cat: "理解", cls: "tag-think", desc: "讲清某功能怎么跑的、新代码应该放哪个目录/哪层，改老仓库必备。", prompt: "用 maoyu-pstack 的 how 讲清这个订单状态流转是怎么串起来的。" },
  { slug: "why", zh: "设计动机考古", cat: "理解", cls: "tag-think", desc: "查清当初为什么要这么设计、为什么定了这个阈值，避免改坏历史权衡。", prompt: "用 maoyu-pstack 的 why 查清这里为什么特意绕开缓存。" },
  { slug: "teach", zh: "把复杂系统讲明白", cat: "理解", cls: "tag-think", desc: "联合跑 how + why，揉成一篇普通人也能真正听懂的系统讲解。", prompt: "用 maoyu-pstack 的 teach 把这套渲染管线从头讲懂给我听。" },
  { slug: "blast-radius", zh: "影响半径实测", cat: "审查", cls: "tag-review", desc: "不止看 diff，而是找改动可能波及的远端模块，并跑真实代码证明确实安全。", prompt: "用 maoyu-pstack 的 blast-radius 查一下改这个字段会不会炸别的地方。" },
  { slug: "tdd", zh: "测试驱动开发", cat: "验收", cls: "tag-review", desc: "先写会红的回归/行为测试，再写最小实现让测试变绿。", prompt: "用 maoyu-pstack 的 tdd 先补复现测试再修这个解析 Bug。" },
  { slug: "create-verification-skill", zh: "新建项目级实机验收", cat: "验收", cls: "tag-review", desc: "按真实用户操作路径为当前项目生成一套专属本地验收 skill，告别口头说测过了。", prompt: "用 maoyu-pstack 的 create-verification-skill 给本项目建实机验收。" },
  { slug: "maintain-verification-skill", zh: "刷新项目验收覆盖度", cat: "验收", cls: "tag-review", desc: "定期检查项目验收 skill 有没有落后于新功能，按真实运行补齐缺口。", prompt: "用 maoyu-pstack 的 maintain-verification-skill 更新本仓库的验收地图。" },
  { slug: "create-formal-verification-skill", zh: "建形式化数学验证", cat: "验收", cls: "tag-review", desc: "针对最不能出错的核心状态机/资金/并发逻辑，生成 TLA+/Lean 等形式化验证技能。", prompt: "用 maoyu-pstack 的 create-formal-verification-skill 给扣费状态机建形式化验证。" },
  { slug: "maintain-formal-verification-skill", zh: "同步形式化验证模型", cat: "验收", cls: "tag-review", desc: "代码变了之后，把对应的形式化模型与性质约束同步拉齐。", prompt: "用 maoyu-pstack 的 maintain-formal-verification-skill 对齐最新代码。" },
  { slug: "statechart", zh: "形式化模型可视化", cat: "验收", cls: "tag-review", desc: "跑 TLC/Lean4 并把状态机与最短反例路径画成清晰 Mermaid 图。", prompt: "用 maoyu-pstack 的 statechart 检查这个 TLA+ 模型并画出状态图。" },
  { slug: "benchmark-checklist", zh: "性能数据防造假体检", cat: "验收", cls: "tag-review", desc: "发性能跑分前逐项体检：有没有真的干活、瓶颈是谁、可否复现、有没有测偏。", prompt: "用 maoyu-pstack 的 benchmark-checklist 复核这组提速数据靠不靠谱。" },
  { slug: "unslop", zh: "一键去 AI 味", cat: "打磨", cls: "tag-clean", desc: "删光文档、说明、文案里的套话、空洞副词和经典 AI 腔。", prompt: "用 maoyu-pstack 的 unslop 把这篇产品介绍改干净。" },
  { slug: "no-comments", zh: "清理多余代码注释", cat: "打磨", cls: "tag-clean", desc: "派 Comment Sicko 揪出废话注释、过时注释，能用命名/类型表达的就删注释。", prompt: "用 maoyu-pstack 的 no-comments 清理本次 PR 里的多余注释。" },
  { slug: "no-prose", zh: "给规则文档和 Skill 瘦身", cat: "打磨", cls: "tag-clean", desc: "审查 AGENTS.md 和 skill 里的废话：能改成 lint/测试硬约束的改代码，其余盲测删减。", prompt: "用 maoyu-pstack 的 no-prose 给这个仓库的 AGENTS.md 做一次彻底瘦身。" },
  { slug: "technical-writing", zh: "专业技术文档规范", cat: "打磨", cls: "tag-clean", desc: "按 Diátaxis 框架与清晰短句标准写 README、API 文档或操作指南。", prompt: "用 maoyu-pstack 的 technical-writing 重写这份接入文档。" },
  { slug: "typescript-best-practices", zh: "TypeScript 最佳工程实践", cat: "代码", cls: "tag-hot", desc: "读写 .ts/.tsx 时确保类型收窄、边界校验与干净架构，避免 any 满天飞。", prompt: "按 maoyu-pstack 的 typescript-best-practices 审查这段 TS 代码。" },
  { slug: "bro", zh: "大白话重述", cat: "沟通", cls: "tag-clean", desc: "把上一条充满术语的话翻译成零黑话大白话。", prompt: "bro，把上面那段话用人话重说一遍。" },
  { slug: "in-your-own-words", zh: "复述对齐防理解跑偏", cat: "沟通", cls: "tag-think", desc: "动工前让 Agent 用自己的话复述你的真实目标与痛点，确认没会错意再动手。", prompt: "动手前先用 maoyu-pstack 的 in-your-own-words 复述一遍你要帮我解决什么。" },
  { slug: "reframe", zh: "帮你把想法翻译成专业行话", cat: "思考", cls: "tag-think", desc: "告诉你业内怎么称呼你想做的东西、隔壁领域怎么解过同类题，并帮你重写描述。", prompt: "用 maoyu-pstack 的 reframe 帮我重新定义这个产品点子。" },
  { slug: "sharpen", zh: "把任务磨深不磨大", cat: "思考", cls: "tag-think", desc: "不盲目扩范围，而是帮你想深一层边界与验收标准，重写成极高质量的提示词。", prompt: "用 maoyu-pstack 的 sharpen 把我这段需求提示词打磨得更精准。" },
  { slug: "recall", zh: "快速拼回近期上下文", cat: "接力", cls: "tag-clean", desc: "从聊天历史、当前磁盘状态和旧记录里拼出一页紧凑的现状简报。", prompt: "用 maoyu-pstack 的 recall 帮我快速回忆这个项目现在的真实状态。" },
  { slug: "ketchup", zh: "离开回来快速补课", cat: "接力", cls: "tag-clean", desc: "你忙完别的回来，用白话和小图快速告诉你这段时间变了啥、哪些事在等你拍板。", prompt: "用 maoyu-pstack 的 ketchup 帮我快速补课刚才发生了什么。" },
  { slug: "ketchup-video", zh: "幻灯短视频版进度播报", cat: "接力", cls: "tag-clean", desc: "和 ketchup 一样同步进展，但打包成带字幕的短幻灯片视频加下方待拍板清单。", prompt: "用 maoyu-pstack 的 ketchup-video 给我出一份刚才进度的短视频播报。" },
  { slug: "show-me-your-work", zh: "长任务决策留痕表", cat: "审计", cls: "tag-review", desc: "跑长任务或无人值守时，每做一次关键决定记一行 TSV（做什么/为什么/证据/结果）。", prompt: "这次长任务开启 maoyu-pstack 的 show-me-your-work，把每个决策记清证据。" },
  { slug: "reflect", zh: "复盘对话反哺 Skill", cat: "进化", cls: "tag-clean", desc: "从当前对话挖掘踩坑与好做法，直接落成对已有 Skill 的具体改动。", prompt: "用 maoyu-pstack 的 reflect 复盘这次任务，把教训更新到对应技能里。" },
  { slug: "correct", zh: "把重复犯错结构性封死", cat: "进化", cls: "tag-clean", desc: "找出 Agent 在仓库里反复犯的错，优先用架构/类型/lint/测试彻底杜绝。", prompt: "用 maoyu-pstack 的 correct 把 Agent 总忘更新这个映射表的问题彻底封死。" },
  { slug: "automate-me", zh: "把你的个人风格变成 Skill", cat: "进化", cls: "tag-clean", desc: "提炼你的审美、代码品味和协作偏好，打包成专属个人工作流技能。", prompt: "用 maoyu-pstack 的 automate-me 把我平时的工作习惯总结成一个专属 skill。" },
  { slug: "make-bot-ui", zh: "给 Bot 做 Webhook 控制台 UI", cat: "扩展", cls: "tag-clean", desc: "给自动化 Bot 搭建带按钮和鉴权的自定义控制面板页面（特定 Webhook 场景）。", prompt: "用 maoyu-pstack 的 make-bot-ui 做一个触发这个 webhook 的操作面板。" }
].map((x) => ({ ...x, docs: [`skill:${x.slug}`] }));

const PRINCIPLES = [
  { slug: "prove-it-works", zh: "拿真证据证明能用", cat: "验证", cls: "tag-review", desc: "绝不靠逻辑上没问题或口头汇报过关，必须跑真实入口、看真实产物、查真实 diff。", prompt: "按 prove-it-works 原则，把真实运行结果和截图拿给我看。" },
  { slug: "experience-first", zh: "用户体验优先于写起来方便", cat: "产品", cls: "tag-hot", desc: "宁可少做几个但做到极致顺滑，也不要为了省事做出一堆粗糙功能。", prompt: "这里按 experience-first 原则取舍，别为了代码省事牺牲手感。" },
  { slug: "exhaust-the-design-space", zh: "重大设计先做 2–3 套迥异原型", cat: "设计", cls: "tag-hot", desc: "没先例的 UI 或架构别上来就赌唯一方案，先做 2–3 套反差大的小样并排比较。", prompt: "按 exhaust-the-design-space，先给 3 套完全不同思路的原型。" },
  { slug: "subtract-before-you-add", zh: "先做减法，再做加法", cat: "重构", cls: "tag-clean", desc: "加新功能或重构前，先删死代码、多余校验和旧占位，在更干净的地基上建新东西。", prompt: "按 subtract-before-you-add，先把废弃旧代码清掉再加新逻辑。" },
  { slug: "laziness-protocol", zh: "极简克制，偏向删除", cat: "重构", cls: "tag-clean", desc: "能用更小改动解决就绝不新造抽象层、封装壳或花哨传参。", prompt: "按 laziness-protocol 审一下 diff，把不必要的抽象层都压平。" },
  { slug: "fix-root-causes", zh: "治本不治标", cat: "排错", cls: "tag-ship", desc: "一路追到系统第一次出错的源头去修，不要到处塞 if 判空遮盖非法状态。", prompt: "按 fix-root-causes 追出源头，别只在下游加兜底判空。" },
  { slug: "attack-the-premise", zh: "连败两次就推翻前提", cat: "排错", cls: "tag-ship", desc: "同一前提下修了两次还过不了关，立刻停下来把隐含假设写出来直接实证。", prompt: "已经修两次没过，按 attack-the-premise 先验证我们的前提是不是错的。" },
  { slug: "foundational-thinking", zh: "先把数据结构想对", cat: "架构", cls: "tag-think", desc: "动手前先定对核心类型、状态模型和共享边界，数据结构对了下游逻辑自然顺。", prompt: "先按 foundational-thinking 定好数据结构，先别急着写页面代码。" },
  { slug: "model-the-domain", zh: "用领域模型消灭散乱分支", cat: "架构", cls: "tag-think", desc: "代码到处都是重复 if/else 或跨文件暗含结构假设时，把状态显式建模。", prompt: "这里分支太乱了，按 model-the-domain 重建清晰状态模型。" },
  { slug: "type-system-discipline", zh: "让非法状态无法被表达", cat: "架构", cls: "tag-think", desc: "善用类型系统与边界解析，把本该编译期拦住的错在入口彻底拦死。", prompt: "按 type-system-discipline 收紧这里的类型定义。" },
  { slug: "boundary-discipline", zh: "校验集中在系统边界", cat: "架构", cls: "tag-think", desc: "CLI/网络/配置入口严格校验，内部模块充分信任已校验类型，不层层重复防卫。", prompt: "按 boundary-discipline 把散在内部的校验统一收口到入口边界。" },
  { slug: "build-the-lever", zh: "先造省力杠杆再干活", cat: "效率", cls: "tag-hot", desc: "凡是非一次性琐事，先写脚本、codemod 或验收工具，用工具批处理和自证。", prompt: "按 build-the-lever 先写个自动校验脚本，别纯手工一个个肉眼对。" },
  { slug: "encode-lessons-in-structure", zh: "教训写进结构，不靠嘴重复", cat: "进化", cls: "tag-clean", desc: "同一件事提醒第二遍时，改成 lint、类型、脚本或单测自动拦住。", prompt: "按 encode-lessons-in-structure 把这个规范做成自动检查。" },
  { slug: "guard-the-context-window", zh: "保护主对话上下文", cat: "效率", cls: "tag-clean", desc: "大日志、大批量读文件派子代理消化，主对话只留提炼结论，防越跑越傻。", prompt: "按 guard-the-context-window 派子代理去扫全库，给我精炼结论就行。" },
  { slug: "explain-the-number", zh: "先解释数字再相信数字", cat: "验证", cls: "tag-review", desc: "任何提速、耗时、跑分或评测数字，先查清限制因素和口径再下结论。", prompt: "按 explain-the-number 解释清楚这个提速 40% 到底省在哪一步。" },
  { slug: "test-behavior-not-implementation", zh: "测用户可见行为，不测内部细节", cat: "验证", cls: "tag-review", desc: "测试断言用户能观察到的结果，让重构内部实现时不误报、真坏时必拦截。", prompt: "按 test-behavior-not-implementation 重写这组脆弱的单元测试。" },
  { slug: "sequence-verifiable-units", zh: "拆成可逐个验证的小步", cat: "交付", cls: "tag-ship", desc: "大改造拆成每一步结束都处于可运行可验证状态的序列，步步落袋为安。", prompt: "按 sequence-verifiable-units 拆成 3 个每步可独立跑通的小阶段。" },
  { slug: "outcome-oriented-execution", zh: "奔着目标架构收敛", cat: "重构", cls: "tag-think", desc: "明确边界的重写直接收敛到终态，别为了过渡堆一堆临时兼容层。", prompt: "按 outcome-oriented-execution 直接收口到新架构，别留过渡胶水。" },
  { slug: "migrate-callers-then-delete-legacy-apis", zh: "迁完调用方当场删旧接口", cat: "重构", cls: "tag-clean", desc: "新内部 API 出来后同一波迁完所有调用方并删旧 API，不留僵尸双轨。", prompt: "按 migrate-callers-then-delete-legacy-apis 同一波把老接口清掉。" },
  { slug: "redesign-from-first-principles", zh: "新需求逼近边界时从第一性原理重想", cat: "架构", cls: "tag-think", desc: "新需求硬塞进老设计已经别扭时，退一步重新设计更简洁的整体结构。", prompt: "按 redesign-from-first-principles 别打补丁了，重新设计这块。" },
  { slug: "minimize-reader-load", zh: "降低阅读代码的心智负担", cat: "代码", cls: "tag-clean", desc: "折叠只有一处调用的无意义包装层，减少来回跳转和隐藏状态。", prompt: "按 minimize-reader-load 扁平化这几层来回倒手的包装函数。" },
  { slug: "make-operations-idempotent", zh: "操作可重试且幂等", cat: "稳健", cls: "tag-ship", desc: "命令、脚本、批处理中途崩溃重跑必须收敛到同一干净终态，不越跑越脏。", prompt: "按 make-operations-idempotent 确保这个同步脚本中途断了重跑也安全。" },
  { slug: "separate-before-serializing-shared-state", zh: "先解耦共享状态再考虑加锁", cat: "并发", cls: "tag-ship", desc: "多代理/多线程可能撞同一文件或分支时，优先物理隔离，万不得已再串行。", prompt: "按 separate-before-serializing-shared-state 把两个任务隔开独立目录跑。" },
  { slug: "never-block-on-the-human", zh: "可逆小事别卡着等人类点头", cat: "节奏", cls: "tag-hot", desc: "低风险可逆细节自己果断推进，只在真正高影响或不可逆的岔路口请你拍板。", prompt: "可逆细节按 never-block-on-the-human 自己决策，关键选型再问我。" }
].map((x) => ({ ...x, docs: [`skill:principle-${x.slug}`] }));

// Validate every referenced doc key exists
for (const list of [SCENARIOS, TOP, PLAYBOOKS, SKILLS, PRINCIPLES]) {
  for (const item of list) {
    for (const k of item.docs) {
      if (!DOCS[k]) throw new Error(`Missing DOCS key: ${k}`);
    }
  }
}

function safeJson(obj) {
  return JSON.stringify(obj).replace(/<\//g, "<\\/");
}

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>maoyu-pstack 场景复用提示词 &amp; SKILL.md 查阅台</title>
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: var(--background, #ffffff);
    color: var(--foreground, #171717);
    font-family: var(--font-sans, -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", sans-serif);
    -webkit-font-smoothing: antialiased;
    line-height: 1.55;
  }
  .wrap {
    max-width: 1080px;
    margin: 0 auto;
    padding: 22px 20px 40px;
  }
  .hero {
    background: var(--card, #ffffff);
    border: 1px solid var(--border, rgba(23,23,23,0.1));
    border-radius: calc(var(--radius, 12px) + 4px);
    padding: 20px 22px;
    margin-bottom: 16px;
  }
  .hero-top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 8px;
  }
  .hero h1 {
    margin: 0;
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: var(--card-foreground, #171717);
  }
  .badge-row { display: flex; flex-wrap: wrap; gap: 6px; }
  .pill {
    display: inline-flex;
    align-items: center;
    padding: 3px 9px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 600;
    background: var(--secondary, #f3f3f2);
    color: var(--secondary-foreground, #262626);
    border: 1px solid var(--border, rgba(23,23,23,0.08));
  }
  .hero p {
    margin: 0 0 12px;
    font-size: 13.5px;
    color: var(--muted-foreground, #666666);
  }
  .root-docs {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 12px;
  }
  .doc-chip {
    border: 1px solid var(--border, rgba(23,23,23,0.14));
    background: var(--secondary, #f5f5f4);
    color: var(--secondary-foreground, #171717);
    border-radius: 8px;
    padding: 5px 10px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    font-family: inherit;
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .doc-chip:hover {
    background: var(--accent, #eaeae8);
    color: var(--accent-foreground, #171717);
  }
  .formula {
    padding: 10px 12px;
    border-radius: var(--radius, 10px);
    background: var(--muted, #f6f6f5);
    font-size: 12.8px;
    color: var(--foreground, #171717);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .formula-left { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; flex: 1 1 280px; }
  .formula code {
    font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-size: 12px;
    padding: 2px 7px;
    border-radius: 6px;
    background: var(--card, #ffffff);
    border: 1px solid var(--border, rgba(23,23,23,0.1));
  }

  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;
  }
  .tabs { display: flex; flex-wrap: wrap; gap: 6px; }
  .tab {
    border: 1px solid var(--border, rgba(23,23,23,0.12));
    background: var(--card, #ffffff);
    color: var(--foreground, #171717);
    border-radius: 999px;
    padding: 6px 12px;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    font-family: inherit;
    transition: background-color 0.15s ease, color 0.15s ease;
  }
  .tab:hover { background: var(--accent, #f2f2f0); color: var(--accent-foreground, #171717); }
  .tab.active {
    background: var(--primary, #171717);
    color: var(--primary-foreground, #ffffff);
    border-color: var(--primary, #171717);
  }
  .search-box { flex: 1 1 220px; max-width: 310px; }
  .search-box input {
    width: 100%;
    padding: 7px 12px;
    border-radius: 999px;
    border: 1px solid var(--input, rgba(23,23,23,0.18));
    background: var(--card, #ffffff);
    color: var(--foreground, #171717);
    font-size: 12.5px;
    font-family: inherit;
    outline: none;
  }
  .search-box input:focus { border-color: var(--ring, #171717); }

  .sub-filters {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 12px;
  }
  .sub-pill {
    border: 1px solid var(--border, rgba(23,23,23,0.12));
    background: var(--muted, #f6f6f5);
    color: var(--muted-foreground, #555555);
    border-radius: 999px;
    padding: 4px 11px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    font-family: inherit;
  }
  .sub-pill:hover { background: var(--accent, #ececeb); color: var(--accent-foreground, #171717); }
  .sub-pill.active {
    background: var(--foreground, #171717);
    color: var(--background, #ffffff);
    border-color: var(--foreground, #171717);
  }

  .section-note {
    font-size: 12.5px;
    color: var(--muted-foreground, #666666);
    margin: 0 0 12px;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
    gap: 12px;
  }
  .grid-scenarios {
    grid-template-columns: repeat(auto-fill, minmax(460px, 1fr));
  }
  @media (max-width: 560px) {
    .grid, .grid-scenarios { grid-template-columns: 1fr; }
  }

  .card {
    background: var(--card, #ffffff);
    border: 1px solid var(--border, rgba(23,23,23,0.1));
    border-radius: var(--radius, 12px);
    padding: 15px 16px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .card-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
  }
  .slug {
    font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-size: 13px;
    font-weight: 700;
    color: var(--card-foreground, #171717);
    word-break: break-word;
  }
  .tag {
    font-size: 10.5px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 999px;
    white-space: nowrap;
    flex-shrink: 0;
    background: var(--secondary, #f3f3f2);
    color: var(--secondary-foreground, #333333);
  }
  .tag-hot { background: color-mix(in srgb, var(--chart-1, #2563eb) 14%, transparent); color: var(--chart-1, #2563eb); }
  .tag-review { background: color-mix(in srgb, var(--chart-2, #16a34a) 14%, transparent); color: var(--chart-2, #15803d); }
  .tag-clean { background: color-mix(in srgb, var(--chart-3, #d97706) 15%, transparent); color: var(--chart-3, #b45309); }
  .tag-think { background: color-mix(in srgb, var(--chart-4, #9333ea) 14%, transparent); color: var(--chart-4, #7e22ce); }
  .tag-ship { background: color-mix(in srgb, var(--chart-5, #dc2626) 13%, transparent); color: var(--chart-5, #b91c1c); }

  .card-zh { font-size: 14px; font-weight: 700; color: var(--card-foreground, #171717); margin: 0; }
  .card-desc { font-size: 12.5px; color: var(--muted-foreground, #5c5c5c); margin: 0; }

  .var-row {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
    gap: 6px;
  }
  .var-field { display: flex; flex-direction: column; gap: 2px; }
  .var-field label { font-size: 11px; font-weight: 600; color: var(--muted-foreground, #666666); }
  .var-field input {
    width: 100%;
    padding: 5px 8px;
    border-radius: 7px;
    border: 1px solid var(--input, rgba(23,23,23,0.16));
    background: var(--background, #ffffff);
    color: var(--foreground, #171717);
    font-size: 12px;
    font-family: inherit;
    outline: none;
  }
  .var-field input:focus { border-color: var(--ring, #171717); }

  .prompt-preview {
    padding: 9px 11px;
    border-radius: calc(var(--radius, 10px) - 2px);
    background: var(--muted, #f6f6f5);
    font-size: 12.2px;
    color: var(--foreground, #1f1f1f);
    line-height: 1.5;
    white-space: pre-wrap;
    word-break: break-word;
  }
  .doc-links {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }
  .mini-doc-btn {
    border: 1px solid var(--border, rgba(23,23,23,0.12));
    background: var(--background, #ffffff);
    color: var(--muted-foreground, #555555);
    border-radius: 6px;
    padding: 2px 7px;
    font-size: 11px;
    font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
    cursor: pointer;
  }
  .mini-doc-btn:hover { background: var(--accent, #ececeb); color: var(--accent-foreground, #171717); }

  .card-actions {
    margin-top: auto;
    padding-top: 4px;
    display: flex;
    flex-wrap: wrap;
    gap: 7px;
    align-items: center;
    justify-content: space-between;
  }
  .btn-primary {
    border: 1px solid var(--primary, #171717);
    background: var(--primary, #171717);
    color: var(--primary-foreground, #ffffff);
    border-radius: 8px;
    padding: 6px 12px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    font-family: inherit;
  }
  .btn-primary:hover { opacity: 0.88; }
  .btn-ghost {
    border: 1px solid var(--border, rgba(23,23,23,0.16));
    background: var(--card, #ffffff);
    color: var(--foreground, #171717);
    border-radius: 8px;
    padding: 6px 11px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    font-family: inherit;
  }
  .btn-ghost:hover { background: var(--accent, #ececeb); color: var(--accent-foreground, #171717); }

  .empty {
    padding: 28px;
    text-align: center;
    font-size: 13px;
    color: var(--muted-foreground, #666666);
    border: 1px dashed var(--border, rgba(23,23,23,0.18));
    border-radius: var(--radius, 12px);
  }

  .footer-bar {
    margin-top: 18px;
    padding: 12px 15px;
    border-radius: var(--radius, 12px);
    background: var(--muted, #f6f6f5);
    font-size: 12px;
    color: var(--muted-foreground, #5c5c5c);
    display: flex;
    flex-wrap: wrap;
    gap: 8px 18px;
    justify-content: space-between;
  }
  .footer-bar strong { color: var(--foreground, #171717); }

  /* Modal Markdown Reader */
  .modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 999;
    background: rgba(0, 0, 0, 0.52);
    display: none;
    align-items: center;
    justify-content: center;
    padding: 18px;
  }
  .modal-backdrop.open { display: flex; }
  .modal-panel {
    width: 100%;
    max-width: 880px;
    max-height: 86%;
    background: var(--popover, #ffffff);
    color: var(--popover-foreground, #171717);
    border: 1px solid var(--border, rgba(23,23,23,0.14));
    border-radius: calc(var(--radius, 12px) + 4px);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    box-shadow: 0 20px 60px rgba(0,0,0,0.28);
  }
  .modal-head {
    padding: 14px 18px;
    border-bottom: 1px solid var(--border, rgba(23,23,23,0.1));
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .modal-title {
    font-size: 14.5px;
    font-weight: 700;
    margin: 0;
  }
  .modal-path {
    font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-size: 11.5px;
    color: var(--muted-foreground, #666666);
    word-break: break-all;
    margin-top: 2px;
  }
  .modal-tools { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .modal-file-tabs {
    padding: 8px 18px;
    border-bottom: 1px solid var(--border, rgba(23,23,23,0.08));
    background: var(--muted, #f6f6f5);
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .modal-body {
    padding: 16px 20px 24px;
    overflow-y: auto;
    font-size: 13px;
    line-height: 1.65;
  }
  .raw-pre {
    margin: 0;
    padding: 14px;
    border-radius: 10px;
    background: var(--muted, #f6f6f5);
    color: var(--foreground, #171717);
    font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-size: 12px;
    line-height: 1.55;
    white-space: pre-wrap;
    word-break: break-word;
    overflow-x: auto;
  }
  .md-view h1 { font-size: 18px; margin: 12px 0 8px; border-bottom: 1px solid var(--border, rgba(23,23,23,0.1)); padding-bottom: 6px; }
  .md-view h2 { font-size: 15.5px; margin: 16px 0 6px; }
  .md-view h3 { font-size: 14px; margin: 12px 0 5px; }
  .md-view p { margin: 6px 0; }
  .md-view ul, .md-view ol { margin: 6px 0; padding-left: 20px; }
  .md-view li { margin: 3px 0; }
  .md-view code {
    font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-size: 12px;
    padding: 1px 5px;
    border-radius: 5px;
    background: var(--muted, #f4f4f3);
  }
  .md-view pre {
    padding: 12px 14px;
    border-radius: 9px;
    background: var(--muted, #f4f4f3);
    overflow-x: auto;
    margin: 8px 0;
  }
  .md-view pre code { padding: 0; background: transparent; }
  .md-view table {
    width: 100%;
    border-collapse: collapse;
    margin: 10px 0;
    font-size: 12px;
  }
  .md-view th, .md-view td {
    border: 1px solid var(--border, rgba(23,23,23,0.12));
    padding: 6px 8px;
    text-align: left;
    vertical-align: top;
  }
  .md-view th { background: var(--muted, #f6f6f5); font-weight: 700; }
  .md-fm {
    padding: 10px 12px;
    margin-bottom: 12px;
    border-radius: 9px;
    background: var(--muted, #f6f6f5);
    border-left: 3px solid var(--primary, #171717);
    font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
    font-size: 11.8px;
    white-space: pre-wrap;
  }
</style>
</head>
<body>
<div class="wrap">
  <div class="hero">
    <div class="hero-top">
      <h1>maoyu-pstack 场景复用提示词 &amp; SKILL.md 查阅台</h1>
      <div class="badge-row">
        <span class="pill">v0.15.51 全量同步</span>
        <span class="pill">16 套场景模板</span>
        <span class="pill">${Object.keys(DOCS).length} 篇完整原文内嵌</span>
      </div>
    </div>
    <p>按你的实际开发场景一键复制高标准提示词（可先填入空白栏自动拼好，也可直接复制带占位符的模板），每张卡片都支持直接查看对应的 <code>SKILL.md</code> / <code>RULE.md</code> / <code>playbook.md</code> 原文与本地路径。</p>

    <div class="root-docs">
      <button class="doc-chip" data-open-docs="root:SKILL.md">查看顶层 SKILL.md</button>
      <button class="doc-chip" data-open-docs="root:harness-gemini.md">查看 Gemini 适配表 (harness-gemini.md)</button>
      <button class="doc-chip" data-open-docs="skill:poteto-mode">查看总控 poteto-mode/RULE.md</button>
      <button class="doc-chip" data-open-docs="root:USAGE.md">查看中文指南 USAGE.md</button>
    </div>

    <div class="formula">
      <div class="formula-left">
        <strong>万能起手式：</strong>
        <code id="universalPrompt">用 maoyu-pstack 帮我做 [目标]，先给方案再动工，最后实机验证 [通过标准]</code>
      </div>
      <button class="btn-primary" id="copyUniversal">一键复制起手式</button>
    </div>
  </div>

  <div class="controls">
    <div class="tabs" id="tabs">
      <button class="tab active" data-tab="scenarios">按场景一键复用 (16)</button>
      <button class="tab" data-tab="top">高频王牌 (12)</button>
      <button class="tab" data-tab="playbooks">22 套剧本</button>
      <button class="tab" data-tab="skills">36 个直调技能</button>
      <button class="tab" data-tab="principles">24 条工程铁律</button>
    </div>
    <div class="search-box">
      <input id="q" type="search" placeholder="搜索场景 / 技能 / 原文关键词…">
    </div>
  </div>

  <div class="sub-filters" id="subFilters"></div>
  <p class="section-note" id="note"></p>
  <div class="grid grid-scenarios" id="grid"></div>

  <div class="footer-bar">
    <span><strong>入口路径：</strong>~/.agents/skills/maoyu-pstack/SKILL.md</span>
    <span><strong>模型配置：</strong>Large (XHigh) · ~/.gemini/pstack-models.md</span>
  </div>
</div>

<!-- Markdown Source Reader Modal -->
<div class="modal-backdrop" id="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
  <div class="modal-panel">
    <div class="modal-head">
      <div>
        <h2 class="modal-title" id="modalTitle">Skill 原文</h2>
        <div class="modal-path" id="modalPath"></div>
      </div>
      <div class="modal-tools">
        <button class="btn-ghost" id="toggleViewBtn">切换 Raw 源码</button>
        <button class="btn-ghost" id="copyPathBtn">复制路径</button>
        <button class="btn-primary" id="copyMdBtn">复制原文</button>
        <button class="btn-ghost" id="closeModalBtn">关闭</button>
      </div>
    </div>
    <div class="modal-file-tabs" id="modalFileTabs"></div>
    <div class="modal-body" id="modalBody"></div>
  </div>
</div>

<script>
const DOCS = ${safeJson(DOCS)};
const SCENARIOS = ${safeJson(SCENARIOS)};
const DATA = {
  top: ${safeJson(TOP)},
  playbooks: ${safeJson(PLAYBOOKS)},
  skills: ${safeJson(SKILLS)},
  principles: ${safeJson(PRINCIPLES)}
};

const SCENE_GROUPS = ['全部', '写功能与重构', '界面与原型', '修 Bug 与性能', '读懂老代码', '把关与验收', '沟通与沉淀'];

const NOTES = {
  scenarios: '选一个你当下正在做的场景，填或不填输入框都可直接点「一键复制提示词」复用；点下方文件标签或「查看对应 Skill 原文」可直接阅读完整 SKILL.md / RULE.md / playbook.md。',
  top: '日常 90% 的高频能力浓缩在这 12 张卡里。支持一键复制提示词与查看完整原文。',
  playbooks: '22 套标准工程剧本（位于 bundle/poteto-mode/playbooks/），点击「查看原文」即可阅读完整步骤。',
  skills: '全部 36 个直调技能（位于 bundle/<name>/RULE.md），可单独喊名字触发。',
  principles: '全部 24 条工程铁律（位于 bundle/principle-<name>/RULE.md），用来在关键决策时纠偏。'
};

let currentTab = 'scenarios';
let currentGroup = '全部';
const varState = {};

// Modal state
let modalKeys = [];
let modalActiveKey = '';
let modalRawMode = false;

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function copyText(text, btn, doneLabel) {
  const finish = () => {
    if (!btn) return;
    const old = btn.textContent;
    btn.textContent = doneLabel || '已复制';
    setTimeout(() => { btn.textContent = old; }, 1200);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(finish).catch(() => fallbackCopy(text, finish));
  } else {
    fallbackCopy(text, finish);
  }
}

function fallbackCopy(text, cb) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (_) {}
  document.body.removeChild(ta);
  cb();
}

function buildScenarioPrompt(sc) {
  const vals = varState[sc.id] || {};
  return sc.template.replace(/\\{\\{(\\w+)\\}\\}/g, (_, k) => {
    const v = (vals[k] || '').trim();
    if (v) return v;
    const def = sc.vars.find(x => x.key === k);
    return '[' + (def ? def.label : k) + ']';
  });
}

function renderSubFilters() {
  const box = document.getElementById('subFilters');
  const query = document.getElementById('q').value.trim();
  if (currentTab !== 'scenarios' || query) {
    box.style.display = 'none';
    box.innerHTML = '';
    return;
  }
  box.style.display = 'flex';
  box.innerHTML = SCENE_GROUPS.map(g =>
    '<button class="sub-pill' + (g === currentGroup ? ' active' : '') + '" data-group="' + esc(g) + '">' + esc(g) + '</button>'
  ).join('');
}

function renderDocButtons(docKeys) {
  return docKeys.map(k => {
    const d = DOCS[k];
    const label = d ? d.rel.replace(/^bundle\\/poteto-mode\\/playbooks\\//, 'playbook/').replace(/^bundle\\//, '').replace(/\\/RULE\\.md$/, '') : k;
    return '<button class="mini-doc-btn" data-open-docs="' + esc(docKeys.join(',')) + '" data-focus-doc="' + esc(k) + '">' + esc(label) + '</button>';
  }).join('');
}

function render() {
  renderSubFilters();
  const query = document.getElementById('q').value.trim().toLowerCase();
  const grid = document.getElementById('grid');
  const note = document.getElementById('note');

  if (!query && currentTab === 'scenarios') {
    grid.className = 'grid grid-scenarios';
    const items = currentGroup === '全部' ? SCENARIOS : SCENARIOS.filter(s => s.group === currentGroup);
    note.textContent = NOTES.scenarios;
    grid.innerHTML = items.map(sc => {
      const prompt = buildScenarioPrompt(sc);
      const vals = varState[sc.id] || {};
      const inputsHtml = sc.vars.map(v =>
        '<div class="var-field">' +
          '<label>' + esc(v.label) + '（选填，不填保留占位符）</label>' +
          '<input type="text" data-sc="' + esc(sc.id) + '" data-var="' + esc(v.key) + '" value="' + esc(vals[v.key] || '') + '" placeholder="' + esc(v.placeholder) + '">' +
        '</div>'
      ).join('');
      return (
        '<div class="card" data-sc-card="' + esc(sc.id) + '">' +
          '<div class="card-head">' +
            '<p class="card-zh">' + esc(sc.title) + '</p>' +
            '<span class="tag ' + sc.cls + '">' + esc(sc.group) + '</span>' +
          '</div>' +
          '<p class="card-desc">' + esc(sc.when) + '</p>' +
          '<div class="var-row">' + inputsHtml + '</div>' +
          '<div class="prompt-preview" data-preview="' + esc(sc.id) + '">' + esc(prompt) + '</div>' +
          '<div class="doc-links">' + renderDocButtons(sc.docs) + '</div>' +
          '<div class="card-actions">' +
            '<button class="btn-primary" data-copy-sc="' + esc(sc.id) + '">一键复制提示词</button>' +
            '<button class="btn-ghost" data-open-docs="' + esc(sc.docs.join(',')) + '">查看对应 Skill 原文 (' + sc.docs.length + ')</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');
    return;
  }

  grid.className = 'grid';
  let items = [];
  if (query) {
    const scMatches = SCENARIOS.filter(sc => {
      const docText = sc.docs.map(k => (DOCS[k]?.rel || '') + ' ' + (DOCS[k]?.md || '').slice(0, 400)).join(' ');
      return (sc.title + ' ' + sc.group + ' ' + sc.when + ' ' + sc.template + ' ' + docText).toLowerCase().includes(query);
    }).map(sc => ({
      slug: sc.group,
      zh: sc.title,
      cat: '场景模板',
      cls: sc.cls,
      desc: sc.when,
      prompt: buildScenarioPrompt(sc),
      docs: sc.docs
    }));
    const otherAll = [
      ...DATA.top.map(x => ({ ...x, _src: '高频王牌' })),
      ...DATA.playbooks.map(x => ({ ...x, _src: '剧本' })),
      ...DATA.skills.map(x => ({ ...x, _src: '技能' })),
      ...DATA.principles.map(x => ({ ...x, _src: '原则' }))
    ];
    const seen = new Set();
    const otherMatches = otherAll.filter(item => {
      const hay = (item.slug + ' ' + item.zh + ' ' + item.cat + ' ' + item.desc + ' ' + item.prompt).toLowerCase();
      if (!hay.includes(query)) return false;
      const key = item.slug + '|' + item.zh;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    items = [...scMatches, ...otherMatches];
    note.textContent = '跨场景、剧本、技能与原则搜索「' + query + '」，找到 ' + items.length + ' 项：';
  } else {
    items = DATA[currentTab];
    note.textContent = NOTES[currentTab];
  }

  if (!items.length) {
    grid.innerHTML = '<div class="empty">没有匹配项，换个关键词试试（比如：原型、验收、bug、重构、去AI味、SKILL）。</div>';
    return;
  }

  grid.innerHTML = items.map((item, idx) => (
    '<div class="card">' +
      '<div class="card-head">' +
        '<span class="slug">' + esc(item.slug) + '</span>' +
        '<span class="tag ' + item.cls + '">' + esc(item._src ? item._src + ' · ' + item.cat : item.cat) + '</span>' +
      '</div>' +
      '<p class="card-zh">' + esc(item.zh) + '</p>' +
      '<p class="card-desc">' + esc(item.desc) + '</p>' +
      '<div class="prompt-preview">' + esc(item.prompt) + '</div>' +
      '<div class="card-actions">' +
        '<button class="btn-primary" data-copy-idx="' + idx + '">复制提示词</button>' +
        '<button class="btn-ghost" data-open-docs="' + esc(item.docs.join(',')) + '">查看 Skill 原文</button>' +
      '</div>' +
    '</div>'
  )).join('');

  grid._items = items;
}

// Lightweight safe offline Markdown renderer
function renderMarkdown(md) {
  let body = md;
  let fmHtml = '';
  const fmMatch = body.match(/^---\\n([\\s\\S]*?)\\n---\\n?/);
  if (fmMatch) {
    fmHtml = '<div class="md-fm">' + esc(fmMatch[1].trim()) + '</div>';
    body = body.slice(fmMatch[0].length);
  }
  const lines = body.split('\\n');
  let out = fmHtml + '<div class="md-view">';
  let inCode = false;
  let codeBuf = [];
  let inUl = false;
  let inOl = false;
  let tableRows = [];

  const flushLists = () => {
    if (inUl) { out += '</ul>'; inUl = false; }
    if (inOl) { out += '</ol>'; inOl = false; }
  };
  const flushTable = () => {
    if (!tableRows.length) return;
    const rows = tableRows.filter(r => !/^\\|?[\\s:-]+\\|?$/.test(r.replace(/\\|/g, '')));
    if (rows.length) {
      out += '<table><thead><tr>';
      const heads = rows[0].replace(/^\\||\\|$/g, '').split('|').map(c => c.trim());
      out += heads.map(h => '<th>' + inlineMd(h) + '</th>').join('') + '</tr></thead><tbody>';
      for (let i = 1; i < rows.length; i++) {
        const cols = rows[i].replace(/^\\||\\|$/g, '').split('|').map(c => c.trim());
        out += '<tr>' + cols.map(c => '<td>' + inlineMd(c) + '</td>').join('') + '</tr>';
      }
      out += '</tbody></table>';
    }
    tableRows = [];
  };
  const inlineMd = (s) => {
    let r = esc(s);
    r = r.replace(/\`([^\`]+)\`/g, '<code>$1</code>');
    r = r.replace(/\\*\\*([^*]+)\\*\\*/g, '<strong>$1</strong>');
    r = r.replace(/\\[([^\\]]+)\\]\\(([^)]+)\\)/g, '<code>$1</code>');
    return r;
  };

  for (const line of lines) {
    if (line.startsWith('\`\`\`')) {
      flushLists(); flushTable();
      if (inCode) {
        out += '<pre><code>' + esc(codeBuf.join('\\n')) + '</code></pre>';
        codeBuf = []; inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }
    if (inCode) { codeBuf.push(line); continue; }
    if (/^\\|.*\\|$/.test(line.trim())) {
      flushLists();
      tableRows.push(line.trim());
      continue;
    } else if (tableRows.length) {
      flushTable();
    }
    if (!line.trim()) { flushLists(); continue; }
    const h = line.match(/^(#{1,3})\\s+(.*)$/);
    if (h) {
      flushLists();
      const lvl = h[1].length;
      out += '<h' + lvl + '>' + inlineMd(h[2]) + '</h' + lvl + '>';
      continue;
    }
    const ul = line.match(/^[-*]\\s+(.*)$/);
    if (ul) {
      if (inOl) { out += '</ol>'; inOl = false; }
      if (!inUl) { out += '<ul>'; inUl = true; }
      out += '<li>' + inlineMd(ul[1]) + '</li>';
      continue;
    }
    const ol = line.match(/^\\d+\\.\\s+(.*)$/);
    if (ol) {
      if (inUl) { out += '</ul>'; inUl = false; }
      if (!inOl) { out += '<ol>'; inOl = true; }
      out += '<li>' + inlineMd(ol[1]) + '</li>';
      continue;
    }
    flushLists();
    out += '<p>' + inlineMd(line) + '</p>';
  }
  if (inCode) out += '<pre><code>' + esc(codeBuf.join('\\n')) + '</code></pre>';
  flushLists(); flushTable();
  out += '</div>';
  return out;
}

function openModal(keys, focusKey) {
  modalKeys = keys.filter(k => DOCS[k]);
  if (!modalKeys.length) return;
  modalActiveKey = (focusKey && DOCS[focusKey]) ? focusKey : modalKeys[0];
  modalRawMode = false;
  renderModal();
  document.getElementById('modal').classList.add('open');
}

function closeModal() {
  document.getElementById('modal').classList.remove('open');
}

function renderModal() {
  const doc = DOCS[modalActiveKey];
  if (!doc) return;
  document.getElementById('modalTitle').textContent = doc.title;
  document.getElementById('modalPath').textContent = doc.abs;
  document.getElementById('toggleViewBtn').textContent = modalRawMode ? '切换排版预览' : '切换 Raw 源码';

  const tabsEl = document.getElementById('modalFileTabs');
  if (modalKeys.length > 1) {
    tabsEl.style.display = 'flex';
    tabsEl.innerHTML = modalKeys.map(k => {
      const d = DOCS[k];
      return '<button class="sub-pill' + (k === modalActiveKey ? ' active' : '') + '" data-modal-key="' + esc(k) + '">' + esc(d.title) + '</button>';
    }).join('');
  } else {
    tabsEl.style.display = 'none';
    tabsEl.innerHTML = '';
  }

  const bodyEl = document.getElementById('modalBody');
  bodyEl.scrollTop = 0;
  if (modalRawMode) {
    bodyEl.innerHTML = '<pre class="raw-pre">' + esc(doc.md) + '</pre>';
  } else {
    bodyEl.innerHTML = renderMarkdown(doc.md);
  }
}

// Event delegation
document.getElementById('tabs').addEventListener('click', e => {
  const btn = e.target.closest('.tab');
  if (!btn) return;
  currentTab = btn.dataset.tab;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t === btn));
  document.getElementById('q').value = '';
  render();
});

document.getElementById('subFilters').addEventListener('click', e => {
  const btn = e.target.closest('.sub-pill');
  if (!btn) return;
  currentGroup = btn.dataset.group;
  render();
});

document.getElementById('q').addEventListener('input', render);

document.getElementById('copyUniversal').addEventListener('click', e => {
  copyText(document.getElementById('universalPrompt').textContent, e.currentTarget, '已复制');
});

document.addEventListener('input', e => {
  const inp = e.target.closest('input[data-sc]');
  if (!inp) return;
  const scId = inp.dataset.sc;
  const key = inp.dataset.var;
  if (!varState[scId]) varState[scId] = {};
  varState[scId][key] = inp.value;
  const sc = SCENARIOS.find(x => x.id === scId);
  const pre = document.querySelector('[data-preview="' + scId + '"]');
  if (sc && pre) pre.textContent = buildScenarioPrompt(sc);
});

document.addEventListener('click', e => {
  const openBtn = e.target.closest('[data-open-docs]');
  if (openBtn) {
    const keys = openBtn.dataset.openDocs.split(',').filter(Boolean);
    openModal(keys, openBtn.dataset.focusDoc);
    return;
  }
  const copyScBtn = e.target.closest('[data-copy-sc]');
  if (copyScBtn) {
    const sc = SCENARIOS.find(x => x.id === copyScBtn.dataset.copySc);
    if (sc) copyText(buildScenarioPrompt(sc), copyScBtn, '已复制提示词');
    return;
  }
  const copyIdxBtn = e.target.closest('[data-copy-idx]');
  if (copyIdxBtn) {
    const grid = document.getElementById('grid');
    const item = grid._items && grid._items[Number(copyIdxBtn.dataset.copyIdx)];
    if (item) copyText(item.prompt, copyIdxBtn, '已复制');
    return;
  }
  const modalTab = e.target.closest('[data-modal-key]');
  if (modalTab) {
    modalActiveKey = modalTab.dataset.modalKey;
    renderModal();
  }
});

document.getElementById('toggleViewBtn').addEventListener('click', () => {
  modalRawMode = !modalRawMode;
  renderModal();
});
document.getElementById('copyPathBtn').addEventListener('click', e => {
  const doc = DOCS[modalActiveKey];
  if (doc) copyText(doc.abs, e.currentTarget, '路径已复制');
});
document.getElementById('copyMdBtn').addEventListener('click', e => {
  const doc = DOCS[modalActiveKey];
  if (doc) copyText(doc.md, e.currentTarget, '原文已复制');
});
document.getElementById('closeModalBtn').addEventListener('click', closeModal);
document.getElementById('modal').addEventListener('click', e => {
  if (e.target.id === 'modal') closeModal();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
});

render();
</script>
</body>
</html>
`;

writeFileSync(OUT_PATH, html, "utf8");
const bytes = Buffer.byteLength(html, "utf8");
console.log(`BUILT: ${OUT_PATH}`);
console.log(`  Size: ${bytes} bytes (${(bytes / 1024).toFixed(1)} KB, limit 512 KB)`);
console.log(`  Embedded docs: ${Object.keys(DOCS).length}`);
console.log(`  Scenarios: ${SCENARIOS.length}, Top: ${TOP.length}, Playbooks: ${PLAYBOOKS.length}, Skills: ${SKILLS.length}, Principles: ${PRINCIPLES.length}`);
if (bytes >= 512 * 1024) {
  console.error("FAIL: exceeds 512 KB Orca visual limit!");
  process.exit(1);
}
