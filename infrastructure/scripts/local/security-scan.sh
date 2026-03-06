#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../../.." && pwd)"
cd "$ROOT_DIR"

echo "[security] Scanning tracked files for sensitive paths"

has_fail=0

while IFS= read -r -d '' file; do
  [[ -z "$file" ]] && continue

  case "$file" in
    env/global/*.example.env|env/services/*.example.env)
      ;;
    env/global/*.env|env/services/*.env)
      echo "ERROR: runtime env file is tracked: $file"
      has_fail=1
      ;;
    *.pem|*.p12|*.pfx|*.key|*.crt|*.cer|*acme.json)
      echo "ERROR: certificate/key artifact is tracked: $file"
      has_fail=1
      ;;
  esac

  if [[ "$file" == *"/.env"* || "$file" == ".env" || "$file" == .env.* ]]; then
    case "$file" in
      *.example|*.example.env|*.env.example|*.env.*.example)
        ;;
      *)
        echo "ERROR: non-template env file is tracked: $file"
        has_fail=1
        ;;
    esac
  fi
done < <(git ls-files --cached --others --exclude-standard -z)

echo "[security] Scanning tracked contents for common secret fingerprints"

SECRET_PATTERN='BEGIN [A-Z ]*PRIVATE KEY|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{36}|xox[baprs]-[A-Za-z0-9-]{10,}|sk_live_[0-9A-Za-z]{10,}|AIza[0-9A-Za-z\-_]{35}'

CONTENT_HITS="$(
  git ls-files --cached --others --exclude-standard -z \
    | xargs -0 rg -n --no-messages -I --glob '!**/package-lock.json' --glob '!**/pnpm-lock.yaml' --glob '!**/*.svg' --glob '!**/*.png' --glob '!**/*.jpg' --glob '!**/*.jpeg' --glob '!**/*.webp' "${SECRET_PATTERN}" \
    || true
)"

if [[ -n "$CONTENT_HITS" ]]; then
  echo "$CONTENT_HITS"
  echo "ERROR: potential secret fingerprints found."
  has_fail=1
fi

echo "[security] Validating secret-like env assignments in tracked files"

ASSIGNMENT_HITS="$(
  git ls-files --cached --others --exclude-standard -z \
    | xargs -0 rg -n --no-messages -I '^(POSTGRES_PASSWORD|JWT_SECRET|WAITLIST_API_KEY|TENANT_MESSAGING_SECRET|RAZORPAY_KEY_SECRET)=' \
    || true
)"

if [[ -n "$ASSIGNMENT_HITS" ]]; then
  while IFS= read -r line; do
    [[ -z "$line" ]] && continue
    value="${line#*=}"
    normalized="$(printf "%s" "$value" | tr '[:upper:]' '[:lower:]')"
    case "$normalized" in
      ""|changeme*|change_me*|change-me*|change_this*|change-this*|placeholder*|example*|your_*|"<"*">")
        ;;
      *)
        echo "ERROR: non-placeholder secret assignment detected: $line"
        has_fail=1
        ;;
    esac
  done <<< "$ASSIGNMENT_HITS"
fi

if [[ "$has_fail" -ne 0 ]]; then
  echo "[security] Failed"
  exit 1
fi

echo "[security] Passed"
