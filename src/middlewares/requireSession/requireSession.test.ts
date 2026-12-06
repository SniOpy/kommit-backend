import type { Request, Response } from 'express'
import { describe, expect, it, vi } from 'vitest'
import { requireSession } from '@/middlewares/requireSession/requireSession.js'
import type { SessionReader } from '@/services/auth/authSession.js'

const sessionCookie = 'better-auth.session_token=abc123'
const connectedUser = { id: 'user-1', name: 'Marc', email: 'marc@x.com' }

// Sans cookie, `auth.api.getSession` renvoie `null` (relevé sur better-auth 1.7.29).
const readSessionFromCookie: SessionReader = async ({ headers }) =>
  headers.get('cookie') === sessionCookie ? { user: connectedUser } : null

function createFakeRequest(headers: Record<string, string>): Request {
  return { headers } as unknown as Request
}

function createFakeResponse() {
  const response = {
    statusCode: 200,
    body: undefined as unknown,
    locals: {},
    status(code: number) {
      response.statusCode = code
      return response
    },
    json(body: unknown) {
      response.body = body
      return response
    },
  }
  return response
}

describe('requireSession', () => {
  describe('4. Gestion des erreurs et pannes', () => {
    describe('RM2 : route protégée sans session, 401', () => {
      it("répond 401 sans atteindre le handler quand la requête arrive sans cookie de session", async () => {
        const requestWithoutCookie = createFakeRequest({})
        const response = createFakeResponse()
        const next = vi.fn<() => void>()

        await requireSession(readSessionFromCookie)(requestWithoutCookie, response as unknown as Response, next)

        expect(response.statusCode).toBe(401)
        expect(next).not.toHaveBeenCalled()
      })

      it("répond 401 avec un corps au format ApiError", async () => {
        const requestWithoutCookie = createFakeRequest({})
        const response = createFakeResponse()
        const next = vi.fn<() => void>()

        await requireSession(readSessionFromCookie)(requestWithoutCookie, response as unknown as Response, next)

        expect(response.body).toEqual({ code: expect.any(String), message: expect.any(String) })
      })

      it('répond 401 quand le cookie ne correspond à aucune session', async () => {
        const requestWithUnknownCookie = createFakeRequest({ cookie: 'better-auth.session_token=expired' })
        const response = createFakeResponse()
        const next = vi.fn<() => void>()

        await requireSession(readSessionFromCookie)(requestWithUnknownCookie, response as unknown as Response, next)

        expect(response.statusCode).toBe(401)
        expect(next).not.toHaveBeenCalled()
      })

      it('laisse passer vers le handler une requête qui porte le cookie de session', async () => {
        const requestWithSessionCookie = createFakeRequest({ cookie: sessionCookie })
        const response = createFakeResponse()
        const next = vi.fn<() => void>()

        await requireSession(readSessionFromCookie)(requestWithSessionCookie, response as unknown as Response, next)

        expect(next).toHaveBeenCalledWith()
        expect(response.statusCode).not.toBe(401)
      })
    })
  })
})
