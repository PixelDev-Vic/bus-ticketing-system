// Local API server. Vite forwards /api requests here (see vite.config.js).
import app from './app.js'
import { query } from './db.js'
import { seed } from './seed.js'

const PORT = Number(process.env.API_PORT || 3001)

const { rows } = await query('SELECT count(*)::int AS n FROM users')
if (!rows[0].n) await seed()

app.listen(PORT, () => console.log(`API ready on http://localhost:${PORT}`))
