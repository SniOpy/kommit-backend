import { app } from '@/app.js'
import { env } from '@/config/env.js'

app.listen(env.port, () => {
  console.log(`kommit-backend écoute sur http://localhost:${env.port}`)
})
