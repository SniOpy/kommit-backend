import type { CorsOptions } from 'cors'

// Ports du serveur de dev Vite (5173 par défaut, puis les suivants s'il est déjà pris).
export const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  'http://localhost:5176',
]

export const corsOptions: CorsOptions = {
  origin: allowedOrigins,
  credentials: true,
}
