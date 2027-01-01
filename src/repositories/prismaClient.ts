import { PrismaPg } from '@prisma/adapter-pg'
import { env } from '@/config/env.js'
import { PrismaClient } from '@/repositories/generated/prisma/client.js'

// 15 s laissent à Neon le temps de sortir de veille ; sans délai max, /db-health attendrait indéfiniment.
const adapter = new PrismaPg({ connectionString: env.databaseUrl, connectionTimeoutMillis: 15000 })

export const prisma = new PrismaClient({ adapter })
