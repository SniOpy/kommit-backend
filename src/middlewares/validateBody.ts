import type { RequestHandler } from 'express'
import type { ApiError } from '@/types/apiContract.js'

export type BodyValidator<T> = (body: unknown) => { success: true; data: T } | { success: false; error: ApiError }

export function validateBody<T>(validate: BodyValidator<T>): RequestHandler {
  return (req, res, next) => {
    const validation = validate(req.body)
    if (!validation.success) {
      res.status(400).json(validation.error)
      return
    }
    res.locals.body = validation.data
    // Vérifié dans better-call 1.4.6 (adapters/node/request.mjs) : quand express.json() a déjà
    // lu le flux, Better Auth reconstruit sa requête depuis req.body. On y remet donc les données
    // normalisées, sinon l'email en majuscules arriverait tel quel à Better Auth (RM21).
    req.body = validation.data
    next()
  }
}
