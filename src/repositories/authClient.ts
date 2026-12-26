import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { env } from '@/config/env.js'
import { prisma } from '@/repositories/prismaClient.js'
import type { SessionReader } from '@/services/auth/authSession.js'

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
  trustedOrigins: env.allowedOrigins,
  // Sans `rateLimit`, Better Auth limite sign-in et sign-up à 3 requêtes / 10 s en production.
  ...(env.isAuthRateLimitDisabled ? { rateLimit: { enabled: false } } : {}),
  advanced: {
    // Frontend et backend sont sur 2 domaines : sans SameSite=None, le navigateur
    // n'envoie pas le cookie de session. Seulement en https, localhost reste en Lax.
    defaultCookieAttributes: env.betterAuthUrl.startsWith('https://')
      ? { sameSite: 'none', secure: true }
      : {},
  },
})

export const readSession: SessionReader = (input) => auth.api.getSession(input)
