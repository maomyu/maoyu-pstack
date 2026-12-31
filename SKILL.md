---
name: maoyu-pstack
description: Complete self-contained Gemini/Antigravity/Orca port of cursor/plugins/pstack (v0.15.51, MIT, Lauren Tan): poteto-mode router, all 22 engineering playbooks, all 60 workflow & principle rules, and 2 reviewer/delegate agent specs bundled under one zero-bloat entry. Use when the user asks for pstack, poteto-mode, /pstack, rigorous engineering workflows (feature, bug fix, perf, prototype, refactoring, interrogate, arena, swarm, tdd, create-verification-skill, unslop, no-prose, automate-me), or high-bar verified coding across any project.
---

# maoyu-pstack (Gemini / Antigravity Edition)

Full offline, cross-project port of `cursor/plugins/pstack` packaged under a single top-level skill so it works in **any** project without bloating the global skill list.

Root directory: `~/.agents/skills/maoyu-pstack` (`<pstack>`).

## Quick Execution Protocol

1. **Read the Gemini adapter once per session**: `<pstack>/docs/harness-gemini.md`. It maps every Cursor tool, subagent field, model slug, and path to Gemini / Antigravity / Orca.
2. **Route by request**:
   - **Default rigorous workflow** ("use pstack", "poteto-mode", feature/bug/refactor/perf/prototype/ship/audit): read `<pstack>/bundle/poteto-mode/RULE.md`, match one of the 22 playbooks under `<pstack>/bundle/poteto-mode/playbooks/<playbook>.md`, copy its steps into `update_steps`, and follow them.
   - **Direct sub-skill invocation** (user names a skill like `architect`, `arena`, `interrogate`, `blast-radius`, `how`, `why`, `tdd`, `create-verification-skill`, `unslop`, `no-comments`, `no-prose`, `automate-me`, `setup-pstack`, `reflect`, `correct`, `sharpen`, `reframe`, `recall`, `teach`, `benchmark-checklist`, `show-me-your-work`, `poteto-help`): read `<pstack>/bundle/<skill-name>/RULE.md` directly and follow it.
   - **Principles**: read `<pstack>/bundle/principle-<kebab-name>/RULE.md` in full whenever applying a principle.
   - **Subagent delegation**: first line of any delegated subagent prompt is `Read ~/.agents/skills/maoyu-pstack/bundle/poteto-mode/worker.md and ~/.agents/skills/maoyu-pstack/docs/harness-gemini.md before anything else.`
   - **Model configuration**: read `~/.gemini/pstack-models.md` before spawning subagents (run `<pstack>/bundle/setup-pstack/RULE.md` to customize).

## All 22 Playbooks (`<pstack>/bundle/poteto-mode/playbooks/`)

| Playbook | File | Use when |
| --- | --- | --- |
| Investigation | `investigation.md` | Read-only question: how X works, why Y was built this way |
| Bug fix | `bug-fix.md` | Reproduce first, find root cause, fix with runtime evidence |
| Perf issue | `perf-issue.md` | Trace measured slowness and improve against baseline |
| Hillclimb | `hillclimb.md` | Iterative hypothesis-driven metric optimization |
| Runtime forensics | `runtime-forensics.md` | Live leak, idle-CPU spin, or glitch from instrumentation |
| Trace forensics | `trace-forensics.md` | Captured cpuprofile, trace, spindump, or heap snapshot |
| Feature | `feature.md` | New or changed behavior built from a named data shape |
| Refactoring | `refactoring.md` | Behavior-preserving structure change |
| Prototype | `prototype.md` | 2–3 throwaway competing prototypes to settle a design fork |
| Visual parity | `visual-parity.md` | Pixel-exact UI equivalence between two implementations |
| Authoring a skill | `authoring-a-skill.md` | Writing or editing a `SKILL.md` |
| Eval | `eval.md` | Blinded behavioral evaluation of a skill or prompt change |
| Babysit | `babysit.md` | Drive a PR or stack to merge-ready (conflicts, review, CI) |
| Shipping | `shipping.md` | Verify and land a green PR stack bottom-up |
| Autonomous run | `autonomous-run.md` | Drive a long task to completion without stopping |
| Autopilot-full | `autopilot-full.md` | Multi-PR independent execution + verification to merge |
| Autopilot-stack | `autopilot-stack.md` | Same as above, stopping ready for human review/merge |
| Session pickup | `session-pickup.md` | Resume or take over prior in-flight work |
| Pause safely | `pause-safely.md` | Suspend in-flight work cleanly for later resume |
| Multi-phase plan | `multi-phase-plan.md` | Multi-phase or stacked-PR delivery |
| Worktree cleanup | `worktree-cleanup.md` | Safety-gated cleanup of merged/abandoned worktrees |
| Opening a PR | `opening-a-pr.md` | Clean ordered commits + briefing-style PR body |

## Most-Used Direct Skills (`<pstack>/bundle/<name>/RULE.md`)

- **Understand first**: `how`, `why`, `teach`, `recall`, `blast-radius`
- **Design & challenge**: `architect`, `arena`, `swarm`, `interrogate`, `sharpen`, `reframe`
- **Build & verify**: `tdd`, `create-verification-skill`, `maintain-verification-skill`, `create-formal-verification-skill`, `benchmark-checklist`, `statechart`
- **Clean & evolve**: `unslop`, `no-comments`, `no-prose`, `technical-writing`, `reflect`, `correct`, `automate-me`, `setup-pstack`, `poteto-help`, `bro`

## Maintenance

- Human Chinese quick-start guide: `<pstack>/USAGE.md`
- Interactive offline prompt & SKILL.md handbook: `<pstack>/handbook.html` (rebuild via `node ~/.agents/skills/maoyu-pstack/scripts/build-handbook.mjs`)
- Sync from upstream `cursor/plugins`: `node ~/.agents/skills/maoyu-pstack/scripts/sync-from-upstream.mjs`
- Upstream license: MIT (`<pstack>/LICENSE`, Copyright (c) 2026 Lauren Tan)
