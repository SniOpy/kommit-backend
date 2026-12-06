import { getRequest, setResponse } from 'better-call/node'
import type { Request, Response } from 'express'
import { env } from '@/config/env.js'
import { auth } from '@/repositories/authClient.js'
import { statusFor, toApiError } from '@/services/auth/authErrors/authErrors.js'

// On n'utilise pas toNodeHandler : il écrit la réponse de Better Auth lui-même, alors qu'on
// doit ré-emballer ses erreurs en ApiError avant de répondre.
export async function handleAuth(req: Request, res: Response) {
  const response = await auth.handler(getRequest({ request: req, base: env.betterAuthUrl }))

  if (response.ok) {
    await setResponse(res, response)
    return
  }

  const body: unknown = await response.json().catch(() => null)
  const apiError = toApiError({ status: response.status, body })
  res.status(statusFor(apiError, response.status)).json(apiError)
}
