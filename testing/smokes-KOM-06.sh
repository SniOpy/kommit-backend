#!/usr/bin/env bash
# Joue automatiquement les scénarios de testing/smokes-KOM-06.md contre la vraie base de dev.
# Lance ses propres serveurs (port 3100 normal, 3101 avec une base injoignable pour RM18/RM19).
# Usage : bash testing/smokes-KOM-06.sh
set -u
cd "$(dirname "$0")/.."

PORT=3100
BROKEN_PORT=3101
API=http://localhost:$PORT
AUTH=$API/api/auth
BROKEN_AUTH=http://localhost:$BROKEN_PORT/api/auth
FRONT=http://localhost:5173
TMP=$(mktemp -d)
JAR=$TMP/cookies.txt
EMAIL="smoke-$(date +%s)@kommit.test"
PASSWORD="motdepasse123"
DATABASE_URL=$(grep '^DATABASE_URL=' .env | cut -d= -f2- | sed 's/^"//; s/"$//')

FAILED=0
PIDS=()

cleanup() {
  for pid in "${PIDS[@]}"; do kill "$pid" 2>/dev/null; done
  rm -rf "$TMP"
}
trap cleanup EXIT

start_server() { # port, database_url
  PORT=$1 DATABASE_URL=$2 BETTER_AUTH_URL=http://localhost:$1 \
    pnpm exec tsx --env-file-if-exists=.env src/index.ts >"$TMP/server-$1.log" 2>&1 &
  PIDS+=($!)
  for _ in $(seq 1 50); do
    curl -s -o /dev/null "http://localhost:$1/health" && return 0
    sleep 0.2
  done
  echo "Le serveur ne démarre pas sur le port $1 :"; cat "$TMP/server-$1.log"; exit 1
}

# call METHOD URL [BODY] [curl options...] → remplit STATUS, HEADERS, BODY
call() {
  local method=$1 url=$2 data=${3:-}; shift 3 2>/dev/null || shift $#
  local args=(-s -X "$method" "$url" -H "Origin: $FRONT" -D "$TMP/h" -o "$TMP/b" -w '%{http_code}' "$@")
  [ -n "$data" ] && args+=(-H 'Content-Type: application/json' -d "$data")
  STATUS=$(curl "${args[@]}")
  HEADERS=$(tr -d '\r' <"$TMP/h")
  BODY=$(cat "$TMP/b")
}

# json EXPR : évalue EXPR sur le JSON lu en entrée (d), sans dépendre de jq.
json() {
  node -e 'const d = JSON.parse(require("fs").readFileSync(0, "utf8")); const v = new Function("d", "return " + process.argv[1])(d); process.stdout.write(typeof v === "string" ? v : JSON.stringify(v))' "$1"
}

count_users() { psql "$DATABASE_URL" -tAc "SELECT count(*) FROM \"user\" WHERE email = '$1';"; }

ERRORS=()
check() { # description, condition
  if eval "$2"; then :; else ERRORS+=("$1"); fi
}
report() { # nom du smoke
  if [ ${#ERRORS[@]} -eq 0 ]; then
    echo "✅ $1"
  else
    echo "❌ $1"; for e in "${ERRORS[@]}"; do echo "   - $e"; done
    echo "   dernier statut : $STATUS, dernier corps : $BODY"
    FAILED=1
  fi
  ERRORS=()
}

start_server $PORT "$DATABASE_URL"

call POST "$AUTH/sign-up/email" "{\"name\":\"Marc\",\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}" -c "$JAR"
check "signup 200" '[ "$STATUS" = 200 ]'
check "cookie de session posé" 'grep -qi "^set-cookie: better-auth.session_token=.*HttpOnly" <<<"$HEADERS"'
check "Access-Control-Allow-Origin = front" 'grep -qi "^access-control-allow-origin: $FRONT$" <<<"$HEADERS"'
check "Access-Control-Allow-Credentials: true" 'grep -qi "^access-control-allow-credentials: true$" <<<"$HEADERS"'
call GET "$AUTH/get-session" "" -b "$JAR"
check "get-session renvoie Marc / $EMAIL" '[ "$(json "d.user.name + \" \" + d.user.email" <<<"$BODY")" = "Marc $EMAIL" ]'
report "RM8 signup valide"

rm -f "$JAR"
call POST "$AUTH/sign-in/email" "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}" -c "$JAR"
check "signin 200" '[ "$STATUS" = 200 ]'
check "cookie de session posé" 'grep -qi "^set-cookie: better-auth.session_token=" <<<"$HEADERS"'
check "Access-Control-Allow-Credentials: true" 'grep -qi "^access-control-allow-credentials: true$" <<<"$HEADERS"'
call GET "$AUTH/get-session" "" -b "$JAR"
check "get-session renvoie $EMAIL" '[ "$(json d.user.email <<<"$BODY")" = "$EMAIL" ]'
report "RM12 signin valide"

# RM2 se joue avant RM5 : il a besoin du cookie du signin encore valide.
call GET "$API/me" ""
check "sans cookie : 401" '[ "$STATUS" = 401 ]'
check "sans cookie : code UNAUTHORIZED" '[ "$(json d.code <<<"$BODY")" = UNAUTHORIZED ]'
call GET "$API/me" "" -b "$JAR"
check "avec cookie : 200" '[ "$STATUS" = 200 ]'
check "avec cookie : email de l utilisateur" '[ "$(json d.email <<<"$BODY")" = "$EMAIL" ]'
report "RM2 route protégée /me"

cp "$JAR" "$TMP/old-cookies.txt"
call POST "$AUTH/sign-out" '{}' -b "$JAR" -c "$JAR"
check "signout 200" '[ "$STATUS" = 200 ]'
check "cookie expiré" 'grep -qi "^set-cookie: better-auth.session_token=;.*max-age=0" <<<"$HEADERS"'
call GET "$AUTH/get-session" "" -b "$TMP/old-cookies.txt"
check "get-session avec l ancien cookie : null" '[ "$BODY" = null ]'
report "RM5 signout"

call POST "$AUTH/sign-up/email" '{"name":"Marc","email":"pas-un-email","password":"motdepasse123"}'
check "400" '[ "$STATUS" = 400 ]'
check "code VALIDATION_ERROR" '[ "$(json d.code <<<"$BODY")" = VALIDATION_ERROR ]'
check "pas de cookie" '! grep -qi "^set-cookie:" <<<"$HEADERS"'
check "aucun compte en base" '[ "$(count_users pas-un-email)" = 0 ]'
report "RM10 email mal formé"

call POST "$AUTH/sign-up/email" "{\"name\":\"Autre\",\"email\":\"$EMAIL\",\"password\":\"autremotdepasse\"}"
check "statut 4xx" '[[ "$STATUS" =~ ^4 ]]'
check "EMAIL_ALREADY_EXISTS + message" '[ "$(json "d.code + \"|\" + d.message" <<<"$BODY")" = "EMAIL_ALREADY_EXISTS|Un compte avec cet email existe déjà" ]'
check "pas de cookie" '! grep -qi "^set-cookie:" <<<"$HEADERS"'
check "1 seul compte en base" '[ "$(count_users "$EMAIL")" = 1 ]'
report "RM9 email déjà utilisé (statut $STATUS)"

RAW_EMAIL=" SMOKE-$(date +%s)-21@Kommit.TEST "
NORM_EMAIL=$(echo "$RAW_EMAIL" | tr '[:upper:]' '[:lower:]' | xargs)
rm -f "$JAR"
call POST "$AUTH/sign-up/email" "{\"name\":\"Marc\",\"email\":\"$RAW_EMAIL\",\"password\":\"$PASSWORD\"}" -c "$JAR"
check "signup forme brute 200" '[ "$STATUS" = 200 ]'
call GET "$AUTH/get-session" "" -b "$JAR"
check "email stocké normalisé" '[ "$(json d.user.email <<<"$BODY")" = "$NORM_EMAIL" ]'
call POST "$AUTH/sign-up/email" "{\"name\":\"Marc\",\"email\":\"$NORM_EMAIL\",\"password\":\"$PASSWORD\"}"
check "signup forme normalisée refusé en EMAIL_ALREADY_EXISTS" '[ "$(json d.code <<<"$BODY")" = EMAIL_ALREADY_EXISTS ]'
check "1 seul compte en base" '[ "$(count_users "$NORM_EMAIL")" = 1 ]'
report "RM21 normalisation de l'email"

call POST "$AUTH/sign-in/email" "{\"email\":\"$EMAIL\",\"password\":\"mauvaismotdepasse\"}"
WRONG_PASSWORD="$STATUS $BODY"
call POST "$AUTH/sign-in/email" '{"email":"inconnu-kom06@kommit.test","password":"motdepasse123"}'
UNKNOWN_EMAIL="$STATUS $BODY"
check "statut 4xx" '[[ "$STATUS" =~ ^4 ]]'
check "code INVALID_CREDENTIALS" '[ "$(json d.code <<<"$BODY")" = INVALID_CREDENTIALS ]'
check "réponses identiques" '[ "$WRONG_PASSWORD" = "$UNKNOWN_EMAIL" ]'
check "pas de cookie" '! grep -qi "^set-cookie:" <<<"$HEADERS"'
report "RM13 identifiants incorrects (statut $STATUS)"

call POST "$AUTH/sign-in/email" "{\"email\":\"  $(tr '[:lower:]' '[:upper:]' <<<"$EMAIL")  \",\"password\":\"$PASSWORD\"}"
check "signin avec majuscules et espaces : 200" '[ "$STATUS" = 200 ]'
report "Signin avec un email non normalisé"

call POST "$AUTH/update-user" '{"name":""}' -b "$JAR"
check "update-user : 404" '[ "$STATUS" = 404 ]'
call GET "$AUTH/route-inconnue" ""
check "route inconnue : 404" '[ "$STATUS" = 404 ]'
report "Routes Better Auth non exposées"

start_server $BROKEN_PORT "postgresql://user:pass@localhost:5999/kommit"
call POST "$BROKEN_AUTH/sign-in/email" '{"email":"panne-kom06@kommit.test","password":"motdepasse123"}'
check "500" '[ "$STATUS" = 500 ]'
check "corps = { code: INTERNAL_ERROR, message } et rien d autre" '[ "$(json "Object.keys(d).sort()" <<<"$BODY")" = "[\"code\",\"message\"]" ] && [ "$(json d.code <<<"$BODY")" = INTERNAL_ERROR ]'
report "RM18, RM19 panne de base"

# Les comptes créés restent en base de dev, comme pour les smokes manuels.
[ $FAILED -eq 0 ] && echo "Tous les smokes passent." || echo "Des smokes échouent."
exit $FAILED
