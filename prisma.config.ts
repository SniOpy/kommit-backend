import { existsSync } from 'node:fs'
import { defineConfig } from 'prisma/config'

// La CLI Prisma ne charge pas le .env seule. Node 24 le fait sans dotenv.
if (existsSync('.env')) process.loadEnvFile('.env')

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
})
