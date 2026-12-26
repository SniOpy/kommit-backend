import { z } from 'zod'
import type { ApiError } from '@/types/apiContract.js'

export const MIN_PASSWORD_LENGTH = 8
export const MAX_PASSWORD_LENGTH = 128

const emailField = z.string().trim().toLowerCase().pipe(z.email("L'adresse email n'est pas valide."))

const signUpSchema = z.object({
  name: z.string().trim().min(1, 'Le prénom est obligatoire.'),
  email: emailField,
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH, `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`)
    .max(MAX_PASSWORD_LENGTH, `Le mot de passe ne doit pas dépasser ${MAX_PASSWORD_LENGTH} caractères.`),
})

export type SignUpBody = z.infer<typeof signUpSchema>

export type SignUpValidation =
  | { success: true; data: SignUpBody }
  | { success: false; error: ApiError }

// Les autres champs (rememberMe, callbackURL) passent tels quels à Better Auth.
const signInSchema = z.looseObject({
  email: emailField,
  password: z.string().min(1, 'Le mot de passe est obligatoire.'),
})

export type SignInBody = z.infer<typeof signInSchema>

export type SignInValidation =
  | { success: true; data: SignInBody }
  | { success: false; error: ApiError }

function toValidationError(error: z.ZodError, invalidBodyMessage: string): ApiError {
  // Un champ absent ou du mauvais type donne le message générique ; une valeur refusée, le sien.
  const issue = error.issues.find((candidate) => candidate.code !== 'invalid_type')
  // Un email refusé a son propre code : le front le route sous le champ email.
  const code = issue?.path[0] === 'email' ? 'INVALID_EMAIL' : 'VALIDATION_ERROR'
  return { code, message: issue?.message ?? invalidBodyMessage }
}

export function validateSignUpBody(body: unknown): SignUpValidation {
  const parsed = signUpSchema.safeParse(body)
  if (parsed.success) return { success: true, data: parsed.data }
  return {
    success: false,
    error: toValidationError(parsed.error, 'Le prénom, l’email et le mot de passe sont obligatoires.'),
  }
}

export function validateSignInBody(body: unknown): SignInValidation {
  const parsed = signInSchema.safeParse(body)
  if (parsed.success) return { success: true, data: parsed.data }
  return { success: false, error: toValidationError(parsed.error, 'L’email et le mot de passe sont obligatoires.') }
}
