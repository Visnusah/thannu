import express from 'express'

import { requireUser } from './auth.js'
import { createLibrary } from './library.js'
import { InvalidRequest, parseCollections, parseLinks } from './validate.js'

/** `getProblem` says why the database cannot be used yet, or returns null. */
export function createApp({ db, projectId, keys, getProblem = () => null }) {
  const app = express()
  const library = createLibrary(db)

  app.disable('x-powered-by')

  // The web version runs on another address. Any origin is fine because access
  // depends on the token, never on cookies.
  app.use((req, res, next) => {
    res.set({
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Allow-Methods': 'GET, PUT, DELETE',
      'Access-Control-Max-Age': '86400',
      'Cache-Control': 'no-store',
    })
    if (req.method === 'OPTIONS') return res.sendStatus(204)
    next()
  })

  // While the database is out of reach the server still answers. A host such as
  // Render stops a server that stays silent, and the app knows 503 means "wait".
  app.use((req, res, next) => {
    const problem = getProblem()
    if (!problem) return next()
    res.set('Retry-After', '10').status(503).json({ ok: false, error: problem })
  })

  app.get('/health', async (req, res) => {
    await db.command({ ping: 1 })
    res.json({ ok: true })
  })

  // The token is checked before the body is read.
  app.use('/library', requireUser({ projectId, keys }), express.json({ limit: '5mb' }))

  app.get('/library', async (req, res) => {
    res.json(await library.read(req.userId))
  })
  app.delete('/library', async (req, res) => {
    await library.deleteEverything(req.userId)
    res.sendStatus(204)
  })

  app.put('/library/collections', async (req, res) => {
    await library.saveCollections(req.userId, parseCollections(req.body))
    res.sendStatus(204)
  })
  app.delete('/library/collections/:id', async (req, res) => {
    await library.deleteCollection(req.userId, req.params.id)
    res.sendStatus(204)
  })

  app.put('/library/links', async (req, res) => {
    await library.saveLinks(req.userId, parseLinks(req.body))
    res.sendStatus(204)
  })
  app.delete('/library/links/:id', async (req, res) => {
    await library.deleteLink(req.userId, req.params.id)
    res.sendStatus(204)
  })

  app.use((req, res) => res.status(404).json({ error: 'Not found.' }))

  // Express recognises error handlers by their four parameters.
  app.use((error, req, res, _next) => {
    if (error instanceof InvalidRequest) return res.status(400).json({ error: error.message })
    if (error.status >= 400 && error.status < 500) {
      return res.status(error.status).json({ error: 'The request could not be read.' })
    }
    console.error(`[${req.method} ${req.path}]`, error)
    res.status(500).json({ error: 'The database request failed. Try again.' })
  })

  return { app, library }
}
