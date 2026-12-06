function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Variable d'environnement manquante : ${name}`)
  return value
}

export const env = {
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: requireEnv('DATABASE_URL'),
  betterAuthSecret: requireEnv('BETTER_AUTH_SECRET'),
  betterAuthUrl: requireEnv('BETTER_AUTH_URL'),
}
