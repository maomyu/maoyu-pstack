#!/usr/bin/env node
/**
 * Sync and adapt upstream cursor/plugins/pstack into ~/.agents/skills/maoyu-pstack
 * for Gemini / Antigravity / Orca hosts.
 *
 * Guarantees:
 * 1. Exact single top-level SKILL.md (bundled skills use RULE.md to prevent recursive 60-skill prompt bloat).
 * 2. 100% coverage of all 23 Cursor harness terms in docs/harness-gemini.md.
 * 3. Every bundled skill using Cursor terms gets the Gemini adapter line under its H1.
 * 4. All internal links rewritten and verified (0 dangling links).
 * 5. Preserves executable bits on upstream scripts.
 */

import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..");
const UPSTREAM_ROOT = process.env.PSTACK_UPSTREAM || join(process.env.HOME, ".claude/plugins/marketplaces/cursor-plugins");
const PSTACK = join(UPSTREAM_ROOT, "pstack");
const SKILLS = join(PSTACK, "skills");
const GUIDE = "docs/guide";
const ADAPTER_REL = "docs/harness-gemini.md";
const GITHUB = "https://github.com/cursor/plugins";
const LINK = /\]\(([^)\s]+)\)/g;

const TERMS = [
  { key: "`Task`", re: /`Task`|\bTask (tool|subagent|call)/ },
  { key: "`AskQuestion`", re: /AskQuestion/ },
  { key: "todolist", re: /\btodo ?list\b/i },
  { key: "generalPurpose", re: /generalPurpose/ },
  { key: "poteto-agent", re: /poteto-agent/ },
  { key: "comment-sicko", re: /comment-sicko/ },
  { key: "`readonly: true`", re: /readonly: (true|false)|readonly\/Ask/ },
  { key: '`environment: "cloud"`', re: /environment: "(cloud|local)"/ },
  { key: "cloud_base_branch", re: /cloud_base_branch/ },
  { key: "`run_in_background: true`", re: /run_in_background/ },
  { key: "`resume`", re: /`resume`/ },
  { key: "`file_attachments`", re: /file_attachments/ },
  { key: "claude-", re: /\bclaude-[a-z]+-\d/ },
  { key: "grok-", re: /\bgrok-\d/ },
  { key: "gpt-", re: /\bgpt-\d/ },
  { key: "inherit-parent", re: /inherit-parent/ },
  { key: "pstack-models.mdc", re: /pstack-models\.mdc/ },
  { key: ".cursor/skills/", re: /\.cursor\/skills/ },
  { key: "~/.cursor/plugins/", re: /\.cursor\/plugins|\.cursor-plugin/ },
  { key: ".cursor/rules/", re: /\.cursor\/rules|always-applied rule/ },
  { key: "agent-transcripts", re: /agent-transcripts|\.cursor\/projects/ },
  { key: "Cursor-only features", re: /Bugbot|Cursor [Aa]utomation|cursor\.(sh|com)\/automations|[Cc]loud [Aa]gent|built-in PR tool/ },
];
const ROUTE_KEY = "Run another pstack skill";

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    if (name === ".DS_Store" || name === "node_modules") return [];
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

function readEntry(p) {
  return { bytes: readFileSync(p), executable: (statSync(p).mode & 0o111) !== 0 };
}

if (!existsSync(SKILLS)) {
  console.error(`Upstream pstack not found at: ${SKILLS}`);
  process.exit(1);
}

const adapterText = readFileSync(join(OUT, ADAPTER_REL), "utf8");
const skillNames = readdirSync(SKILLS).filter((n) => existsSync(join(SKILLS, n, "SKILL.md")));

// 1. Classify all skills and verify 100% adapter coverage
const users = new Map();
const classes = new Map();
for (const skill of skillNames) {
  const dir = join(SKILLS, skill);
  const others = skillNames.filter((n) => n !== skill).join("|");
  const route = new RegExp(`the \\*\\*(?<bold>${others})\\*\\* skill|\`/(?<command>${others})\``, "g");
  const linksToSkill = (line, name) => line.includes(`(../${name}/`);
  const namesBareSkill = (line) =>
    [...line.matchAll(route)].some(({ groups }) => !linksToSkill(line, groups.bold ?? groups.command));
  const used = new Set();
  for (const p of walk(dir).filter((f) => f.endsWith(".md"))) {
    const text = readFileSync(p, "utf8");
    for (const term of TERMS) if (term.re.test(text)) used.add(term.key);
    if (text.split("\n").some(namesBareSkill)) used.add(ROUTE_KEY);
  }
  const text = readFileSync(join(dir, "SKILL.md"), "utf8");
  const wrap = used.size > 0 && /^# /m.test(text);
  classes.set(skill, { used, wrap });
  for (const key of used) users.set(key, [...(users.get(key) ?? []), skill]);
}

const missingTerms = [];
for (const [key, using] of users) {
  if (!adapterText.includes(key)) missingTerms.push(`docs/harness-gemini.md missing row for ${key} (used by ${using.join(", ")})`);
}
if (missingTerms.length > 0) {
  for (const m of missingTerms) console.error("FAIL", m);
  process.exit(1);
}

// 2. Map upstream paths -> output relative paths inside maoyu-pstack/
//    skills/<name>/SKILL.md -> bundle/<name>/RULE.md (prevents recursive 60-skill discovery bloat)
//    skills/<name>/<rest>   -> bundle/<name>/<rest>
function mapOutPath(upstreamRel) {
  if (upstreamRel.startsWith("skills/")) {
    const parts = upstreamRel.split("/");
    if (parts.length === 3 && parts[2] === "SKILL.md") {
      return `bundle/${parts[1]}/RULE.md`;
    }
    return "bundle/" + upstreamRel.slice("skills/".length);
  }
  return upstreamRel;
}

const upstreamFiles = [
  ...walk(SKILLS),
  ...walk(join(PSTACK, "agents")),
  ...walk(join(PSTACK, GUIDE)),
  join(PSTACK, "README.md"),
  join(PSTACK, "LICENSE"),
  join(PSTACK, "plugin.json"),
];

const files = new Map();
for (const absPath of upstreamFiles) {
  const upRel = relative(PSTACK, absPath);
  const outRel = mapOutPath(upRel);
  files.set(outRel, { ...readEntry(absPath), upRel });
}
// Register local hand-crafted files for link validation
for (const keep of ["SKILL.md", "USAGE.md", ADAPTER_REL, "handbook.html", "install.sh"]) {
  if (existsSync(join(OUT, keep))) {
    files.set(keep, { ...readEntry(join(OUT, keep)), upRel: null, localOnly: true });
  }
}

// 3. Inject Gemini adapter banner into every bundled RULE.md that uses Cursor names
const adapterBanner =
  `In Gemini / Antigravity / Orca, read [the Gemini adapter](../../${ADAPTER_REL}) once per session before you follow this rule. ` +
  "It maps Cursor names in pstack to Gemini / Antigravity tools.";

let wrappedCount = 0;
for (const [skill, { wrap }] of classes) {
  if (!wrap) continue;
  const outRel = `bundle/${skill}/RULE.md`;
  const entry = files.get(outRel);
  const text = entry.bytes.toString("utf8");
  entry.bytes = Buffer.from(text.replace(/^(# .*)\n+/m, `$1\n\n${adapterBanner}\n\n`));
  wrappedCount++;
}

function replaceExact(label, text, target, replacement) {
  if (!text.includes(target)) {
    throw new Error(`Upstream anchor changed in ${label}: ${JSON.stringify(target.slice(0, 80))}`);
  }
  return text.replaceAll(target, replacement);
}

// Adapt agents/poteto-agent.md (frontmatter + body) to maoyu-pstack / Gemini
{
  const entry = files.get("agents/poteto-agent.md");
  let txt = entry.bytes.toString("utf8");
  txt = replaceExact(
    "agents/poteto-agent.md (frontmatter SKILL.md)",
    txt,
    "Reads the `poteto-mode` skill's `SKILL.md` in full",
    "Reads the `poteto-mode` skill's `RULE.md` in full"
  );
  txt = replaceExact(
    "agents/poteto-agent.md (frontmatter model)",
    txt,
    "model: claude-opus-5-5-xhigh-fast",
    "model: Gemini Neon (XHigh)"
  );
  txt = replaceExact(
    "agents/poteto-agent.md (body SKILL.md)",
    txt,
    "Read the `poteto-mode` skill's `SKILL.md` in full",
    "Read `~/.agents/skills/maoyu-pstack/docs/harness-gemini.md` and `~/.agents/skills/maoyu-pstack/bundle/poteto-mode/RULE.md` in full"
  );
  txt = replaceExact(
    "agents/poteto-agent.md (body fallback)",
    txt,
    "search `~/.cursor/plugins/` for a file whose path ends in `skills/poteto-mode/SKILL.md`. If more than one file matches, use the copy whose `.cursor-plugin/plugin.json` has the highest `version`.",
    "open `~/.agents/skills/maoyu-pstack/bundle/poteto-mode/RULE.md` directly."
  );
  entry.bytes = Buffer.from(txt);
}

// Adapt bundle/poteto-mode/scripts/worktree-audit.sh to read Orca worktree activity alongside Cursor transcripts
{
  const entry = files.get("bundle/poteto-mode/scripts/worktree-audit.sh");
  let txt = entry.bytes.toString("utf8");
  txt = replaceExact(
    "worktree-audit.sh (orca_wt setup)",
    txt,
    '# Transcripts dir: ~/.cursor/projects/<slugified-repo-path>/agent-transcripts.\nslug=$(printf \'%s\' "$main_wt" | sed \'s#^/##; s#/#-#g\')\ntranscripts="$HOME/.cursor/projects/$slug/agent-transcripts"',
    '# Orca worktree activity (optional; falls back cleanly when orca is absent).\norca_wt=$(mktemp)\norca_bin="${ORCA_CLI_COMMAND:-orca}"\nif command -v "$orca_bin" >/dev/null 2>&1 \\\n\t&& raw=$("$orca_bin" worktree ps --limit 500 --json 2>/dev/null); then\n\tprintf \'%s\' "$raw" | jq \'[.result.worktrees[]? | {path, last_ts: (((.lastActivityAt // 0) / 1000) | floor)}]\' > "$orca_wt" 2>/dev/null\nfi\n[ -s "$orca_wt" ] || echo "[]" > "$orca_wt"\n\n# Cursor transcripts fallback (if present on this machine).\nslug=$(printf \'%s\' "$main_wt" | sed \'s#^/##; s#/#-#g\')\ntranscripts="$HOME/.cursor/projects/$slug/agent-transcripts"'
  );
  txt = replaceExact(
    "worktree-audit.sh (last_ts lookup)",
    txt,
    '\tlast="-"; last_ts=0\n\tif [ -d "$transcripts" ]; then\n\t\tf=$(rg -l -e "${wt}/" -e "${wt}\\"" "$transcripts" 2>/dev/null \\\n\t\t\t| xargs stat "${stat_fmt[@]}" 2>/dev/null | sort -rn | head -1)\n\t\tif [ -n "$f" ]; then last_ts=$(echo "$f" | awk \'{print $1}\')\n\t\t\tlast=$(fmt_day "$last_ts" 2>/dev/null); fi\n\tfi',
    '\tlast="-"; last_ts=0\n\torca_ts=$(jq -r --arg p "$wt" \'[.[] | select(.path==$p) | .last_ts] | max // 0\' "$orca_wt" 2>/dev/null)\n\tif [ -n "$orca_ts" ] && [ "$orca_ts" -gt "$last_ts" ] 2>/dev/null; then\n\t\tlast_ts="$orca_ts"\n\tfi\n\tif [ -d "$transcripts" ]; then\n\t\tf=$(rg -l -e "${wt}/" -e "${wt}\\"" "$transcripts" 2>/dev/null \\\n\t\t\t| xargs stat "${stat_fmt[@]}" 2>/dev/null | sort -rn | head -1)\n\t\tif [ -n "$f" ]; then\n\t\t\tcur_ts=$(echo "$f" | awk \'{print $1}\')\n\t\t\t[ -n "$cur_ts" ] && [ "$cur_ts" -gt "$last_ts" ] 2>/dev/null && last_ts="$cur_ts"\n\t\tfi\n\tfi\n\tif [ "$last_ts" -gt 0 ] 2>/dev/null; then\n\t\tlast=$(fmt_day "$last_ts" 2>/dev/null)\n\tfi'
  );
  txt = replaceExact(
    "worktree-audit.sh (cleanup)",
    txt,
    'rm -f "$prs"',
    'rm -f "$prs" "$orca_wt"'
  );
  entry.bytes = Buffer.from(txt);
}

// Align skill path examples in automate-me & create-verification-skill to .agents/skills/
{
  const autoEntry = files.get("bundle/automate-me/RULE.md");
  let autoTxt = autoEntry.bytes.toString("utf8");
  autoTxt = replaceExact(
    "bundle/automate-me/RULE.md (step 0)",
    autoTxt,
    "Look recursively for `.cursor/skills/**/*-mode/SKILL.md` and `~/.cursor/skills/*-mode/SKILL.md` matching the user's handle. Mode skills can live in a personal category directory (`.cursor/skills/<handle>/`), not only at the top level.",
    "Look recursively for `.agents/skills/**/*-mode/SKILL.md`, `~/.agents/skills/*-mode/SKILL.md`, and `~/.gemini/skills/*-mode/SKILL.md` matching the user's handle. Mode skills can live in a personal category directory (`.agents/skills/<handle>/`), not only at the top level."
  );
  autoTxt = replaceExact(
    "bundle/automate-me/RULE.md (step 4)",
    autoTxt,
    "- Path: preserve an existing mode skill's category. For a new mode, use `.cursor/skills/<handle>/<handle>-mode/SKILL.md` when the repo has an established personal category for that handle. Otherwise default to `.cursor/skills/<handle>-mode/SKILL.md` in the project (or `~/.cursor/skills/<handle>-mode/` if the user prefers a personal skill).",
    "- Path: preserve an existing mode skill's category. For a new mode, use `.agents/skills/<handle>/<handle>-mode/SKILL.md` when the repo has an established personal category for that handle. Otherwise default to `.agents/skills/<handle>-mode/SKILL.md` in the project (or `~/.agents/skills/<handle>-mode/` if the user prefers a personal skill; in Cursor repos `.cursor/skills/` remains supported via the adapter)."
  );
  autoEntry.bytes = Buffer.from(autoTxt);

  const verifyEntry = files.get("bundle/create-verification-skill/RULE.md");
  let verifyTxt = verifyEntry.bytes.toString("utf8");
  verifyTxt = replaceExact(
    "bundle/create-verification-skill/RULE.md (paths)",
    verifyTxt,
    ".cursor/skills/verify-<app>/",
    ".agents/skills/verify-<app>/"
  );
  verifyEntry.bytes = Buffer.from(verifyTxt);
}

// Prepend maoyu-pstack cross-machine install guide banner to README.md
{
  const readmeEntry = files.get("README.md");
  const ver = JSON.parse(files.get("plugin.json").bytes.toString("utf8")).version;
  const header =
`# maoyu-pstack (Gemini / Antigravity / Orca Edition)

Full offline, cross-project port of upstream [\`cursor/plugins/pstack\`](https://github.com/cursor/plugins/tree/main/pstack) (v${ver}, MIT, Copyright (c) 2026 Lauren Tan) packaged under **one** top-level \`SKILL.md\` so it installs cleanly on any machine without bloating global skill discovery.

- **Included**: all 60 skills (36 direct/workflow skills + 24 engineering principles), all 22 playbooks, 2 subagent specs, 11 guide docs, full Gemini/Antigravity/Orca tool adapter ([docs/harness-gemini.md](docs/harness-gemini.md)), Chinese quick-start ([USAGE.md](USAGE.md)), and an offline interactive scenario prompt & \`SKILL.md\` viewer ([handbook.html](handbook.html)).

## Quick Install on Another Computer

\`\`\`bash
git clone https://github.com/maomyu/maoyu-pstack.git ~/.agents/skills/maoyu-pstack
bash ~/.agents/skills/maoyu-pstack/install.sh
\`\`\`

Optional: pass \`--wire-gemini-md\` to also append the trigger snippet to \`~/.gemini/GEMINI.md\`:

\`\`\`bash
bash ~/.agents/skills/maoyu-pstack/install.sh --wire-gemini-md
\`\`\`

To inspect prompts by scenario and browse all 85 embedded \`SKILL.md\` / \`RULE.md\` / \`playbook.md\` files offline, open \`~/.agents/skills/maoyu-pstack/handbook.html\` in any browser.

---

`;
  readmeEntry.bytes = Buffer.from(header + readmeEntry.bytes.toString("utf8"));
}

function hasPath(outRel) {
  return files.has(outRel) || [...files.keys()].some((k) => k.startsWith(`${outRel}/`));
}

// 4. Rewrite relative links in copied markdown files
for (const [outRel, entry] of files) {
  if (entry.localOnly || !outRel.endsWith(".md") || !entry.upRel) continue;
  let text = entry.bytes.toString("utf8");
  // Update prose references to ../<name>/SKILL.md and leaf SKILL.md inside poteto-mode
  if (outRel === "bundle/poteto-mode/RULE.md") {
    text = replaceExact(
      "bundle/poteto-mode/RULE.md (relative skill path)",
      text,
      "`../<name>/SKILL.md`",
      "`../<name>/RULE.md`"
    );
    text = replaceExact(
      "bundle/poteto-mode/RULE.md (leaf principle filename)",
      text,
      "whose leaf SKILL.md you read",
      "whose leaf RULE.md you read"
    );
  }
  text = text.replace(LINK, (full, href) => {
    const hashIdx = href.search(/[#?]/);
    const suffix = hashIdx >= 0 ? href.slice(hashIdx) : "";
    const rawTarget = hashIdx >= 0 ? href.slice(0, hashIdx) : href;
    if (!rawTarget || /^[a-z][a-z0-9+.-]*:/i.test(rawTarget)) return full;
    // Resolve relative to upstream path first
    const upTarget = posix.join(posix.dirname(entry.upRel), rawTarget).replace(/\/$/, "");
    if (!upTarget || upTarget.startsWith("..")) return full;
    // Map claude-code adapter links to local harness-gemini.md
    if (upTarget === "docs/harness/claude-code.md") {
      const rel = posix.relative(posix.dirname(outRel), ADAPTER_REL);
      return `](${rel}${suffix})`;
    }
    const mapped = mapOutPath(upTarget);
    if (hasPath(mapped)) {
      const rel = posix.relative(posix.dirname(outRel), mapped) || ".";
      return `](${rel}${suffix})`;
    }
    // Out-of-tree upstream file (e.g. automations/, assets/) -> GitHub link
    const upAbs = join(PSTACK, upTarget);
    if (existsSync(upAbs)) {
      const kind = statSync(upAbs).isDirectory() ? "tree" : "blob";
      return `](${GITHUB}/${kind}/main/pstack/${upTarget}${suffix})`;
    }
    return full;
  });
  entry.bytes = Buffer.from(text);
}

// 5. Write generated directories cleanly (never touch SKILL.md, USAGE.md, docs/harness-gemini.md, scripts/)
for (const sub of ["bundle", "agents", "docs/guide"]) {
  rmSync(join(OUT, sub), { recursive: true, force: true });
}
for (const [outRel, entry] of files) {
  if (entry.localOnly) continue;
  const dest = join(OUT, outRel);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, entry.bytes);
  chmodSync(dest, entry.executable ? 0o755 : 0o644);
}

// 6. Post-write verification gates:
//    (a) Zero dangling relative links across ALL markdown files in OUT
//    (b) Exactly ONE SKILL.md in the entire maoyu-pstack tree
const dangling = [];
let skillMdFiles = [];
for (const absPath of walk(OUT)) {
  const rel = relative(OUT, absPath);
  if (posix.basename(rel) === "SKILL.md") skillMdFiles.push(rel);
  if (!rel.endsWith(".md")) continue;
  const text = readFileSync(absPath, "utf8");
  for (const [, href] of text.matchAll(LINK)) {
    const rawTarget = href.replace(/[#?].*/, "");
    if (!rawTarget || /^[a-z][a-z0-9+.-]*:/i.test(rawTarget) || rawTarget.startsWith("/")) continue;
    const resolved = join(dirname(absPath), rawTarget);
    if (!existsSync(resolved)) {
      dangling.push(`${rel} -> ${href}`);
    }
  }
}

if (skillMdFiles.length !== 1 || skillMdFiles[0] !== "SKILL.md") {
  console.error("FAIL: expected exactly 1 SKILL.md, found:", skillMdFiles);
  process.exit(1);
}
if (dangling.length > 0) {
  console.error(`FAIL: ${dangling.length} dangling links:`);
  for (const d of dangling.slice(0, 20)) console.error(" ", d);
  process.exit(1);
}

const playbooks = readdirSync(join(OUT, "bundle/poteto-mode/playbooks")).filter((f) => f.endsWith(".md")).length;
console.log(`PASS maoyu-pstack synced cleanly!`);
console.log(`  Skills bundled: ${skillNames.length} (with Gemini adapter line: ${wrappedCount})`);
console.log(`  Playbooks bundled: ${playbooks}`);
console.log(`  Adapter coverage: ${users.size}/${users.size} Cursor terms verified`);
console.log(`  Top-level SKILL.md count: ${skillMdFiles.length} (zero nested bloat)`);
console.log(`  Dangling relative links: 0`);
