type ProcessHealth = {
  status: 'ok'
  uptime: number
  timestamp: string
}

// Ne teste pas la base de données : c'est le rôle de /db-health.
export function getProcessHealth(): ProcessHealth {
  return {
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  }
}
