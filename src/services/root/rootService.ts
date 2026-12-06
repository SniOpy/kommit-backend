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
  { method: 'POST', path: '/api/auth/sign-up/email', description: 'Inscription (prénom, email, mot de passe), pose le cookie de session' },
  { method: 'POST', path: '/api/auth/sign-in/email', description: 'Connexion (email, mot de passe), pose le cookie de session' },
  { method: 'POST', path: '/api/auth/sign-out', description: 'Déconnexion, invalide la session' },
  { method: 'GET', path: '/api/auth/get-session', description: 'Session courante, null si non connecté' },
  { method: 'GET', path: '/me', description: "Utilisateur connecté (id, prénom, email), 401 sans session" },
]

export function getApiInfo(): ApiInfo {
  return {
    name: packageInfo.name,
    version: packageInfo.version,
    endpoints,
  }
}
