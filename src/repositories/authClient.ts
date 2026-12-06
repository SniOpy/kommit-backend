import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { allowedOrigins } from '@/config/cors.js'
import { env } from '@/config/env.js'
import type { SessionReader } from '@/middlewares/requireSession/requireSession.js'
import { prisma } from '@/repositories/prismaClient.js'

export const auth = betterAuth({
  secret: env.betterAuthSecret,
  baseURL: env.betterAuthUrl,
  database: prismaAdapter(prisma, { provider: 'postgresql' }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    // Le défaut de Better Auth est 128 : le ticket veut « sans maximum ».
    maxPasswordLength: Number.MAX_SAFE_INTEGER,
  },
  trustedOrigins: allowedOrigins,
})

export const readSession: SessionReader = (input) => auth.api.getSession(input)
