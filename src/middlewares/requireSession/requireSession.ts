import type { RequestHandler } from 'express'
import type { SessionUser } from '@/types/apiContract.js'

// Port : même forme que `auth.api.getSession({ headers })` de Better Auth, `null` sans session valide.
export type SessionReader = (input: { headers: Headers }) => Promise<{ user: SessionUser } | null>

export function requireSession(_getSession: SessionReader): RequestHandler {
  return (_req, _res, _next) => {}
}
