import type { ErrorRequestHandler } from 'express'
import { INTERNAL_ERROR } from '@/services/errors/internalError.js'

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  console.error(error)
  res.status(500).json(INTERNAL_ERROR)
}
