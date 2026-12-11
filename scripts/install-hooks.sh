#!/usr/bin/env bash
# Installs the local git hooks. Run once after cloning. Keeps any other hook (e.g. graphify's) intact.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
HOOKS="$(git rev-parse --git-path hooks)"
PRE="$HOOKS/pre-commit"
if [ -e "$PRE" ] && ! grep -q 'check-secrets.sh' "$PRE"; then
  echo "There is already a pre-commit hook in $PRE: add the check-secrets.sh call to it by hand." >&2
  exit 1
fi
mkdir -p "$HOOKS"
cat > "$PRE" <<'HOOK'
#!/bin/sh
# Blocks .env files, keys, passwords and private documents.
exec "$(git rev-parse --show-toplevel)/.claude/skills/git-workflow/check-secrets.sh"
HOOK
chmod +x "$PRE"
echo "pre-commit installed."
