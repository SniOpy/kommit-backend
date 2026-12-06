import cors from 'cors'
import express from 'express'
import { corsOptions } from '@/config/cors.js'
import { errorHandler } from '@/middlewares/errorHandler.js'
import { routes } from '@/routes/index.js'

export const app = express()

app.use(cors(corsOptions))
app.use(express.json())
app.use(routes)
app.use(errorHandler)
