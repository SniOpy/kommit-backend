import type { ApiError } from '@/types/apiContract.js'

export const INTERNAL_ERROR: ApiError = {
  code: 'INTERNAL_ERROR',
  message: 'Une erreur est survenue de notre côté. Réessaie dans un instant.',
}
