import type { RequestHandler } from 'express'
import type { ApiError, SessionUser } from '@/types/apiContract.js'

// Port : même forme que `auth.api.getSession({ headers })` de Better Auth, `null` sans session valide.
export type SessionReader = (input: { headers: Headers }) => Promise<{ user: SessionUser } | null>

const UNAUTHORIZED: ApiError = {
  code: 'UNAUTHORIZED',
  message: 'Tu dois être connecté pour accéder à cette page.',
}

function toWebHeaders(nodeHeaders: Record<string, string | string[] | undefined>): Headers {
  const headers = new Headers()
  for (const [name, value] of Object.entries(nodeHeaders)) {
    if (Array.isArray(value)) value.forEach((item) => headers.append(name, item))
    else if (value !== undefined) headers.set(name, value)
  }
  return headers
}

export function requireSession(getSession: SessionReader): RequestHandler {
  return async (req, res, next) => {
    const session = await getSession({ headers: toWebHeaders(req.headers) })
    if (!session) {
      res.status(401).json(UNAUTHORIZED)
      return
    }
    res.locals.user = session.user
    next()
  }
}
