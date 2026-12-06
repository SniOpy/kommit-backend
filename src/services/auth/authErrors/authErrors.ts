import type { ApiError } from '@/types/apiContract.js'

// Réponse en échec écrite par Better Auth : statut HTTP + corps JSON parsé (null si corps vide).
export type AuthFailure = {
  status: number
  body: unknown
}

const INTERNAL_ERROR: ApiError = {
  code: 'INTERNAL_ERROR',
  message: 'Une erreur est survenue de notre côté. Réessaie dans un instant.',
}

const VALIDATION_ERROR: ApiError = {
  code: 'VALIDATION_ERROR',
  message: 'Les informations saisies ne sont pas valides.',
}

// FAILED_TO_CREATE_USER n'y figure pas : Better Auth le renvoie aussi bien pour un doublon
// simultané que pour une vraie panne de base, il tombe donc en INTERNAL_ERROR.
const apiErrorByBetterAuthCode: Record<string, ApiError> = {
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: {
    code: 'EMAIL_ALREADY_EXISTS',
    message: 'Un compte avec cet email existe déjà',
  },
  INVALID_EMAIL_OR_PASSWORD: {
    code: 'INVALID_CREDENTIALS',
    message: 'Email ou mot de passe incorrect.',
  },
  PASSWORD_TOO_SHORT: VALIDATION_ERROR,
  PASSWORD_TOO_LONG: VALIDATION_ERROR,
  INVALID_EMAIL: VALIDATION_ERROR,
  VALIDATION_ERROR: VALIDATION_ERROR,
}

function readBetterAuthCode(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null || !('code' in body)) return undefined
  return typeof body.code === 'string' ? body.code : undefined
}

export function toApiError(failure: AuthFailure): ApiError {
  if (failure.status >= 500) return INTERNAL_ERROR

  const betterAuthCode = readBetterAuthCode(failure.body)
  return (betterAuthCode && apiErrorByBetterAuthCode[betterAuthCode]) || INTERNAL_ERROR
}

export function statusFor(apiError: ApiError, betterAuthStatus: number): number {
  return apiError.code === 'INTERNAL_ERROR' ? 500 : betterAuthStatus
}
