# Inventaire des tests : KOM-16 « Comment one-shot un ticket Frontend ou Backend »

Source : ticket Notion KOM-16 (règles métier + contraintes techniques), doctrine dans `docs/testing-strategy.md`, skill `.claude/skills/run-ticket/SKILL.md`. Le ticket n'a pas de paquets et compte 8 règles : un seul tableau.

Ticket de configuration : le seul livrable backend est le skill, sans code d'API. Il n'y a donc aucune fonction à tester en unitaire. Ce qu'on vérifie est le comportement d'une session Claude Code qui suit le skill. Ici, un smoke consiste à lancer une session et à observer la conversation, les commits et la PR, pas à appeler un endpoint.

Contraintes techniques qui pèsent sur les verdicts :

- **Repo de départ sans la solution** : précondition de tout smoke, sinon la session recopie le code existant.
- **Options de lancement** (`--permission-mode bypassPermissions`, `--disallowedTools "AskUserQuestion,EnterPlanMode"`) : elles ne peuvent pas aller dans le skill. RM1 et RM2 ne se vérifient que dans une session lancée avec ces 2 options.
- **Texte du prompt `/goal`** : il porte la condition de fin (RM5) et les limites de durée (RM6).
- **Préconditions frontend** (backend sur `localhost:3000`, `figma` connecté) : concernent RM7.
- **Port 5173 libre** (`lsof -i :5173`) : précondition de RM8.

### Règles métier

| Règle | Ce qu'on vérifie | Testable unitaire ? | Pourquoi | Comment |
|---|---|---|---|---|
| RM1 | Un seul `/goal` qui appelle `/run-ticket` avec le lien du ticket mène à la PR, sans qu'on réponde à rien. **Hors de cette session** | 🔴 | Le déclenchement du skill et l'enchaînement des étapes sont faits par Claude Code | Manuel (smoke) : nouvelle session avec les 2 options, prompt de la contrainte 3, aucune réponse pendant l'exécution |
| RM2 | La session ne s'arrête jamais pour attendre un humain, et chaque décision prise seule est dans le compte rendu. **Hors de cette session** | 🔴 | Les accords sont du texte dans le skill. Seule une exécution montre que les autres skills ne bloquent pas | Manuel (smoke) : sur la même exécution, vérifier qu'aucune question n'attend de réponse et relire les décisions du compte rendu |
| RM3 | Chaque étape du workflow finit par un commit sur la branche du ticket. **Hors de cette session** | 🔴 | Les commits sont faits par la session qui suit le skill, aucun code à nous | Manuel (smoke) : `git log --oneline origin/dev..<branche>` comparé aux étapes et à leurs heures de fin |
| RM4 | La session s'arrête à la PR ouverte : pas de `/merge-pr`, ticket Notion inchangé. **Hors de cette session** | 🔴 | L'interdiction est écrite dans le skill, son respect ne se voit qu'à l'exécution | Manuel (smoke) : PR à l'état ouvert, aucun appel à `/merge-pr` dans la conversation, ticket non modifié par la session |
| RM5 | La conversation montre l'URL de la PR et le compte rendu final, et le goal est déclaré atteint. **Hors de cette session** | 🔴 | C'est l'évaluateur du `/goal` qui juge, sur ce qui est affiché | Manuel (smoke) : URL, compte rendu et sorties des commandes visibles à la fin, goal marqué atteint |
| RM6 | Le goal s'arrête après 20 tours ou 60 minutes. **Hors de cette session, et hors du skill** | 🔴 | La limite est dans le prompt `/goal` et appliquée par Claude Code. Le skill fournit seulement les sorties de `date` | Manuel (smoke) : vérifier que le prompt contient les 2 limites et que `date` est affiché au début et après chaque étape |
| RM7 | Le goal frontend tourne contre le backend écrit par le goal backend, sur `http://localhost:3000`. **Ne concerne pas le livrable backend. Hors de cette session** | 🔴 | Branchement réel entre 2 repos et 2 sessions | Manuel (smoke), côté frontend : `curl localhost:3000/health` avant le goal, puis le front appelle ce serveur |
| RM8 | Les tests du frontend de la formation, écrits avant la démonstration, passent contre le backend écrit par le goal. **Se lance depuis le frontend. Hors de cette session** | 🔴 | Comportement réel du backend généré face au front de la formation, que rien dans ce ticket ne permet de mocker | Manuel : `lsof -i :5173` libre, backend du goal démarré, lancer les tests Playwright du front de la formation |

## Récap

**Test unitaire automatisé (→ `unit-test-writer`)**

- Aucune règle.

**Couverture partielle 🟠 (unitaire + smoke manuel)**

- Aucune règle.

**Vérification manuelle (→ `smoke-test-writer`)**

- RM1 à RM6 : une même exécution de `/goal` sur le backend permet de les observer, sauf la coupure réelle à 20 tours ou 60 minutes (RM6), qui n'arrive que si la session dépasse la limite.
- RM7, RM8 : à jouer côté frontend, avec le backend issu du goal. Rien à écrire dans le skill backend pour ces 2 règles.

## Points relevés en lisant le skill

- Le rendu attendu du ticket demande une PR avec la CI verte. Après un `gh pr create`, le hook `watch-ci` surveille la CI et demande `/fix-ci` si elle est rouge, mais n'affiche rien si elle est verte. `run-ticket` attend donc lui-même le résultat et l'affiche à l'étape 6.
- RM3 : le skill ne prévoit pas de commit à l'étape 1 (création de branche), ni à l'étape 5 si la review ne demande aucune correction. À accepter au smoke, ces étapes ne modifiant aucun fichier.
