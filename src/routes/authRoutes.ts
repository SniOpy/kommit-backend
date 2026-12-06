import { Router } from 'express'
import { handleAuth } from '@/controllers/authController.js'
import { validateBody } from '@/middlewares/validateBody.js'
import { validateSignUpBody } from '@/services/auth/authValidation/authValidation.js'

export const authRoutes = Router()

authRoutes.post('/sign-up/email', validateBody(validateSignUpBody), handleAuth)
authRoutes.all('/*splat', handleAuth)
