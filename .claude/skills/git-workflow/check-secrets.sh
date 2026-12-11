#!/usr/bin/env bash
# Blocks secrets, private documents and big files from entering the repo.
# Usage: check-secrets.sh            staged files (pre-commit)
#        check-secrets.sh --all      what `git add -A` would add
#        check-secrets.sh --tracked  every tracked file (CI)
set -u
cd "$(git rev-parse --show-toplevel)" || exit 2

case "${1:-}" in
  --all)     FILES=$(git ls-files --others --modified --exclude-standard; git diff --cached --name-only --diff-filter=ACMR) ;;
  --tracked) FILES=$(git ls-files) ;;
  "")        FILES=$(git diff --cached --name-only --diff-filter=ACMR) ;;
  *)         echo "unknown option: $1" >&2; exit 2 ;;
esac
FILES=$(printf '%s\n' "$FILES" | sed '/^$/d' | sort -u)
[ -z "$FILES" ] && { echo "Nada que revisar."; exit 0; }

bad=0
report() { echo "✗ $1"; printf '%s\n' "$2" | sed 's/^/    /' | head -10; bad=1; }

# 1. Forbidden names
hits=$(printf '%s\n' "$FILES" \
  | grep -E '(^|/)\.env($|\.)|\.env$|\.(pem|key|crt|p12|pfx|pdf|docx|xlsx|csv|dump|sqlite3?|db|log)$|\.sql\.gz$|(^|/)(private|backups|dumps|node_modules|dist|data|storage|\.wwebjs_auth|\.wwebjs_cache|sessions?)/|(^|/)id_(rsa|ed25519)|pass-temp|(^|/)(Screenshot|Captura)' \
  | grep -vE '(^|/)\.env\.(example|template)$')
[ -n "$hits" ] && report "archivo prohibido" "$hits"

# 2. Big files (> 2 MB)
hits=$(printf '%s\n' "$FILES" | while IFS= read -r f; do
  [ -f "$f" ] && [ "$(wc -c < "$f")" -gt 2097152 ] && echo "$f"
done)
[ -n "$hits" ] && report "archivo grande (>2MB)" "$hits"

# 3. Content. Reads the working copy; package-lock files are skipped.
scan() { # label, grep flags, regex, [exclude regex]
  local out
  out=$(printf '%s\n' "$FILES" | grep -vE '(^|/)package-lock\.json$|check-secrets\.sh$' | while IFS= read -r f; do
    [ -f "$f" ] && grep "$2" -- "$3" "$f" 2>/dev/null | sed "s#^#$f:#"
  done)
  [ -n "${4:-}" ] && out=$(printf '%s\n' "$out" | grep -vE -- "$4")
  out=$(printf '%s\n' "$out" | sed '/^$/d' | cut -c1-140)
  [ -n "$out" ] && report "$1" "$out"
  return 0
}
PLACEHOLDER='example|changeme|ci-only|process\.env|import\.meta|<[^>]*>|\$\{|\$\(|tu-|your-'
scan "llave privada o token" -InE '-----BEGIN [A-Z ]*PRIVATE KEY|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|xox[abp]-[0-9A-Za-z-]{10,}|sk_(live|test)_[A-Za-z0-9]{10,}|sk-ant-[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{30,}|SG\.[A-Za-z0-9_-]{20,}'
scan "variable secreta con valor" -InE '^[[:space:]-]*(export[[:space:]]+)?[A-Z0-9_]*(PASSWORD|PASSWD|SECRET|TOKEN|API_?KEY|ENC_KEY|SMTP_PASS)[A-Z0-9_]*[[:space:]]*[=:][[:space:]]*["'"'"']?[^<$[:space:]"'"'"'#{(][^[:space:]"'"'"']{5,}' "$PLACEHOLDER"
scan "contraseña escrita en el código" -IniE '(password|passwd|contrase(ñ|n)a|secret|api_?key|token)["'"'"']?[[:space:]]*[:=][[:space:]]*["'"'"'][^"'"'"'<$[:space:]]{8,}["'"'"']' "$PLACEHOLDER"
scan "contraseña dentro de una URL" -InE '(mysql|mariadb|postgres(ql)?|mongodb(\+srv)?|smtps?|redis|https?)://[^:/@[:space:]"]+:[^@/[:space:]"$<{]+@' '@(localhost|127\.0\.0\.1|mysql:|db:)|USER:PASSWORD|example'
scan "SSN / ITIN" -InE '(^|[^0-9-])[0-9]{3}-[0-9]{2}-[0-9]{4}($|[^0-9-])' '000-00-0000'
scan "ID real de WhatsApp (número o grupo)" -InE '[0-9]{10,15}(-[0-9]{6,})?@(c|g|s\.whatsapp)\.(us|net)' '(55)?5555|0{6,}|XXXX|example'
scan "IP de Tailscale" -InE '(^|[^0-9.])100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.[0-9]{1,3}\.[0-9]{1,3}' '100\.64\.0\.0/10'

if [ $bad -eq 0 ]; then echo "✓ Sin hallazgos."; else echo; echo "Corrige o saca del índice antes de commitear."; exit 1; fi
