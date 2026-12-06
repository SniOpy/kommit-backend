import type { ErrorRequestHandler } from 'express'
import type { ApiError } from '@/types/apiContract.js'

const INTERNAL_ERROR: ApiError = {
  code: 'INTERNAL_ERROR',
  message: 'Une erreur est survenue de notre côté. Réessaie dans un instant.',
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  console.error(error)
  res.status(500).json(INTERNAL_ERROR)
}
