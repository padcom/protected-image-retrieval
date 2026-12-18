import express from 'express'

const PORT = process.env.PORT || 3000
const TOKEN = 'abcd1234'
const FILES_DIR = `${import.meta.dirname}/files`

function requireToken(req, res, next) {
  if (req.get('token') !== TOKEN) {
    return res.status(401).json({ error: 'Invalid or missing token' })
  }
  next()
}

const app = express()

// Responses depend on the token, so shared caches must not store them
const setHeaders = res => res.set('Cache-Control', 'private, no-cache')

app.use('/files', requireToken, express.static(FILES_DIR, { setHeaders }))

app.listen(PORT, error => {
  if (error) throw error
  console.log(`Server listening on http://localhost:${PORT}`)
})
