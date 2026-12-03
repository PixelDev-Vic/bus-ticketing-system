// Local API server. Vite forwards /api requests here (see vite.config.js).
// An empty local database gets the demo data on the first API request (see app.js).
import app from './app.js'

const PORT = Number(process.env.API_PORT || 3001)

app.listen(PORT, () => console.log(`API ready on http://localhost:${PORT}`))
