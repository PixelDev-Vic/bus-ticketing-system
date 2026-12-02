import jwt from 'jsonwebtoken'
import { query } from './db.js'
import { HttpError } from './rules.js'

// Without a real secret anyone could sign their own admin token, so production refuses to start.
if (process.env.VERCEL && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is not set. Add it in the Vercel project settings.')
}
const SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me'

export function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role, name: user.name }, SECRET, { expiresIn: '8h' })
}

function readToken(req) {
  const header = req.headers.authorization || ''
  if (!header.startsWith('Bearer ')) return null
  try {
    return jwt.verify(header.slice(7), SECRET)
  } catch {
    return null
  }
}

// Sets req.user when a valid token is sent, but does not require one.
export function optionalAuth(req, _res, next) {
  req.user = readToken(req)
  next()
}

// Requires login with an account that is still active, and optionally one of the given roles.
export function requireRole(...roles) {
  return async (req, _res, next) => {
    const token = readToken(req)
    if (!token) throw new HttpError(401, 'Please log in first.')
    // Check the account itself, so deactivating someone takes effect right away.
    const { rows } = await query('SELECT id, role, name, active FROM users WHERE id = $1', [token.id])
    const user = rows[0]
    if (!user || !user.active) throw new HttpError(401, 'This account is no longer active. Please log in again.')
    if (roles.length && !roles.includes(user.role)) {
      throw new HttpError(403, 'Your account cannot open this page.')
    }
    req.user = user
    next()
  }
}
