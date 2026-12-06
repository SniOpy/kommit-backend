#!/usr/bin/env bash
# Stop hook : lance ESLint avant que Claude rende la main.
# En cas d'erreur, bloque l'arrêt et renvoie la sortie à Claude pour qu'il corrige.

input=$(cat)

# Évite la boucle infinie : si Claude continue déjà à cause de ce hook, on le laisse s'arrêter.
if echo "$input" | grep -q '"stop_hook_active"[[:space:]]*:[[:space:]]*true'; then
  exit 0
fi

cd "$CLAUDE_PROJECT_DIR" || exit 0

if ! output=$(pnpm --silent lint 2>&1); then
  echo "ESLint a trouvé des erreurs, corrige-les :" >&2
  echo "$output" >&2
  exit 2
fi
