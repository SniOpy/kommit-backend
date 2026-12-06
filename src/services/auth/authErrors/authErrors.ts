import type { ApiError } from '@/types/apiContract.js'

// Réponse en échec écrite par Better Auth : statut HTTP + corps JSON parsé (null si corps vide).
export type AuthFailure = {
  status: number
  body: unknown
}

export function toApiError(_failure: AuthFailure): ApiError {
  return { code: 'VALIDATION_ERROR', message: '' }
}
