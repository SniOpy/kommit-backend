import { z } from 'zod'
import type { ApiError } from '@/types/apiContract.js'

export const MIN_PASSWORD_LENGTH = 8

const signUpSchema = z.object({
  name: z.string().trim().min(1, 'Le prénom est obligatoire.'),
  email: z.string().trim().toLowerCase().pipe(z.email("L'adresse email n'est pas valide.")),
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH, `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`),
})

export type SignUpBody = z.infer<typeof signUpSchema>

export type SignUpValidation =
  | { success: true; data: SignUpBody }
  | { success: false; error: ApiError }

const INVALID_BODY_MESSAGE = 'Le prénom, l’email et le mot de passe sont obligatoires.'

export function validateSignUpBody(body: unknown): SignUpValidation {
  const parsed = signUpSchema.safeParse(body)
  if (parsed.success) return { success: true, data: parsed.data }

  // Un champ absent ou du mauvais type donne le message générique ; une valeur refusée, le sien.
  const issue = parsed.error.issues.find((candidate) => candidate.code !== 'invalid_type')
  return {
    success: false,
    error: { code: 'VALIDATION_ERROR', message: issue?.message ?? INVALID_BODY_MESSAGE },
  }
}
