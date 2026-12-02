// Figure B. Login and Authentication
import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { query } from '../db.js'
import { signToken, requireRole } from '../auth.js'
import { HttpError, LOGIN_MAX_TRIES, LOCK_MINUTES } from '../rules.js'
import { validateAccount } from '../validate.js'

const router = Router()

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, mobile: u.mobile, role: u.role })

// (R) Register: name, email, mobile no., password → passenger account
router.post('/register', async (req, res) => {
  const { data, fields } = validateAccount(req.body)
  if (fields) throw new HttpError(400, 'Please fix the highlighted fields.', fields)

  const used = await query('SELECT 1 FROM users WHERE email = $1', [data.email])
  if (used.rows.length) {
    throw new HttpError(409, 'Please fix the highlighted fields.', { email: 'This email is already registered.' })
  }
  const hash = await bcrypt.hash(data.password, 10)
  await query(`INSERT INTO users (name, email, mobile, password_hash, role) VALUES ($1, $2, $3, $4, 'passenger')`, [
    data.name,
    data.email,
    data.mobile,
    hash,
  ])
  res.status(201).json({ message: 'Account created. You can log in now.' })
})

// (2)–(4) Check login, lock after 5 failed tries, start session
router.post('/login', async (req, res) => {
  const email = String(req.body?.email || '')
    .trim()
    .toLowerCase()
  const password = String(req.body?.password || '')
  const fields = {}
  if (!email) fields.email = 'Email is required.'
  if (!password) fields.password = 'Password is required.'
  if (Object.keys(fields).length) throw new HttpError(400, 'Both fields are required.', fields)

  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email])
  const user = rows[0]
  if (!user) throw new HttpError(401, 'Invalid email or password.')

  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    const mins = Math.ceil((new Date(user.locked_until) - new Date()) / 60000)
    throw new HttpError(423, `Too many failed tries. Login is locked for ${mins} more minute${mins > 1 ? 's' : ''}.`)
  }

  const ok = await bcrypt.compare(password, user.password_hash)
  if (!ok) {
    // The database adds 1, so tries sent at the same moment are all counted.
    const counted = await query(
      'UPDATE users SET failed_attempts = failed_attempts + 1 WHERE id = $1 RETURNING failed_attempts',
      [user.id],
    )
    const tries = counted.rows[0].failed_attempts
    if (tries >= LOGIN_MAX_TRIES) {
      await query(
        `UPDATE users SET failed_attempts = 0, locked_until = now() + ($2 || ' minutes')::interval WHERE id = $1`,
        [user.id, String(LOCK_MINUTES)],
      )
      throw new HttpError(423, `Too many failed tries. Login is locked for ${LOCK_MINUTES} minutes.`)
    }
    throw new HttpError(401, `Invalid email or password. ${LOGIN_MAX_TRIES - tries} tries left.`)
  }

  if (!user.active) throw new HttpError(403, 'This account is deactivated. Please contact the terminal office.')

  await query('UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = $1', [user.id])
  res.json({ token: signToken(user), user: publicUser(user) })
})

// Profile: update name and mobile, optional new password
router.put('/me', requireRole(), async (req, res) => {
  const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.user.id])
  const current = rows[0]
  const { data, fields } = validateAccount({
    ...req.body,
    email: current.email,
    password: req.body?.password || 'unchanged-ok',
  })
  if (fields) throw new HttpError(400, 'Please fix the highlighted fields.', fields)

  let hash = current.password_hash
  if (req.body?.password) hash = await bcrypt.hash(data.password, 10)
  const updated = await query('UPDATE users SET name = $2, mobile = $3, password_hash = $4 WHERE id = $1 RETURNING *', [
    current.id,
    data.name,
    data.mobile,
    hash,
  ])
  res.json(publicUser(updated.rows[0]))
})

export default router
