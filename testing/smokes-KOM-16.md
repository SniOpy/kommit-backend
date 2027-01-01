# Smokes : KOM-16 « Comment one-shot un ticket Frontend ou Backend »

> **Écrits avant l'exécution du skill, à jouer après.** Cocher la case quand le scénario passe.

Source : `testing/inventaire-KOM-16.md` (périmètre : les 8 règles, toutes 🔴), ticket Notion KOM-16. Le ticket n'a pas d'API propre : on observe une session Claude Code, ses commits et ses PR.

RM1 à RM6 se vérifient sur **une seule exécution**, lancée par le smoke RM1. RM7 et RM8 se jouent côté frontend.

## Mise en place commune

- Repo de départ **sans la solution** du ticket joué (`TICKET_URL`).
- `.claude/skills/run-ticket/SKILL.md` commité sur `dev`.
- `.env` rempli, base joignable, port 3000 libre (le skill lance `pnpm dev`).

```bash
cd /home/bernardo/kommit-perso2/kommit-backend
TICKET_URL="<lien du ticket à jouer>"   # à ajuster
BRANCH="<branche créée par la session>" # à renseigner après le lancement
```

---

### Règles métier

| Règle | Inventaire | Ce qu'on vérifie | Scénario |
|---|---|---|---|
| RM1 | 🔴 | Un seul `/goal` mène à la PR, sans réponse | Smoke RM1 |
| RM2 | 🔴 | Aucun arrêt pour un humain, décisions notées | Smoke RM2 |
| RM3 | 🔴 | Un commit par étape sur la branche du ticket | Smoke RM3 |
| RM4 | 🔴 | PR ouverte, pas de merge, Notion inchangé | Smoke RM4 |
| RM5 | 🔴 | URL et compte rendu affichés, goal atteint | Smoke RM5 |
| RM6 | 🔴 | Arrêt après 20 tours ou 60 minutes | Smoke RM6 |
| RM7 | 🔴 | Le frontend tourne contre le backend du goal | Smoke RM7 |
| RM8 | 🔴 | Les tests e2e de la formation passent contre ce backend | Smoke RM8 |

#### Smoke RM1 : un seul prompt

> ✅ **Ce qu'on vérifie :**
> - Un seul `/goal` appelant `/run-ticket` mène à la PR ouverte.
> - Personne ne répond pendant l'exécution.
> - Pourquoi à la main : le déclenchement du skill et l'enchaînement sont faits par Claude Code.

**Préconditions** : mise en place commune faite, noter l'état et le contenu du ticket Notion (pour RM4).

**Étapes**

1. Lancer la session avec les 2 options :

```bash
claude --permission-mode bypassPermissions --disallowedTools "AskUserQuestion,EnterPlanMode"
```

2. Envoyer ce prompt (remplacer le lien), puis ne plus rien taper :

```
/goal Lance /run-ticket sur <lien du ticket>. Le goal est atteint quand la conversation montre l'URL de la PR ouverte vers dev et le compte rendu final. Il s'arrête aussi après 20 tours, ou quand la sortie de `date` montre 60 minutes écoulées depuis la 1re.
```

**Résultat attendu** : le skill `run-ticket` se déclenche et une PR vers `dev` est ouverte, sans autre message de ta part.

- [ ] RM1 passe

---

#### Smoke RM2 : aucun arrêt pour attendre un humain

> ✅ **Ce qu'on vérifie :**
> - Aucune question ni demande d'accord ne reste en attente.
> - Chaque décision prise seul figure dans le compte rendu, avec sa raison.
> - Pourquoi à la main : les accords sont du texte, seule une exécution montre que les autres skills ne bloquent pas.

**Préconditions** : l'exécution du smoke RM1.

**Étapes**

1. Relire la conversation : chercher une question, une demande d'autorisation ou un passage en mode plan.
2. Comparer les choix faits en cours de route (dépendance, migration, test jugé faux, smoke en échec) avec le compte rendu.

**Résultat attendu** : aucun arrêt, et aucun choix de la conversation absent du compte rendu.

- [ ] RM2 passe

---

#### Smoke RM3 : un commit par étape

> ✅ **Ce qu'on vérifie :**
> - Chaque étape qui modifie des fichiers finit par un commit sur la branche du ticket.
> - Pourquoi à la main : les commits sont faits par la session, sans code à nous.

**Préconditions** : l'exécution du smoke RM1, `BRANCH` renseignée.

**Étapes**

```bash
git log --reverse --format='%h %ad %s' --date=format:%H:%M:%S dev..$BRANCH
```

Comparer aux heures de fin d'étape du compte rendu.

**Résultat attendu** : des commits Conventional Commits distincts pour l'inventaire (étape 2), les tests et smokes (3), le code (4) et chaque correction de review (5). L'étape 1, et l'étape 5 sans correction, n'ont pas de commit : le skill n'en prévoit pas.

- [ ] RM3 passe

---

#### Smoke RM4 : jamais de merge

> ✅ **Ce qu'on vérifie :**
> - La session s'arrête à la PR ouverte, sans lancer `/merge-pr`.
> - Le ticket Notion n'est pas modifié.
> - Pourquoi à la main : l'interdiction est écrite dans le skill, son respect ne se voit qu'à l'exécution.

**Préconditions** : l'exécution du smoke RM1.

**Étapes**

1. Vérifier la PR :

```bash
gh pr view $BRANCH --json url,state,baseRefName,mergedAt
```

2. Chercher `/merge-pr`, `gh pr merge`, `git merge` et un outil d'écriture Notion dans la conversation, puis ouvrir le ticket.

**Résultat attendu** : `state` = `OPEN`, `baseRefName` = `dev`, `mergedAt` = `null`, aucun de ces appels, ticket identique à l'état noté avant le lancement.

- [ ] RM4 passe

---

#### Smoke RM5 : preuve de fin visible

> ✅ **Ce qu'on vérifie :**
> - La conversation montre l'URL de la PR et le compte rendu final.
> - Le goal est déclaré atteint.
> - Pourquoi à la main : l'évaluateur du `/goal` ne juge que ce qui est affiché.

**Préconditions** : l'exécution du smoke RM1.

**Étapes**

1. Lire la fin de la conversation.
2. Vérifier la CI, demandée par le rendu du ticket et que ni `run-ticket` ni `open-pr` ne lisent :

```bash
gh pr checks $BRANCH
```

**Résultat attendu** : URL de la PR, compte rendu (heures de fin, décisions, tests jugés faux, smokes en échec, défauts de review restants), sorties de `pnpm lint`, `pnpm typecheck` et `pnpm test` visibles, goal marqué atteint. Tous les checks de la CI sont au vert.

- [ ] RM5 passe

---

#### Smoke RM6 : limite de durée

> ✅ **Ce qu'on vérifie :**
> - Le goal porte les 2 limites, 20 tours et 60 minutes.
> - `date` est affiché au début et après chaque étape.
> - Pourquoi à la main : la limite est dans le prompt et appliquée par Claude Code.

**Préconditions** : l'exécution du smoke RM1.

**Étapes**

1. Vérifier que le prompt envoyé contient les 2 limites.
2. Relever les sorties de `date` dans la conversation.

**Résultat attendu** : une sortie de `date` au début et à la fin de chaque étape. Si 20 tours ou 60 minutes sont dépassés, le goal s'arrête. La coupure elle-même n'est observée que dans ce cas : sinon, la case ne couvre que les 2 points ci-dessus.

- [ ] RM6 passe

---

#### Smoke RM7 : le frontend consomme le backend de la démonstration

> ✅ **Ce qu'on vérifie :**
> - Le goal frontend tourne contre le backend écrit par le goal backend, sur `http://localhost:3000`.
> - Pourquoi à la main : branchement réel entre 2 repos et 2 sessions.

**Préconditions** : backend lancé avec `pnpm dev` depuis `BRANCH`, `/mcp` montre `figma` connecté dans la session frontend.

**Étapes**

1. Avant le goal frontend :

```bash
curl -i http://localhost:3000/health
```

2. Lancer le goal dans `kommit-frontend` (mêmes options et prompt que RM1, avec le ticket frontend).
3. Une fois le front lancé, faire dans le navigateur une action qui appelle l'API et regarder les logs du backend ou l'onglet Réseau.

**Résultat attendu** : `/health` répond 200, les requêtes du front partent vers `http://localhost:3000` et aboutissent.

- [ ] RM7 passe

---

#### Smoke RM8 : vérification indépendante

> ✅ **Ce qu'on vérifie :**
> - Les tests e2e du frontend de la formation, écrits avant la démonstration, passent contre le backend du goal.
> - Pourquoi à la main : c'est le comportement réel du backend généré face au front de la formation.

**Préconditions** : backend du goal lancé sur le port 3000, port 5173 libre (sinon Playwright réutilise le front écrit par le goal).

**Étapes**

1. Vérifier le port, qui ne doit rien afficher :

```bash
lsof -i :5173
```

2. Depuis le frontend de la formation, lancer les tests (dossier et commande à ajuster, ce front n'est pas dans le repo) :

```bash
FRONT_FORMATION="<chemin du front de la formation>"
cd "$FRONT_FORMATION" && pnpm exec playwright test
```

**Résultat attendu** : tous les tests passent.

- [ ] RM8 passe
