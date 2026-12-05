# Inventaire des tests : KOM-06 « Authentification · backend »

Source : ticket Notion KOM-06 (règles métier + contraintes techniques), contrat d'API dans `src/types/apiContract.ts`, doctrine dans `docs/testing-strategy.md`. Les paquets et leur ordre sont ceux du ticket.

Contraintes techniques qui pèsent sur les verdicts :

- **Routes Better Auth réutilisées** (`/sign-up/email`, `/sign-in/email`, `/sign-out`, `/get-session`) : la création du compte, la pose de la session et sa fermeture sont du comportement de Better Auth, pas du code à nous.
- **Session par cookie en cross-origin** (`credentials: true` dans CORS, origine du front dans `trustedOrigins`, cookie `Lax` par défaut) : seul un appel réel avec l'en-tête `Origin: http://localhost:5173` montre que la session tient.
- **Ré-emballage des erreurs Better Auth et Prisma en `ApiError`** : le mapping est à nous, la forme d'erreur qu'il reçoit est celle de la dépendance.
- **Validation Zod côté serveur, un seul schéma** (trim + minuscules sur l'email, prénom dans `name`) : la logique du schéma est à nous ; son branchement devant le handler Better Auth ne l'est pas.
- **Unicité par contrainte `UNIQUE` Prisma** : c'est la base qui arbitre.
- **Minimum de 8 caractères identique partout** : côté back, config Better Auth et message d'erreur doivent porter la même valeur.

### 1. Cas nominaux : création, connexion, déconnexion

| Règle | Ce qu'on vérifie | Testable unitaire ? | Pourquoi | Comment |
|---|---|---|---|---|
| RM8 | Un signup valide crée le compte et laisse l'utilisateur connecté : cookie de session posé, puis `/get-session` renvoie `{ user: { id, name, email } }` depuis l'origine du front | 🔴 | Création du compte et pose de la session sont faites par Better Auth, et la tenue du cookie dépend des réglages CORS + `trustedOrigins`. Mocker Better Auth reviendrait à mocker ce qu'on vérifie | Manuel (smoke) : `POST /sign-up/email` avec `Origin: http://localhost:5173`, réutiliser le cookie sur `GET /get-session` |
| RM12 | Un signin avec identifiants corrects connecte l'utilisateur : cookie posé, `/get-session` renvoie la session | 🔴 | Vérification du mot de passe et pose de la session sont du comportement Better Auth, et la session dépend du branchement cross-origin | Manuel (smoke) : `POST /sign-in/email` puis `GET /get-session` avec le cookie, depuis l'origine du front |
| RM5 | Après signout, la session est fermée : `/get-session` renvoie `null` avec l'ancien cookie | 🔴 | La suppression de la session est faite par Better Auth via sa route `/sign-out`, aucun code à nous | Manuel (smoke) : `POST /sign-out` puis `GET /get-session` avec le même cookie |

### 2. Valeurs refusées

| Règle | Ce qu'on vérifie | Testable unitaire ? | Pourquoi | Comment |
|---|---|---|---|---|
| RM10 | Email mal formé ou mot de passe < 8 caractères → `VALIDATION_ERROR`, aucun compte créé ; 8 caractères acceptés, pas de maximum | 🟠 | Le schéma Zod est à nous (🟢). Reste une tranche réelle qu'aucun smoke ne couvre : que le schéma soit bien monté devant le handler Better Auth de `/sign-up/email`, pour qu'un appel direct à l'API soit refusé avant toute création | Unitaire (schéma Zod, test-first) + smoke manuel : `POST /sign-up/email` avec un email mal formé, réponse `400 VALIDATION_ERROR` et aucun compte en base |
| RM11 | Signup sans prénom → `VALIDATION_ERROR`, aucun compte créé | 🟢 | Règle du schéma Zod sur `name`, code à nous. Le branchement du schéma devant Better Auth est déjà couvert par le smoke de RM10 | Unitaire, test-first |
| RM20 | Prénom composé uniquement d'espaces → refusé exactement comme RM11 | 🟢 | Trim puis contrôle de non-vide dans le schéma Zod, code à nous. Même branchement que RM10, déjà couvert par son smoke | Unitaire, test-first |

### 3. Unicité de l'email

| Règle | Ce qu'on vérifie | Testable unitaire ? | Pourquoi | Comment |
|---|---|---|---|---|
| RM9 | Email déjà utilisé → `EMAIL_ALREADY_EXISTS`, aucun compte créé ; une violation `UNIQUE` ressort en RM9, jamais en 500 | 🟠 | Le mapping vers `EMAIL_ALREADY_EXISTS` est à nous et se teste avec une erreur mockée (🟢). Mais la forme mockée (code d'erreur Better Auth, erreur Prisma `UNIQUE`) n'est confirmée par aucun smoke, et c'est la contrainte `UNIQUE` réelle qui rejette le doublon | Unitaire (mapping, test-first) + smoke manuel : 2 signups avec le même email, le 2e répond `EMAIL_ALREADY_EXISTS` et non un 500 |
| RM21 | ` MARC@x.com ` est refusé si `marc@x.com` existe : l'email est normalisé (trim + minuscules) avant stockage et avant contrôle d'unicité | 🟠 | La normalisation dans le schéma Zod est à nous (🟢). Reste à vérifier que c'est bien l'email normalisé qui arrive à Better Auth et en base : le handler Better Auth lit la requête lui-même, pas `res.locals.body` | Unitaire (normalisation, test-first) + smoke manuel : signup `marc@x.com`, puis signup ` MARC@x.com ` → `EMAIL_ALREADY_EXISTS`, et l'email stocké est en minuscules |

### 4. Gestion des erreurs et pannes

| Règle | Ce qu'on vérifie | Testable unitaire ? | Pourquoi | Comment |
|---|---|---|---|---|
| RM13 | Email ou mot de passe incorrect au signin → `INVALID_CREDENTIALS`, sans dire lequel | 🟠 | Le mapping de l'erreur Better Auth vers `INVALID_CREDENTIALS` est à nous (🟢), mais la forme d'erreur que Better Auth renvoie vraiment n'est confirmée par aucun smoke | Unitaire (mapping, test-first) + smoke manuel : signin avec un mauvais mot de passe puis avec un email inconnu, les 2 répondent `INVALID_CREDENTIALS` |
| RM18, RM19 | Une panne (5xx, timeout) ou toute erreur non reconnue ressort en `INTERNAL_ERROR`, distinct des erreurs métier, jamais brute | 🟠 | La décision « non reconnu → `INTERNAL_ERROR` » est à nous (🟢). Reste à confirmer qu'une vraie panne passe par notre ré-emballage et ne ressort pas avec le corps d'erreur de Better Auth ou de Prisma | Unitaire (mapping, test-first) + smoke manuel : base Postgres arrêtée, signin → `INTERNAL_ERROR` avec message en français |
| RM2 | Requête sur une route protégée sans session → 401 | 🟠 | La décision du middleware (session `null` → 401 `ApiError`, session présente → suite) est à nous et se teste avec la lecture de session mockée (🟢). La lecture réelle du cookie par Better Auth sur une route à nous n'est couverte par aucun smoke | Unitaire (middleware, test-first) + smoke manuel : route protégée appelée sans cookie → 401, puis avec le cookie d'un signin → accès |

## Récap

**Test unitaire automatisé (→ `unit-test-writer`)**

- RM11 : schéma Zod, prénom absent refusé.
- RM20 : schéma Zod, prénom d'espaces refusé.

**Couverture partielle 🟠 (unitaire + smoke manuel)**

- RM10 : unitaire sur le schéma Zod (email, mot de passe ≥ 8 sans maximum) + smoke « signup direct avec email mal formé → 400 `VALIDATION_ERROR`, aucun compte créé ».
- RM9 : unitaire sur le mapping → `EMAIL_ALREADY_EXISTS` + smoke « 2 signups avec le même email, pas de 500 ».
- RM21 : unitaire sur la normalisation trim + minuscules + smoke « ` MARC@x.com ` après `marc@x.com` → `EMAIL_ALREADY_EXISTS`, email stocké en minuscules ».
- RM13 : unitaire sur le mapping → `INVALID_CREDENTIALS` + smoke « signin mauvais mot de passe et email inconnu ».
- RM18, RM19 : unitaire sur le repli → `INTERNAL_ERROR` + smoke « Postgres arrêté, signin → `INTERNAL_ERROR` ».
- RM2 : unitaire sur le middleware de session + smoke « route protégée sans cookie → 401, avec cookie → accès ».

**Vérification manuelle (→ `smoke-test-writer`)**

- RM8 : signup valide depuis l'origine du front, session lisible sur `/get-session`.
- RM12 : signin valide depuis l'origine du front, session lisible sur `/get-session`.
- RM5 : signout, `/get-session` renvoie `null`.
