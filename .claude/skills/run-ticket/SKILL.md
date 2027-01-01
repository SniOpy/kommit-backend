---
name: run-ticket
description: Déroule seul tout le workflow d'un ticket backend, de l'inventaire des tests jusqu'à la PR ouverte vers dev, sans intervention humaine. Donne d'avance les accords que les autres skills demanderaient. Utiliser quand l'utilisateur dit "run-ticket", "fais tout le ticket", "déroule le ticket en entier", ou lance un /goal sur un ticket.
---

## Entrée

- Le **lien (ou l'ID) du ticket** Notion.

## Sortie

- L'**URL de la PR** ouverte vers `dev`, et le résultat de sa CI.
- Un **compte rendu** affiché dans la conversation : l'heure de fin de chaque étape, les décisions prises seul, les tests jugés faux, les smokes en échec, les défauts de review restants.

Le skill ne merge jamais et ne touche pas au ticket Notion.

---

## Contexte

Ce skill est fait pour tourner sans personne, typiquement sous `/goal` : personne ne répondra aux questions. Chaque endroit où un autre skill attendrait un humain est remplacé par un accord donné d'avance (section « Accords donnés d'avance »).

Il n'écrit lui-même ni test ni code : il enchaîne les points d'entrée des 5 étapes de `docs/workflow-ticket-backend.md`.

## Étapes

Lancer `date` au début, puis à la fin de chaque étape.

1. **Démarrer.** Lire le ticket (ID et titre). Lancer `git status --short` : s'il y a des fichiers non commités, appliquer l'accord 6. Lancer `git fetch`, puis chercher une branche ou une PR du ticket (`git branch -a --list '*<TICKET_ID>*'`, `gh pr list --state all --search '<TICKET_ID>'`).
   - **Rien n'existe** : créer la branche `<TICKET_ID>-<titre-en-kebab-case>` depuis `origin/dev` (`git switch -c <branche> --no-track origin/dev`), car le `dev` local peut être en retard.
   - **La branche existe, sans PR ou avec une PR ouverte** : appliquer la section « Reprendre un ticket commencé ».
   - **La PR est mergée ou fermée** : s'arrêter et l'écrire dans le compte rendu.
2. **Planifier les tests.** Lancer l'agent `test-planner` sur le ticket. Commiter `testing/inventaire-<TICKET_ID>.md`.
3. **Écrire les tests.** Lancer `/write-tests`. Commiter les tests et les smokes.
4. **Écrire le code.** Lancer `/write-code` jusqu'à ce que la suite soit verte, puis jouer les smokes (accord 3). Un smoke en échec repart dans `/write-code`, puis se rejoue avec la suite de tests. 2 corrections au maximum par smoke, ensuite il va dans le compte rendu. Commiter.
5. **Faire la review.** Lancer `/review-code` sur le diff face à `origin/dev`. S'il y a un défaut ⛔ : le corriger avec `/write-code`, commiter, relancer `/review-code`. 2 allers-retours au maximum. Les défauts restants vont dans le compte rendu.
6. **Ouvrir la PR.** Lancer `/open-pr`, en brouillon dans les cas de l'accord 7. Attendre ensuite la CI : `node .claude/hooks/watch-ci.mjs <url> "$(git rev-parse HEAD)" 600`, lancé avec `run_in_background: true`, affiche `green`, `red` ou `timeout`. Si elle est rouge, le hook `watch-ci` demande `/fix-ci` après un `gh pr create`. Sur une PR qui existait déjà, il ne se déclenche pas : lancer `/fix-ci` soi-même.
7. **Afficher le compte rendu** décrit dans la Sortie.

## Reprendre un ticket commencé

Cas typique : la session précédente a été coupée à 60 minutes.

1. Se placer sur la branche existante (`git switch <branche>`), puis `git pull --ff-only` si elle est poussée. Si les 2 versions ont divergé, s'arrêter et l'écrire dans le compte rendu.
2. Lire `git log origin/dev..HEAD` et les fichiers `testing/*-<TICKET_ID>.md`, puis reprendre à la 1re étape dont le commit manque. Ne pas refaire les étapes déjà commitées.
3. Toujours refaire la review (étape 5) et le verrou de `/open-pr`.
4. Si une PR est déjà ouverte, pousser dessus et mettre à jour sa description au lieu d'en créer une 2e : `gh api -X PATCH repos/{owner}/{repo}/pulls/<n> -F body=@<fichier>`. Sur ce repo, `gh pr edit` échoue sans modifier la description.
5. Noter la reprise dans le compte rendu, avec les étapes faites avant cette session.

## Accords donnés d'avance

1. **Décision structurante** (nouvelle dépendance, migration Prisma, fichier hors des couches) : l'accord est donné. Écrire le plan dans la conversation, puis l'exécuter, sans passer en mode plan. Une migration suit en plus la section « Migrations Prisma ».
2. **Un test qui semble faux** : ne pas le modifier, le noter dans le compte rendu et continuer. Il laisse la suite rouge : la PR s'ouvre alors selon l'accord 7.
3. **Les smokes** : les jouer soi-même avec curl, sur le serveur local (`pnpm dev`, base du `.env`). Cocher les cases qui passent. Celles qui échouent repartent à l'étape 4.
4. **Les commits** : l'accord est donné de commiter sur la branche du ticket, à la fin de chaque étape, en Conventional Commits. Jamais sur `dev`. Sans ces commits, `/open-pr` s'arrête pour demander.
5. **Toute autre question** : trancher avec l'option la plus proche du ticket, du contrat d'API et des rules, noter la décision et sa raison dans le compte rendu, puis continuer.
6. **Des fichiers non commités au démarrage** : ils appartiennent à l'utilisateur. Ne pas les commiter, les mettre de côté (`git stash`) ni les supprimer. Pendant toute la session, ajouter les fichiers un par un (`git add <fichier>`), jamais `git add -A`. `/open-pr` peut continuer malgré eux. S'ils empêchent de changer de branche, ou si le ticket doit modifier l'un d'eux, s'arrêter et l'écrire dans le compte rendu.
7. **PR en brouillon** : `/open-pr` ajoute `--draft` si un test jugé faux reste rouge, si un smoke échoue encore ou si un défaut ⛔ reste après 2 allers-retours. La description de la PR commence alors par une section « À régler avant le merge » qui les liste. Pour les tests, c'est la seule exception au verrou : `pnpm lint` et `pnpm typecheck` passent, et les seuls tests rouges sont ceux jugés faux, nommés un par un avec la raison. Tout autre échec reste bloquant.

## Migrations Prisma

La base du `.env` est aussi celle du serveur de DEV en ligne : une migration appliquée en local touche ce serveur tout de suite.

1. Générer la migration sans l'appliquer : `pnpm prisma migrate dev --create-only --name <nom>`.
2. Lire le SQL et l'afficher dans la conversation.
3. Si elle ne fait qu'**ajouter** (table, index non unique, colonne facultative ou avec une valeur par défaut), l'appliquer avec `pnpm prisma migrate deploy`, puis lancer `pnpm prisma generate`. L'écrire dans le compte rendu.
4. Sinon (suppression, renommage, changement de type, colonne obligatoire sans valeur par défaut, contrainte sur des données existantes), **ne pas l'appliquer** : s'arrêter et l'écrire dans le compte rendu, avec le SQL. Même chose si Prisma demande de réinitialiser la base.

## Règles

- Ne jamais lancer `/merge-pr` ni merger quoi que ce soit.
- Ne pas modifier le ticket Notion.
- Aucun accord ne couvre la perte de données ou d'historique : jamais de `prisma migrate reset`, de `--force-reset`, de suppression de données qu'on n'a pas créées, ni de `git push --force`. Si une étape l'exige, s'arrêter et l'écrire dans le compte rendu.
- Les preuves (sorties de `date`, de `pnpm lint`, `pnpm typecheck`, `pnpm test`, URL de la PR, résultat de la CI) doivent apparaître dans la conversation : sous `/goal`, l'évaluateur ne lance aucun outil et ne juge que ce qu'il lit.
