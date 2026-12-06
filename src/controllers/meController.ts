import type { Request, Response } from 'express'
import type { SessionUser } from '@/types/apiContract.js'

export function getMe(_req: Request, res: Response<SessionUser>) {
  const { id, name, email } = res.locals.user as SessionUser
  res.json({ id, name, email })
}
