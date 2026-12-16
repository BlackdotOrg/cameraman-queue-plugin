#!/bin/sh
# Installs the Cameraman Queue command as a skill for a Buzz agent (run inside the agent's environment).
set -eu
DIR="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills/cameraman-queue"
BASE="https://raw.githubusercontent.com/BlackdotOrg/cameraman-queue-plugin/main"
mkdir -p "$DIR"
curl -fsSL "$BASE/agent/SKILL.md" -o "$DIR/SKILL.md"
curl -fsSL "$BASE/agent/queue.mjs" -o "$DIR/queue.mjs"
curl -fsSL "$BASE/plugin.js" -o "$DIR/camq.mjs"
echo "Installed to $DIR. Start a new agent session, then try: node $DIR/queue.mjs list --open"
