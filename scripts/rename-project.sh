#!/usr/bin/env bash
# Renames the project everywhere in the repo: display name, slug, npm scope (@slug/*), containers, docs.
# The current name is read from project.json, the single source of truth.
#   npm run rename -- NewName            # apply
#   npm run rename -- NewName --dry-run  # only list the files that would change
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

NEW_NAME="${1:-}"
DRY_RUN="${2:-}"
if [ -z "$NEW_NAME" ] || ! [[ "$NEW_NAME" =~ ^[A-Za-z][A-Za-z0-9]*$ ]]; then
  echo "usage: scripts/rename-project.sh <NewName> [--dry-run]   (letters and digits, starts with a letter)" >&2
  exit 1
fi

OLD_NAME="$(node -p 'require("./project.json").name')"
OLD_SLUG="$(node -p 'require("./project.json").slug')"
NEW_SLUG="$(printf '%s' "$NEW_NAME" | tr '[:upper:]' '[:lower:]')"
OLD_UPPER="$(printf '%s' "$OLD_SLUG" | tr '[:lower:]' '[:upper:]')"
NEW_UPPER="$(printf '%s' "$NEW_SLUG" | tr '[:lower:]' '[:upper:]')"

if [ "$OLD_NAME" = "$NEW_NAME" ]; then echo "The project is already called $NEW_NAME."; exit 0; fi

# Every text file in the repo (tracked or not), minus what git ignores. Word boundaries keep
# unrelated words intact (e.g. "robotic" is not touched when the slug is "bot").
FILES="$(git ls-files --cached --others --exclude-standard | while read -r f; do
  [ -f "$f" ] && grep -Iq . "$f" 2>/dev/null && grep -Eil "(^|[^A-Za-z0-9])($OLD_SLUG)([^A-Za-z0-9]|$)" "$f" || true
done)"

if [ -z "$FILES" ]; then echo "No file mentions $OLD_NAME."; exit 0; fi
echo "$OLD_NAME -> $NEW_NAME in:"; echo "$FILES" | sed 's/^/  /'
[ "$DRY_RUN" = "--dry-run" ] && exit 0

echo "$FILES" | while read -r f; do
  OLD_NAME="$OLD_NAME" NEW_NAME="$NEW_NAME" OLD_SLUG="$OLD_SLUG" NEW_SLUG="$NEW_SLUG" \
  OLD_UPPER="$OLD_UPPER" NEW_UPPER="$NEW_UPPER" perl -pi -e '
    s/(?<![A-Za-z0-9])\Q$ENV{OLD_NAME}\E(?![A-Za-z0-9])/$ENV{NEW_NAME}/g;
    s/(?<![A-Za-z0-9])\Q$ENV{OLD_SLUG}\E(?![A-Za-z0-9])/$ENV{NEW_SLUG}/g;
    s/(?<![A-Za-z0-9])\Q$ENV{OLD_UPPER}\E(?![A-Za-z0-9])/$ENV{NEW_UPPER}/g;
  ' "$f"
done
echo "Done. Review with: git diff --stat"
echo "Not covered: the repo folder name, the GitHub repo, published npm packages and existing Docker volumes."
