import { packageInfo } from '@/config/packageInfo.js'

type Endpoint = {
  method: string
  path: string
  description: string
}

type ApiInfo = {
  name: string
  version: string
  endpoints: Endpoint[]
}

// À compléter à chaque nouvelle route exposée.
const endpoints: Endpoint[] = [
  { method: 'GET', path: '/', description: "Informations sur l'API et liste des endpoints" },
  { method: 'GET', path: '/health', description: 'État du process (status, uptime, timestamp)' },
  { method: 'GET', path: '/db-health', description: 'État de la base de données (status, latence), 503 si injoignable' },
]

export function getApiInfo(): ApiInfo {
  return {
    name: packageInfo.name,
    version: packageInfo.version,
    endpoints,
  }
}
