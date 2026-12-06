import { describe, expect, it } from 'vitest'
import { toApiError } from '@/services/auth/authErrors/authErrors.js'

// Formes relevées en sondant better-auth 1.7.29 (handler réel, adapter mémoire) :
// le corps d'erreur est `{ message, code }`, et une panne de base sort en 500 sans corps.

describe('toApiError', () => {
  describe("3. Unicité de l'email", () => {
    describe('RM9 : email déjà utilisé, EMAIL_ALREADY_EXISTS', () => {
      it('convertit le refus de Better Auth pour un email déjà pris en EMAIL_ALREADY_EXISTS, message en français', () => {
        const emailTakenFailure = {
          status: 422,
          body: { message: 'User already exists. Use another email.', code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL' },
        }

        const apiError = toApiError(emailTakenFailure)

        expect(apiError).toEqual({ code: 'EMAIL_ALREADY_EXISTS', message: 'Un compte avec cet email existe déjà' })
      })
    })
  })

  describe('4. Gestion des erreurs et pannes', () => {
    describe('RM13 : identifiants incorrects, INVALID_CREDENTIALS', () => {
      it('convertit le refus de Better Auth au signin en INVALID_CREDENTIALS', () => {
        const wrongCredentialsFailure = {
          status: 401,
          body: { message: 'Invalid email or password', code: 'INVALID_EMAIL_OR_PASSWORD' },
        }

        const apiError = toApiError(wrongCredentialsFailure)

        expect(apiError.code).toBe('INVALID_CREDENTIALS')
      })

      it("ne renvoie pas le message anglais de Better Auth", () => {
        const betterAuthMessage = 'Invalid email or password'
        const wrongCredentialsFailure = {
          status: 401,
          body: { message: betterAuthMessage, code: 'INVALID_EMAIL_OR_PASSWORD' },
        }

        const apiError = toApiError(wrongCredentialsFailure)

        expect(apiError.message).not.toBe('')
        expect(apiError.message).not.toBe(betterAuthMessage)
      })
    })

    describe('RM18, RM19 : panne, INTERNAL_ERROR distinct du métier', () => {
      it('convertit un 500 sans corps (base injoignable) en INTERNAL_ERROR', () => {
        const outageFailure = { status: 500, body: null }

        const apiError = toApiError(outageFailure)

        expect(apiError.code).toBe('INTERNAL_ERROR')
        expect(apiError.message).not.toBe('')
      })

      it('convertit un 503 en INTERNAL_ERROR', () => {
        const unavailableFailure = { status: 503, body: null }

        const apiError = toApiError(unavailableFailure)

        expect(apiError.code).toBe('INTERNAL_ERROR')
      })

      it("ne laisse jamais passer le message brut d'une panne", () => {
        const rawOutageMessage = 'connect ECONNREFUSED 127.0.0.1:5432'
        const outageFailureWithRawMessage = { status: 500, body: { message: rawOutageMessage } }

        const apiError = toApiError(outageFailureWithRawMessage)

        expect(apiError.code).toBe('INTERNAL_ERROR')
        expect(apiError.message).not.toContain(rawOutageMessage)
      })

      it('convertit un code Better Auth non reconnu en INTERNAL_ERROR, jamais brut', () => {
        const unknownCodeFailure = { status: 400, body: { message: 'Something odd', code: 'SOME_UNKNOWN_CODE' } }

        const apiError = toApiError(unknownCodeFailure)

        expect(apiError.code).toBe('INTERNAL_ERROR')
        expect(apiError.message).not.toBe('Something odd')
      })

      it.each([
        ['une chaîne', 'Internal Server Error'],
        ['un objet sans code', {}],
        ['un code non textuel', { code: 42 }],
      ])('convertit un corps qui est %s en INTERNAL_ERROR', (_label, unexpectedBody) => {
        const unexpectedFailure = { status: 500, body: unexpectedBody }

        const apiError = toApiError(unexpectedFailure)

        expect(apiError.code).toBe('INTERNAL_ERROR')
      })
    })
  })
})
