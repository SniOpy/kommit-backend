function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Variable d'environnement manquante : ${name}`)
  return value
}

// Ports du serveur de dev Vite (5173 par défaut, puis les suivants s'il est déjà pris).
const defaultAllowedOrigins =
  'http://localhost:5173,http://localhost:5174,http://localhost:5175,http://localhost:5176'

export const env = {
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: requireEnv('DATABASE_URL'),
  betterAuthSecret: requireEnv('BETTER_AUTH_SECRET'),
  betterAuthUrl: requireEnv('BETTER_AUTH_URL'),
  allowedOrigins: (process.env.ALLOWED_ORIGINS ?? defaultAllowedOrigins)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  // Seul "false" la coupe : une faute de frappe ne doit pas ouvrir la PROD.
  isAuthRateLimitDisabled: process.env.AUTH_RATE_LIMIT_ENABLED === 'false',
}
