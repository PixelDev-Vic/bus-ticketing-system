import 'dotenv/config'
import express from 'express'
import authRoutes from './routes/auth.js'
import tripRoutes from './routes/trips.js'
import bookingRoutes from './routes/bookings.js'
import adminRoutes from './routes/admin.js'
import conductorRoutes from './routes/conductor.js'
import { runExpiry } from './rules.js'

const app = express()
app.use(express.json({ limit: '100kb' }))

// Timed rules (seat hold timer, unpaid reservations) are checked before each request.
app.use('/api', async (_req, _res, next) => {
  await runExpiry()
  next()
})

app.get('/api/health', (_req, res) => res.json({ ok: true }))
app.use('/api/auth', authRoutes)
app.use('/api/trips', tripRoutes)
app.use('/api/bookings', bookingRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/conductor', conductorRoutes)

app.use('/api', (_req, res) => res.status(404).json({ message: 'Not found.' }))

// Errors → { message, fields }
app.use((err, _req, res, _next) => {
  const status = err.status || 500
  if (status >= 500) console.error(err)
  res.status(status).json({
    message: status >= 500 ? 'Something went wrong on the server. Please try again.' : err.message,
    fields: err.fields,
  })
})

export default app
