import type { ApiError } from '@/types/apiContract.js'

export type SignUpBody = {
  name: string
  email: string
  password: string
}

export type SignUpValidation =
  | { success: true; data: SignUpBody }
  | { success: false; error: ApiError }

export function validateSignUpBody(_body: unknown): SignUpValidation {
  return { success: true, data: { name: '', email: '', password: '' } }
}
