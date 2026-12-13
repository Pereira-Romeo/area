#!/usr/bin/env bash
# Creates every .env from its .env.example and generates the database password.
# Usage: ./scripts/setup-env.sh [--force]
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

DB_ENV="db/.env"
BACK_ENV="back/.env"

force=0
[[ "${1:-}" == "--force" ]] && force=1

generate_password() {
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -hex 32
  else
    head -c 32 /dev/urandom | od -An -v -tx1 | tr -d ' \n'
  fi
}

replace_in_file() {
  local file="$1" expr="$2" tmp
  tmp="$(mktemp)"
  sed -E "$expr" "$file" > "$tmp"
  cat "$tmp" > "$file"
  rm -f "$tmp"
}

created_db=0
created_back=0

while IFS= read -r -d '' example; do
  example="${example#./}"
  target="$(dirname "$example")/.env"

  if [[ -e "$target" && $force -eq 0 ]]; then
    echo "skip     $target (already exists)"
    continue
  fi

  cp "$example" "$target"
  echo "created  $target"
  [[ "$target" == "$DB_ENV" ]] && created_db=1
  [[ "$target" == "$BACK_ENV" ]] && created_back=1
done < <(find . -name '.env.example' -not -path '*/node_modules/*' -not -path './.git/*' -print0)

if [[ $created_db -eq 1 && $created_back -eq 1 ]]; then
  password="$(generate_password)"
  replace_in_file "$DB_ENV" "s|^(POSTGRES_PASSWORD=).*|\1${password}|"
  replace_in_file "$BACK_ENV" "s|^(DATABASE_URL=[^:]+://[^:/@]+:)[^@]*@|\1${password}@|"

  if ! grep -qF "$password" "$DB_ENV" || ! grep -qF "$password" "$BACK_ENV"; then
    echo "error: could not set the password, check the format of the .env.example files" >&2
    exit 1
  fi
  echo "set a generated database password in $DB_ENV and $BACK_ENV"
  [[ $force -eq 1 ]] && echo "note: an existing database volume keeps its old password; run 'docker compose down -v' to reset it"
elif [[ $created_db -eq 1 || $created_back -eq 1 ]]; then
  echo "warning: only one of $DB_ENV / $BACK_ENV was created, so their passwords may not match" >&2
fi

if [[ $created_back -eq 1 ]]; then
  replace_in_file "$BACK_ENV" "s|^(JWT_SECRET=).*|\1$(generate_password)|"
  replace_in_file "$BACK_ENV" "s|^(OAUTH_TOKEN_ENCRYPTION_KEY=).*|\1$(generate_password)|"
fi
