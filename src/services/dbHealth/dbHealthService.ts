// Port : ce dont le service a besoin pour interroger la base.
export interface DbHealthRepository {
  ping(): Promise<void>
}

export type DbHealth =
  | { status: 'ok'; latencyMs: number }
  | { status: 'unreachable' }

export async function checkDbHealth(repository: DbHealthRepository): Promise<DbHealth> {
  const start = performance.now()
  try {
    await repository.ping()
  } catch {
    return { status: 'unreachable' }
  }
  return { status: 'ok', latencyMs: Math.round(performance.now() - start) }
}
