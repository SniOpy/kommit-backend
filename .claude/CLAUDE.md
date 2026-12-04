# kommit-backend

API de Kommit : NodeJS, Express, TypeScript, Prisma et PostgreSQL. Le frontend vit dans un repo séparé, `kommit-frontend`.

## Arborescence

```
kommit-backend/
├── .claude/
│   ├── CLAUDE.md          # ce fichier
│   ├── rules/             # règles du projet (architecture, fichiers, imports, pnpm, tests…)
│   └── skills/            # skills du projet
├── src/
│   ├── index.ts           # démarrage du serveur
│   ├── app.ts             # assemblage de l'app Express
│   ├── config/            # configuration (variables d'environnement…)
│   ├── middlewares/       # middlewares Express
│   ├── routes/            # déclaration des routes
│   ├── controllers/       # handlers : lire la requête, appeler un service, répondre
│   ├── services/          # logique métier
│   └── repositories/      # accès aux données (Prisma)
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
└── tsconfig.json
```

Le détail de chaque couche est dans `.claude/rules/architecture-backend.md`.
