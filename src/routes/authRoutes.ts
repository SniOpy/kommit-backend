import { Router } from 'express'
import { handleAuth } from '@/controllers/authController.js'
import { validateBody } from '@/middlewares/validateBody.js'
import { validateSignInBody, validateSignUpBody } from '@/services/auth/authValidation/authValidation.js'

export const authRoutes = Router()

authRoutes.post('/sign-up/email', validateBody(validateSignUpBody), handleAuth)
// Seules les routes que le front utilise sont exposées : les autres routes de Better Auth
// (update-user, change-email…) contourneraient la validation du prénom et de l'email.
authRoutes.post('/sign-in/email', validateBody(validateSignInBody), handleAuth)
authRoutes.post('/sign-out', handleAuth)
authRoutes.get('/get-session', handleAuth)
