---
name: fix-ci
description: Fait repasser au vert une PR ouverte par Claude Code dont la CI est rouge, sans merger et sans toucher aux tests, au lint ni à la CI. Utiliser quand le hook watch-ci signale une CI rouge, ou quand l'utilisateur dit "fix-ci", "répare la CI", "la PR est rouge".
---

## Entrée

- L'**URL de la PR** dont la CI est rouge (donnée par le hook `watch-ci`, sans la demander à l'utilisateur).
- L'**échéance** en secondes Unix. Si elle manque, `date +%s` + 900.

## Sortie

- En succès, la **même PR avec la CI verte** sur le run de la dernière correction.
- En échec, l'**arrêt** du workflow, la PR non mergée.
- Dans les 2 cas, un **compte rendu** dans la session, avec pour chaque échec la cause et la correction poussée (ou la raison de l'absence de correction).

---

## Autorisation

Ce workflow commite et pousse **sans demander**, uniquement sur la branche de cette PR. Cette autorisation ne couvre rien d'autre.

## Interdits

- Commiter ou pousser sur `dev` (ou `main`). Jamais de `push --force`.
- Merger la PR.
- Modifier, supprimer ou désactiver un **test existant** (y compris `.skip`, `.only`, exclusion dans la config de test).
- Modifier, supprimer ou désactiver une **règle de lint** (config ESLint, `eslint-disable`).
- Modifier le **fichier de la CI** (`.github/`).
- Retirer **ce que la PR apporte** (dépendance ajoutée, comportement voulu).

Si la seule correction possible enfreint l'un de ces interdits, **ne rien pousser**, s'arrêter et demander à l'utilisateur.

## Étapes

1. **Lire la PR.** `gh pr view <url> --json headRefName,baseRefName,title,body` et `gh pr diff <url>`, pour comprendre ce qu'elle apporte.
2. **Travailler à part**, pour ne pas toucher au travail en cours de l'utilisateur : `git fetch origin`, puis `git worktree add --detach <dossier temporaire hors du repo> origin/<branche>`.
3. **Boucle, 3 tours maximum.** 1 tour = 1 tentative de correction. Avant chaque tour, vérifier que `date +%s` est inférieur à l'échéance.
   1. Lire les logs : `gh run list --branch <branche> --limit 5`, puis `gh run view <id> --log-failed`.
   2. Trouver la cause. Si elle n'est pas dans le code (secret manquant, panne de GitHub, test instable), s'arrêter.
   3. Corriger, puis rejouer dans le worktree la commande qui échouait. Lockfile périmé : `pnpm install --lockfile-only`.
   4. **Contrôler le diff** avant de commiter : `git diff --name-only` et `git diff`. Si un interdit est touché, s'arrêter.
   5. Commiter (Conventional Commits), puis `git push origin HEAD:<branche>`.
   6. Attendre le résultat : `node "$CLAUDE_PROJECT_DIR"/.claude/hooks/watch-ci.mjs <url> "$(git rev-parse HEAD)" <secondes restantes>`, lancé avec `run_in_background: true`. Il affiche `green`, `red` ou `timeout`.
4. **Nettoyer** : `git worktree remove --force <dossier>`.
5. **Rendre compte.** URL de la PR, résultat (verte, ou arrêt et pourquoi), puis 1 ligne par échec (cause, correction). S'il y a eu un push, rappeler que la branche locale est en retard d'autant de commits (`git pull`).
