#!/usr/bin/env bash
# Idempotent installer for maoyu-pstack on macOS / Linux (Gemini, Antigravity, Orca, Codex, .agents/skills).
# Usage:
#   bash install.sh                  # link into ~/.agents/skills & ~/.gemini/skills + seed ~/.gemini/pstack-models.md if missing
#   bash install.sh --wire-gemini-md # also append trigger rule to ~/.gemini/GEMINI.md if not already present
set -euo pipefail

WIRE_GEMINI_MD=0
for arg in "$@"; do
	case "$arg" in
	--wire-gemini-md) WIRE_GEMINI_MD=1 ;;
	-h|--help)
		sed -n '2,6p' "$0" | sed 's/^# \{0,1\}//'
		exit 0
		;;
	*)
		echo "Unknown option: $arg" >&2
		exit 2
		;;
	esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AGENTS_DIR="${HOME}/.agents/skills"
TARGET_DIR="${AGENTS_DIR}/maoyu-pstack"
GEMINI_SKILLS_DIR="${HOME}/.gemini/skills"
GEMINI_LINK="${GEMINI_SKILLS_DIR}/maoyu-pstack"
MODELS_FILE="${HOME}/.gemini/pstack-models.md"
GEMINI_MD="${HOME}/.gemini/GEMINI.md"

mkdir -p "$AGENTS_DIR" "$GEMINI_SKILLS_DIR"

# 1. Place or link at ~/.agents/skills/maoyu-pstack
if [ "$SCRIPT_DIR" != "$TARGET_DIR" ]; then
	if [ -e "$TARGET_DIR" ] && [ ! -L "$TARGET_DIR" ]; then
		echo "Existing directory at $TARGET_DIR (not a symlink); leaving it untouched." >&2
		exit 1
	fi
	ln -sfn "$SCRIPT_DIR" "$TARGET_DIR"
	echo "Linked $TARGET_DIR -> $SCRIPT_DIR"
else
	echo "Already located at $TARGET_DIR"
fi

# 2. Symlink into ~/.gemini/skills/maoyu-pstack
if [ -e "$GEMINI_LINK" ] && [ ! -L "$GEMINI_LINK" ]; then
	echo "Existing directory at $GEMINI_LINK (not a symlink); skipping symlink." >&2
else
	ln -sfn "$TARGET_DIR" "$GEMINI_LINK"
	echo "Linked $GEMINI_LINK -> $TARGET_DIR"
fi

# 3. Seed ~/.gemini/pstack-models.md only if absent (never overwrite user customization)
if [ ! -f "$MODELS_FILE" ]; then
	cat > "$MODELS_FILE" <<'EOF'
# pstack model configuration for Gemini / Antigravity / Orca. One line per role.
# Delete a line to fall back to docs/harness-gemini.md defaults.
# Use `inherit` to run a role on the parent session model.
# defaults: 3
# budget: large (xhigh)
feature, refactoring: Gemini Neon (XHigh)
bug-fix: Gemini Neon (XHigh)
perf-issue: Gemini Neon (XHigh)
hillclimb: Gemini Neon (XHigh)
judgment and prose: Gemini Neon (XHigh)
arena runners: Gemini Neon (XHigh), Gemini Helium (High), Gemini Carbon (High)
arena cross-judge pool: Gemini Helium (High), Gemini Carbon (High)
swarm workers: Gemini Neon (High)
interrogate reviewers: Gemini Neon (XHigh), Gemini Helium (High), Gemini Carbon (High)
EOF
	echo "Created starter model config: $MODELS_FILE"
else
	echo "Kept existing model config: $MODELS_FILE"
fi

# 4. Optionally append trigger rule to ~/.gemini/GEMINI.md (idempotent)
if [ "$WIRE_GEMINI_MD" -eq 1 ]; then
	touch "$GEMINI_MD"
	if grep -q "maoyu-pstack" "$GEMINI_MD" 2>/dev/null; then
		echo "GEMINI.md already references maoyu-pstack: $GEMINI_MD"
	else
		cat >> "$GEMINI_MD" <<'EOF'

# pstack 工程工作流（maoyu-pstack）

当用户提到 `maoyu-pstack`、`pstack`、`poteto-mode` 或要求按严谨工程流推进开发/排错/重构/评审/验收时，读取 `~/.agents/skills/maoyu-pstack/SKILL.md` 与 `~/.agents/skills/maoyu-pstack/docs/harness-gemini.md` 执行；模型角色配置见 `~/.gemini/pstack-models.md`。
EOF
		echo "Wired trigger rule into: $GEMINI_MD"
	fi
fi

echo ""
echo "maoyu-pstack is ready!"
echo "  Entry skill : $TARGET_DIR/SKILL.md"
echo "  Handbook UI : $TARGET_DIR/handbook.html"
echo "  Chinese doc : $TARGET_DIR/USAGE.md"
echo "  Model config: $MODELS_FILE"
