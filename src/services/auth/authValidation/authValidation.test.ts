import { describe, expect, it } from 'vitest'
import { validateSignInBody, validateSignUpBody } from '@/services/auth/authValidation/authValidation.js'

const validSignUpBody = {
  name: 'Marc',
  email: 'marc@x.com',
  password: 'motdepasse',
}

describe('validateSignUpBody', () => {
  describe('2. Valeurs refusées', () => {
    describe('RM10 : email mal formé ou mot de passe court, refusé', () => {
      it.each([
        ['sans arobase', 'marc.x.com'],
        ['sans domaine', 'marc@'],
        ['sans partie locale', '@x.com'],
        ['vide', ''],
      ])('refuse un email %s avec INVALID_EMAIL', (_label, malformedEmail) => {
        const bodyWithMalformedEmail = { ...validSignUpBody, email: malformedEmail }

        const validation = validateSignUpBody(bodyWithMalformedEmail)

        expect(validation).toMatchObject({ success: false, error: { code: 'INVALID_EMAIL' } })
      })

      it("refuse un signup sans email avec VALIDATION_ERROR", () => {
        const { email: _email, ...bodyWithoutEmail } = validSignUpBody

        const validation = validateSignUpBody(bodyWithoutEmail)

        expect(validation).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } })
      })

      it('refuse un mot de passe de 7 caractères avec VALIDATION_ERROR', () => {
        const sevenCharPassword = 'a'.repeat(7)
        const bodyWithShortPassword = { ...validSignUpBody, password: sevenCharPassword }

        const validation = validateSignUpBody(bodyWithShortPassword)

        expect(validation).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } })
      })

      it('annonce le minimum de 8 caractères dans le message du refus pour mot de passe court', () => {
        const bodyWithShortPassword = { ...validSignUpBody, password: 'court' }

        const validation = validateSignUpBody(bodyWithShortPassword)

        expect(validation).toMatchObject({ success: false, error: { message: expect.stringContaining('8') } })
      })

      it('refuse un signup sans mot de passe avec VALIDATION_ERROR', () => {
        const { password: _password, ...bodyWithoutPassword } = validSignUpBody

        const validation = validateSignUpBody(bodyWithoutPassword)

        expect(validation).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } })
      })

      it('accepte un mot de passe de exactement 8 caractères', () => {
        const eightCharPassword = 'a'.repeat(8)
        const bodyWithEightCharPassword = { ...validSignUpBody, password: eightCharPassword }

        const validation = validateSignUpBody(bodyWithEightCharPassword)

        expect(validation).toEqual({ success: true, data: bodyWithEightCharPassword })
      })

      it('accepte un mot de passe de exactement 128 caractères', () => {
        const longestPassword = 'a'.repeat(128)
        const bodyWithLongestPassword = { ...validSignUpBody, password: longestPassword }

        const validation = validateSignUpBody(bodyWithLongestPassword)

        expect(validation).toEqual({ success: true, data: bodyWithLongestPassword })
      })

      it('refuse un mot de passe de 129 caractères avec VALIDATION_ERROR', () => {
        const bodyWithTooLongPassword = { ...validSignUpBody, password: 'a'.repeat(129) }

        const validation = validateSignUpBody(bodyWithTooLongPassword)

        expect(validation).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } })
      })
    })

    describe('RM11 : signup sans prénom, refusé', () => {
      it('refuse un signup sans prénom avec VALIDATION_ERROR', () => {
        const { name: _name, ...bodyWithoutName } = validSignUpBody

        const validation = validateSignUpBody(bodyWithoutName)

        expect(validation).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } })
      })

      it('refuse un prénom vide avec VALIDATION_ERROR', () => {
        const bodyWithEmptyName = { ...validSignUpBody, name: '' }

        const validation = validateSignUpBody(bodyWithEmptyName)

        expect(validation).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } })
      })
    })

    describe("RM20 : prénom d'espaces seulement, refusé", () => {
      it("refuse un prénom composé uniquement d'espaces avec VALIDATION_ERROR, comme RM11", () => {
        const bodyWithBlankName = { ...validSignUpBody, name: '   ' }

        const validation = validateSignUpBody(bodyWithBlankName)

        expect(validation).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } })
      })

      it('retire les espaces autour du prénom', () => {
        const bodyWithPaddedName = { ...validSignUpBody, name: '  Marc  ' }

        const validation = validateSignUpBody(bodyWithPaddedName)

        expect(validation).toEqual({ success: true, data: { ...validSignUpBody, name: 'Marc' } })
      })
    })
  })

  describe("3. Unicité de l'email", () => {
    describe('RM21 : email normalisé (trim + minuscules) avant stockage et contrôle d’unicité', () => {
      it('normalise ` MARC@x.com ` en `marc@x.com`', () => {
        const bodyWithPaddedUppercaseEmail = { ...validSignUpBody, email: ' MARC@x.com ' }

        const validation = validateSignUpBody(bodyWithPaddedUppercaseEmail)

        expect(validation).toEqual({ success: true, data: { ...validSignUpBody, email: 'marc@x.com' } })
      })

      it('met en minuscules un email en casse mixte', () => {
        const bodyWithMixedCaseEmail = { ...validSignUpBody, email: 'Marc@X.Com' }

        const validation = validateSignUpBody(bodyWithMixedCaseEmail)

        expect(validation).toEqual({ success: true, data: { ...validSignUpBody, email: 'marc@x.com' } })
      })
    })
  })

  describe('Cas limites', () => {
    it('accepte un signup valide et renvoie prénom, email et mot de passe', () => {
      const validation = validateSignUpBody(validSignUpBody)

      expect(validation).toEqual({ success: true, data: validSignUpBody })
    })

    it.each([
      ['null', null],
      ['une chaîne', 'marc@x.com'],
      ['un objet vide', {}],
    ])('refuse un corps qui vaut %s avec VALIDATION_ERROR', (_label, invalidBody) => {
      const validation = validateSignUpBody(invalidBody)

      expect(validation).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } })
    })
  })
})

describe('validateSignInBody', () => {
  const validSignInBody = { email: 'marc@x.com', password: 'motdepasse123' }

  it('normalise ` MARC@x.com ` en `marc@x.com`, comme au signup', () => {
    const bodyWithPaddedUppercaseEmail = { ...validSignInBody, email: ' MARC@x.com ' }

    const validation = validateSignInBody(bodyWithPaddedUppercaseEmail)

    expect(validation).toEqual({ success: true, data: validSignInBody })
  })

  it('laisse passer les champs en plus, comme rememberMe', () => {
    const bodyWithRememberMe = { ...validSignInBody, rememberMe: false }

    const validation = validateSignInBody(bodyWithRememberMe)

    expect(validation).toEqual({ success: true, data: bodyWithRememberMe })
  })

  it.each([
    ['sans mot de passe', { email: 'marc@x.com' }],
    ['avec un mot de passe vide', { ...validSignInBody, password: '' }],
    ['qui vaut null', null],
  ])('refuse un corps %s avec VALIDATION_ERROR', (_label, invalidBody) => {
    const validation = validateSignInBody(invalidBody)

    expect(validation).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } })
  })

  it.each([
    ['mal formé', 'pas-un-email'],
    ['vide', ''],
  ])('refuse un email %s avec INVALID_EMAIL', (_label, invalidEmail) => {
    const bodyWithInvalidEmail = { ...validSignInBody, email: invalidEmail }

    const validation = validateSignInBody(bodyWithInvalidEmail)

    expect(validation).toMatchObject({ success: false, error: { code: 'INVALID_EMAIL' } })
  })
})
