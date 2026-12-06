# kommit-backend

API REST de Kommit, en Node.js, Express, TypeScript et Prisma (PostgreSQL).

## Arborescence

Cette arborescence doit rester fidèle au repo : à chaque ajout, suppression ou déplacement de fichier ou de dossier, la mettre à jour dans le même commit.

```
kommit-backend/
├── .claude/              # config Claude Code du projet (CLAUDE.md, rules, skills, agents, hooks)
├── docs/                 # documentation du workflow (tickets, stratégie de test)
├── testing/              # inventaires et scénarios de test des tickets
├── prisma/
│   ├── migrations/       # migrations SQL générées par Prisma
│   └── schema.prisma     # schéma de la base de données
├── src/
│   ├── index.ts          # démarrage du serveur
│   ├── app.ts            # assemblage de l'app Express
│   ├── config/           # configuration (env, CORS, infos du package)
│   ├── middlewares/      # middlewares Express (session, erreurs…)
│   ├── routes/           # déclaration des routes
│   ├── controllers/      # handlers : lire la requête, appeler un service, répondre
│   ├── services/         # logique métier
│   ├── repositories/     # accès aux données (Prisma)
│   └── types/            # types partagés (contrat d'API avec le front)
├── .env.example          # variables d'environnement à recopier dans .env
├── eslint.config.js      # config ESLint (imports via @/)
├── package.json
├── prisma.config.ts      # config de la CLI Prisma
├── tsconfig.json
└── vitest.config.ts      # config de Vitest (alias @/)
```
