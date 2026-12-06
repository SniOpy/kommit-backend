# Smokes : KOM-06 « Authentification · backend »

> **Écrits avant l'implémentation (test-first), à exécuter après.** Ces scénarios se jouent à la main, une fois la tranche concernée implémentée, au fil de l'eau et pas tous à la fin. Cocher la case du scénario quand il passe.

**Version automatique** : `bash testing/smokes-KOM-06.sh` joue les 9 scénarios contre la base de dev, avec ses propres serveurs (ports 3100 et 3101), et sort en erreur si l'un échoue.

Source : `testing/inventaire-KOM-06.md` (périmètre : 🔴 + complément smoke des 🟠), ticket Notion KOM-06, contrat d'API `src/types/apiContract.ts`. Sections et ordre identiques à l'inventaire.

## Mise en place commune

À lancer une fois dans le terminal avant les scénarios. Le serveur tourne avec `pnpm dev` sur le port 3000 et une base Postgres joignable (sauf RM18/RM19, qui la coupe exprès).

```bash
API=http://localhost:3000
# Préfixe des routes Better Auth : /api/auth est le défaut de Better Auth. À ajuster s'il est monté ailleurs.
AUTH=$API/api/auth
FRONT=http://localhost:5173
JAR=/tmp/kom06-cookies.txt
EMAIL="smoke-$(date +%s)@kommit.test"
PASSWORD="motdepasse123"
```

Toutes les requêtes portent `Origin: $FRONT` : c'est ce qu'envoie le navigateur depuis le front, et Better Auth refuse une origine absente de `trustedOrigins` (réponse 403 « Invalid origin » avant toute logique d'authentification). Un 403 de ce type sur un scénario signifie que `trustedOrigins` est mal réglé, pas que la règle testée échoue.

Pour vérifier qu'aucun compte n'a été créé, les scénarios interrogent la base avec `psql "$DATABASE_URL"`. La table `"user"` est le nom par défaut du schéma Prisma de Better Auth, à ajuster si la migration l'a nommée autrement.

---

### 1. Cas nominaux : création, connexion, déconnexion

| Règle | Inventaire | Ce qu'on vérifie | Scénario |
|---|---|---|---|
| RM8 | 🔴 | Signup valide : compte créé, cookie posé, `/get-session` renvoie l'utilisateur depuis l'origine du front | Smoke RM8 |
| RM12 | 🔴 | Signin valide : cookie posé, `/get-session` renvoie la session depuis l'origine du front | Smoke RM12 |
| RM5 | 🔴 | Après signout, `/get-session` renvoie `null` avec l'ancien cookie | Smoke RM5 |

#### Smoke RM8 : signup valide, connecté automatiquement

> ✅ **Ce qu'on vérifie :**
> - Un signup avec prénom, email libre et mot de passe valide crée le compte et laisse l'utilisateur connecté : cookie de session posé, puis `GET /get-session` renvoie `{ user: { id, name, email } }`.
> - Les en-têtes CORS autorisent l'origine du front avec cookies (`Access-Control-Allow-Origin: http://localhost:5173` + `Access-Control-Allow-Credentials: true`).
> - Pourquoi à la main : création du compte et pose de la session sont faites par Better Auth, et la tenue du cookie dépend des réglages CORS + `trustedOrigins`. Mocker Better Auth reviendrait à mocker ce qu'on vérifie.

**Préconditions** : serveur lancé, base joignable, mise en place commune faite (`$EMAIL` neuf, jamais utilisé). Supprimer un éventuel ancien jar : `rm -f $JAR`.

**Étapes**

1. Signup depuis l'origine du front, en enregistrant le cookie :

```bash
curl -i -c $JAR -X POST "$AUTH/sign-up/email" \
  -H "Origin: $FRONT" -H "Content-Type: application/json" \
  -d "{\"name\":\"Marc\",\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}"
```

2. Lire la session avec ce cookie :

```bash
curl -i -b $JAR "$AUTH/get-session" -H "Origin: $FRONT"
```

**Résultat attendu**

- Étape 1 : `200`, un en-tête `Set-Cookie` de session (`better-auth.session_token=…; HttpOnly; SameSite=Lax`), `Access-Control-Allow-Origin: http://localhost:5173` et `Access-Control-Allow-Credentials: true`.
- Étape 2 : `200`, corps contenant `user.id`, `user.name` = `"Marc"`, `user.email` = `$EMAIL`. Better Auth peut renvoyer des champs en plus (`session`, `emailVerified`…) : le contrat ne fige que ce que le front lit.
- Échec typique : étape 2 renvoie `null` alors que l'étape 1 a posé un cookie, ou `Access-Control-Allow-Credentials` absent (le navigateur jetterait le cookie).

- [x] RM8 passé

---

#### Smoke RM12 : signin valide, connecté

> ✅ **Ce qu'on vérifie :**
> - Un signin avec email et mot de passe corrects pose le cookie de session, et `GET /get-session` renvoie la session de cet utilisateur.
> - Pourquoi à la main : vérification du mot de passe et pose de la session sont du comportement Better Auth, et la session dépend du branchement cross-origin.

**Préconditions** : smoke RM8 joué (le compte `$EMAIL` / `$PASSWORD` existe). Repartir d'un jar vide : `rm -f $JAR`.

**Étapes**

1. Signin depuis l'origine du front :

```bash
curl -i -c $JAR -X POST "$AUTH/sign-in/email" \
  -H "Origin: $FRONT" -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}"
```

2. Lire la session :

```bash
curl -i -b $JAR "$AUTH/get-session" -H "Origin: $FRONT"
```

**Résultat attendu**

- Étape 1 : `200`, `Set-Cookie` de session posé, `Access-Control-Allow-Origin: http://localhost:5173` et `Access-Control-Allow-Credentials: true`.
- Étape 2 : `200`, `user.id`, `user.name` = `"Marc"`, `user.email` = `$EMAIL`.

- [x] RM12 passé

---

#### Smoke RM5 : signout, session fermée

> ✅ **Ce qu'on vérifie :**
> - Après `POST /sign-out`, la session est fermée côté serveur : `GET /get-session` renvoie `null` même en renvoyant l'**ancien** cookie (et pas seulement parce que le client l'a effacé).
> - Pourquoi à la main : la suppression de la session est faite par Better Auth via sa route `/sign-out`, aucun code à nous.

**Préconditions** : smoke RM12 joué juste avant (le jar `$JAR` contient un cookie de session valide).

**Étapes**

1. Garder une copie de l'ancien cookie, puis se déconnecter :

```bash
cp $JAR /tmp/kom06-old-cookies.txt
curl -i -b $JAR -c $JAR -X POST "$AUTH/sign-out" \
  -H "Origin: $FRONT" -H "Content-Type: application/json" -d '{}'
```

2. Relire la session avec l'ancien cookie :

```bash
curl -i -b /tmp/kom06-old-cookies.txt "$AUTH/get-session" -H "Origin: $FRONT"
```

**Résultat attendu**

- Étape 1 : `200`, `Set-Cookie` qui expire le cookie de session (`Max-Age=0` ou date passée).
- Étape 2 : `200` avec le corps `null`.

- [x] RM5 passé

---

### 2. Valeurs refusées

| Règle | Inventaire | Ce qu'on vérifie | Scénario |
|---|---|---|---|
| RM10 | 🟠 | Le schéma Zod est bien monté devant `/sign-up/email` : email mal formé refusé en `400 VALIDATION_ERROR`, aucun compte créé | Smoke RM10 (complément du test unitaire) |
| RM11 | 🟢 | Signup sans prénom refusé en `VALIDATION_ERROR` | Aucun smoke, couvert en unitaire |
| RM20 | 🟢 | Prénom d'espaces seulement refusé comme RM11 | Aucun smoke, couvert en unitaire |

#### Smoke RM10 : email mal formé refusé par un appel direct à l'API

> ✅ **Ce qu'on vérifie :**
> - Un appel direct à `POST /sign-up/email` avec un email mal formé est refusé en `400` avec `{ code: "VALIDATION_ERROR", message }` (message en français), et aucun compte n'est créé.
> - Pourquoi à la main : la logique du schéma Zod est testée en unitaire. Reste à vérifier qu'il est bien branché **devant** le handler Better Auth, pour qu'un appel direct soit refusé avant toute création.

**Préconditions** : serveur lancé, base joignable.

**Étapes**

1. Signup avec un email mal formé :

```bash
curl -i -X POST "$AUTH/sign-up/email" \
  -H "Origin: $FRONT" -H "Content-Type: application/json" \
  -d '{"name":"Marc","email":"pas-un-email","password":"motdepasse123"}'
```

2. Vérifier en base qu'aucun compte n'existe :

```bash
psql "$DATABASE_URL" -c "SELECT count(*) FROM \"user\" WHERE email = 'pas-un-email';"
```

**Résultat attendu**

- Étape 1 : `400`, corps `{ "code": "VALIDATION_ERROR", "message": "<texte en français>" }`. Pas de `Set-Cookie`. Un corps au format Better Auth (`{ "code": "INVALID_EMAIL", "message": "Invalid email" }` en anglais) signifie que le schéma Zod n'est pas monté devant le handler ou que l'erreur n'est pas ré-emballée.
- Étape 2 : `0`.

- [x] RM10 passé

---

### 3. Unicité de l'email

| Règle | Inventaire | Ce qu'on vérifie | Scénario |
|---|---|---|---|
| RM9 | 🟠 | 2 signups avec le même email : le 2e répond `EMAIL_ALREADY_EXISTS`, jamais un 500, aucun 2e compte | Smoke RM9 (complément du test unitaire) |
| RM21 | 🟠 | L'email normalisé (trim + minuscules) est celui qui arrive à Better Auth et en base, et l'unicité en tient compte | Smoke RM21 (complément du test unitaire) |

#### Smoke RM9 : email déjà utilisé, EMAIL_ALREADY_EXISTS

> ✅ **Ce qu'on vérifie :**
> - Un 2e signup avec un email déjà pris répond `{ code: "EMAIL_ALREADY_EXISTS", message }` (message en français), pas un 500, et aucun 2e compte n'est créé.
> - Pourquoi à la main : le mapping vers `EMAIL_ALREADY_EXISTS` est testé en unitaire avec une erreur mockée, mais la forme réelle de l'erreur (code Better Auth, erreur Prisma `UNIQUE`) n'est confirmée que par un vrai appel, et c'est la contrainte `UNIQUE` réelle qui rejette le doublon.

**Préconditions** : smoke RM8 joué (le compte `$EMAIL` existe).

**Étapes**

1. Re-signup avec le même email :

```bash
curl -i -X POST "$AUTH/sign-up/email" \
  -H "Origin: $FRONT" -H "Content-Type: application/json" \
  -d "{\"name\":\"Autre\",\"email\":\"$EMAIL\",\"password\":\"autremotdepasse\"}"
```

2. Vérifier qu'il n'y a toujours qu'un compte :

```bash
psql "$DATABASE_URL" -c "SELECT count(*) FROM \"user\" WHERE email = '$EMAIL';"
```

**Résultat attendu**

- Étape 1 : un statut 4xx (pas 5xx), corps `{ "code": "EMAIL_ALREADY_EXISTS", "message": "Un compte avec cet email existe déjà" }`. Pas de `Set-Cookie`. Le contrat ne fixe pas le statut HTTP exact : noter celui obtenu. Un corps Better Auth brut (`USER_ALREADY_EXISTS…`, en anglais) ou un 500 fait échouer le scénario.
- Étape 2 : `1`.

- [x] RM9 passé

---

#### Smoke RM21 : unicité insensible à la casse et aux espaces

> ✅ **Ce qu'on vérifie :**
> - Un email saisi avec majuscules et espaces est stocké normalisé (minuscules, sans espaces autour), et un signup ultérieur avec la forme normalisée est refusé en `EMAIL_ALREADY_EXISTS`.
> - Pourquoi à la main : la normalisation est testée en unitaire dans le schéma Zod. Reste à vérifier que c'est bien l'email normalisé qui arrive à Better Auth et en base, puisque le handler Better Auth lit la requête lui-même et pas `res.locals.body`.
> - L'ordre est inversé par rapport à l'exemple du ticket (forme brute d'abord) : c'est le seul ordre qui montre aussi que l'email **stocké** est normalisé. Le refus du doublon prouve l'unicité dans les deux sens.

**Préconditions** : serveur lancé, base joignable. Email neuf : `RAW_EMAIL=" SMOKE-$(date +%s)@Kommit.TEST "` (espaces inclus), `NORM_EMAIL` = la même valeur en minuscules sans espaces (`NORM_EMAIL=$(echo $RAW_EMAIL | tr '[:upper:]' '[:lower:]' | xargs)`). `rm -f $JAR`.

**Étapes**

1. Signup avec la forme brute :

```bash
curl -i -c $JAR -X POST "$AUTH/sign-up/email" \
  -H "Origin: $FRONT" -H "Content-Type: application/json" \
  -d "{\"name\":\"Marc\",\"email\":\"$RAW_EMAIL\",\"password\":\"$PASSWORD\"}"
```

2. Lire l'email stocké :

```bash
curl -s -b $JAR "$AUTH/get-session" -H "Origin: $FRONT"
```

3. Signup avec la forme normalisée :

```bash
curl -i -X POST "$AUTH/sign-up/email" \
  -H "Origin: $FRONT" -H "Content-Type: application/json" \
  -d "{\"name\":\"Marc\",\"email\":\"$NORM_EMAIL\",\"password\":\"$PASSWORD\"}"
```

**Résultat attendu**

- Étape 1 : `200`, compte créé (si `400 VALIDATION_ERROR` : le schéma refuse les espaces au lieu de les retirer, à corriger).
- Étape 2 : `user.email` vaut exactement `$NORM_EMAIL` (minuscules, sans espaces).
- Étape 3 : 4xx, `{ "code": "EMAIL_ALREADY_EXISTS", … }`, pas de 2e compte.

- [x] RM21 passé

---

### 4. Gestion des erreurs et pannes

| Règle | Inventaire | Ce qu'on vérifie | Scénario |
|---|---|---|---|
| RM13 | 🟠 | Signin avec mauvais mot de passe puis email inconnu : les 2 répondent `INVALID_CREDENTIALS`, même réponse | Smoke RM13 (complément du test unitaire) |
| RM18, RM19 | 🟠 | Base coupée, signin : `INTERNAL_ERROR` avec message en français, jamais le corps brut de Better Auth ou Prisma | Smoke RM18/RM19 (complément du test unitaire) |
| RM2 | 🟠 | Route protégée sans cookie → 401, avec le cookie d'un signin → accès | Smoke RM2 (complément du test unitaire) |

#### Smoke RM13 : identifiants incorrects, INVALID_CREDENTIALS

> ✅ **Ce qu'on vérifie :**
> - Un signin avec un mauvais mot de passe et un signin avec un email inconnu répondent tous les 2 `{ code: "INVALID_CREDENTIALS", message }`, avec le même statut et le même message, sans dire lequel des 2 est faux.
> - Pourquoi à la main : le mapping vers `INVALID_CREDENTIALS` est testé en unitaire, mais la forme d'erreur que Better Auth renvoie vraiment n'est confirmée par aucun smoke.

**Préconditions** : smoke RM8 joué (le compte `$EMAIL` existe).

**Étapes**

1. Bon email, mauvais mot de passe :

```bash
curl -i -X POST "$AUTH/sign-in/email" \
  -H "Origin: $FRONT" -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"mauvaismotdepasse\"}"
```

2. Email inconnu :

```bash
curl -i -X POST "$AUTH/sign-in/email" \
  -H "Origin: $FRONT" -H "Content-Type: application/json" \
  -d '{"email":"inconnu-kom06@kommit.test","password":"motdepasse123"}'
```

**Résultat attendu**

- Étapes 1 et 2 : même statut 4xx (pas 5xx), même corps `{ "code": "INVALID_CREDENTIALS", "message": "<même texte en français>" }`, pas de `Set-Cookie`. Le contrat ne fixe pas le statut HTTP exact : noter celui obtenu. Un corps Better Auth brut (`INVALID_EMAIL_OR_PASSWORD`, en anglais) fait échouer le scénario.

- [x] RM13 passé

---

#### Smoke RM18, RM19 : panne, INTERNAL_ERROR distinct du métier

> ✅ **Ce qu'on vérifie :**
> - Quand la base est injoignable, un signin ressort en 5xx avec `{ code: "INTERNAL_ERROR", message }` (message en français), distinct des codes métier, et jamais avec le corps d'erreur brut de Better Auth ou de Prisma (pas de trace, pas de message Prisma en anglais).
> - Pourquoi à la main : la décision « non reconnu → `INTERNAL_ERROR` » est testée en unitaire. Reste à confirmer qu'une vraie panne passe par notre ré-emballage.

**Préconditions** : la base de dev est sur Neon, on ne l'arrête pas. On simule la panne en relançant le serveur avec une `DATABASE_URL` qui pointe vers un port fermé (refus immédiat, pas d'attente de timeout) :

```bash
DATABASE_URL="postgresql://user:pass@localhost:5999/kommit" pnpm dev
```

**Étapes**

1. Signin pendant la panne :

```bash
curl -i -X POST "$AUTH/sign-in/email" \
  -H "Origin: $FRONT" -H "Content-Type: application/json" \
  -d '{"email":"panne-kom06@kommit.test","password":"motdepasse123"}'
```

2. Relancer le serveur normalement (`pnpm dev` avec le `.env` habituel).

**Résultat attendu**

- Étape 1 : statut 5xx (500 attendu), corps `{ "code": "INTERNAL_ERROR", "message": "<texte en français>" }` et rien d'autre. Un `INVALID_CREDENTIALS` ici serait un bug grave (une panne déguisée en erreur métier). Si le serveur refuse de démarrer avec cette URL, c'est que la connexion se fait au boot : le signaler, le scénario devra alors couper la base autrement.

- [x] RM18, RM19 passé

---

#### Smoke RM2 : route protégée sans session, 401

> ✅ **Ce qu'on vérifie :**
> - Une route protégée appelée sans cookie répond `401` avec un corps au format `ApiError`, et la même route appelée avec le cookie d'un signin laisse passer.
> - Pourquoi à la main : la décision du middleware (session `null` → 401, session présente → suite) est testée en unitaire avec une lecture de session mockée. La lecture réelle du cookie par Better Auth sur une route à nous n'est couverte par aucun smoke.

**Préconditions** : smoke RM12 rejoué juste avant (`$JAR` contient un cookie de session valide). La route protégée livrée avec le ticket est `GET /me` :

```bash
PROTECTED_URL=$API/me
```

**Étapes**

1. Sans cookie :

```bash
curl -i "$PROTECTED_URL" -H "Origin: $FRONT"
```

2. Avec le cookie du signin :

```bash
curl -i -b $JAR "$PROTECTED_URL" -H "Origin: $FRONT"
```

**Résultat attendu**

- Étape 1 : `401`, corps au format `ApiError` (`{ "code": …, "message": "<texte en français>" }`). Un `404` signifie que la route n'existe pas ou que `PROTECTED_URL` est faux, pas que la protection marche. Le contrat ne définit aucun code d'erreur pour « non authentifié » : noter le `code` obtenu.
- Étape 2 : statut 2xx, la réponse normale de la route.

- [x] RM2 passé
