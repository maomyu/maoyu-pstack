# pstack in Gemini / Antigravity / Orca

`maoyu-pstack` bundles upstream `cursor/plugins/pstack` (MIT, Lauren Tan) for Gemini, Antigravity, Orca, and standard `.agents/skills/` hosts. Upstream skills use Cursor names. Read this adapter once per session, then map every Cursor name using the tables below.

`<pstack>` means `~/.agents/skills/maoyu-pstack`. If a Cursor field has no row, drop it and say so. Never pass a field or value a tool schema rejects.

## Tools

| Cursor | Gemini / Antigravity / Orca |
| --- | --- |
| `Task` | `invoke_subagent` (or `orca orchestration worker-start` when delegating repo work from an Orca coordinator bot). |
| `AskQuestion` | `ask_question` in standard chat; in an Orca bot chat use `orca bot item set <n> --status needs-you --comment '...' --ask '<question?>' --option '...'`. In non-interactive mode, ask in plain text. |
| Open a todolist, or copy steps into the todolist tool | `update_steps` (3–12 ordered steps). If unavailable in plain Gemini CLI, keep a concise checklist in your reply and update it at each phase. |
| Run another pstack skill (`/name` or "the **name** skill") | `read_file` on `<pstack>/bundle/<name>/RULE.md` and follow it. Never duplicate bundled skills into top-level `~/.agents/skills/`. |
| `Read`, `Edit`, `Write`, `Bash` | `read_file`, `edit_file`, `write_file`, `run_command`. |
| `Grep`, `Glob` | `run_command` with `rg` / `fd` / `find`. |
| `swarm` / large parallel fan-out | `run_workflow` (Python orchestration over many slices) or parallel `invoke_subagent` calls. |

## Subagent fields

| Cursor | Gemini / Antigravity / Orca |
| --- | --- |
| `subagent_type: generalPurpose` | `TypeName: "self"` in `invoke_subagent`. |
| `poteto-agent`, `comment-sicko` | Pass `TypeName: "self"` (or define via `define_subagent`) and instruct the subagent in the first lines of `Prompt` to read `<pstack>/docs/harness-gemini.md`, `<pstack>/bundle/poteto-mode/worker.md`, and `<pstack>/agents/poteto-agent.md` (or `<pstack>/agents/comment-sicko.md`). |
| The `model:` line in `poteto-agent`'s file | It holds a Cursor slug. Map it with the Models table below before passing `Model` to `invoke_subagent`, so Cursor slugs never reach the API. |
| `readonly: true` | `TypeName: "research"` in `invoke_subagent` (read-only sandbox), or state "do not edit files" in `Prompt` and verify `git status` afterward. |
| `readonly: false` | `TypeName: "self"`. |
| `environment: "cloud"` | `Workspace: "branch"` (or `"share"`) in `invoke_subagent`, or `orca orchestration worker-start --worktree new-child`. Name the branch or commit in `Prompt`. |
| `environment: "local"` | `Workspace: "inherit"` (default). |
| `cloud_base_branch: <b>` | Instruct the subagent to check out `<b>` first inside its branched workspace. |
| `run_in_background: true` | Omit. `invoke_subagent` always runs in the background and notifies you automatically; never poll in a loop. |
| `resume` | Message the existing subagent with `send_message(Recipient=<conversationId>, Message=...)`, or spawn a fresh subagent with the prior result in its `Prompt`. |
| `file_attachments` | List absolute file paths in `Prompt`. |

## Models

| Cursor | Gemini / Antigravity / Orca |
| --- | --- |
| `claude-opus-5-5-xhigh-fast` (or any `claude-*` / `gpt-*` / `grok-*` xhigh role) | `Model: "Gemini Neon (XHigh)"` (or `"pro"` / `"inherit"` if the current host only exposes generic tiers). Never pass `claude-*`, `gpt-*`, or `grok-*` slugs to Gemini `invoke_subagent`. |
| `claude-opus-5-5-high-fast` / `claude-fable-5-2-high` / high swarm/verify roles | `Model: "Gemini Neon (High)"` (or `"Gemini Helium (High)"` for a diverse second-opinion panel seat, `"Gemini Carbon (High)"` for a third seat; fallback `"inherit"`). |
| `gemini-4-neon-xhigh` / `gemini-4-neon-high` / `gemini-4-neon-medium` | `Model: "Gemini Neon (XHigh)"` / `"Gemini Neon (High)"` / `"Gemini Neon (Medium)"`. |
| `auto` or `inherit-parent` | `Model: "inherit"` (omit or pass `"inherit"`). |
| The `pstack-models.mdc` rule, `~/.cursor/rules/pstack-models.mdc` | `~/.gemini/pstack-models.md`. Read this file at task start when spawning subagents; if missing or a role is absent, use the defaults above. |

## setup-pstack

Follow `<pstack>/bundle/setup-pstack/RULE.md` with these Gemini changes:

- Detect available models from the `invoke_subagent` `Model` enum (`inherit`, `pro`, `flash`, `flash_lite`, `Gemini Neon (XHigh/High/Medium/Low)`, `Gemini Helium (...)`, `Gemini Hydrogen (...)`, `Gemini Carbon (...)`).
- Write `~/.gemini/pstack-models.md` with no YAML frontmatter, `# defaults: 3`, `# budget: ...`, and one `role: model` line per role. Never put role lines inside `GEMINI.md` or `AGENTS.md`.
- Budget mapping:
  - `large` → code/judgment `Gemini Neon (XHigh)`, swarm/verify `Gemini Neon (High)`, panel `Gemini Neon (XHigh), Gemini Helium (High), Gemini Carbon (High)`
  - `medium` → code/judgment `Gemini Neon (High)`, swarm/verify `Gemini Neon (Medium)`, panel `Gemini Neon (High), Gemini Helium (Medium), Gemini Carbon (Medium)`
  - `small` → code/judgment `Gemini Neon (Medium)`, swarm/verify `flash`, panel `Gemini Neon (Medium), Gemini Helium (Low), flash`

## Paths

| Cursor | Gemini / Antigravity / Orca |
| --- | --- |
| `.cursor/skills/`, `~/.cursor/skills/` | `.agents/skills/` (project-local), `~/.agents/skills/` and `~/.gemini/skills/` (user-global). |
| `~/.cursor/plugins/`, `.cursor-plugin/plugin.json` | `<pstack>` (`~/.agents/skills/maoyu-pstack`), `<pstack>/plugin.json`. |
| `.cursor/rules/*.mdc`, always-applied rules | Project `AGENTS.md` / `GEMINI.md`, or user `~/.gemini/GEMINI.md`. Gemini does not read `.mdc` files. |
| `https://github.com/cursor/plugins/blob/main/pstack/<path>` | `<pstack>/<path>` (with `skills/<name>/SKILL.md` mapped to `bundle/<name>/RULE.md`). Read the local copy and never fetch it unless syncing upstream. |
| Transcripts in `~/.cursor/projects/<slug>/agent-transcripts/` | Antigravity/Orca session logs at `<appDataDir>/brain/<conversation-id>/.system_generated/logs/transcript.jsonl` (never glob unrelated projects). |

## Cursor-only features

Gemini / Antigravity has no Cursor Automations, Bugbot, Cursor cloud dashboard, or `cursor-team-kit` built-ins. When a step requires one, write one line in your reply: `Skipped in Gemini: <step>. <reason>.` and continue.

| Cursor | Gemini / Antigravity / Orca |
| --- | --- |
| Cursor Automations (`api2.cursor.sh/automations`, routines, `SendToUser`) | Use Orca automations (`orca automations`) if inside Orca; otherwise skip with the one-line note. |
| Bugbot | Triage existing GitHub PR comments with `gh`; skip starting or waiting on Bugbot when absent. |
| Cursor cloud agents | Map `environment: "cloud"` to `Workspace: "branch"` or an Orca child worktree; skip Cursor cloud dashboard actions. |
| `control-ui` / `control-cli` (`cursor-team-kit`) | Drive real web/Electron apps with local `opencli` (respecting `/tmp/opencli-browser.lock`), `orca browser`, or Playwright; drive CLIs with `run_command`. |
| `/deslop` (`cursor-team-kit`) | Run `<pstack>/bundle/unslop/RULE.md` + `<pstack>/bundle/no-comments/RULE.md` + targeted diff review. |
| Built-in PR tool | Use `gh pr create` / `gh pr view` / `gh pr checks`. That is not a skip. |
