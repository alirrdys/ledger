import { Hono } from 'hono'

import { authMode, requireUser } from './auth'
import { requireDb } from './db'
import type { AppContext, Env } from './env'
import { accounts } from './routes/accounts'
import { categories } from './routes/categories'
import { transactions } from './routes/transactions'
import { workspace } from './routes/workspace'

const app = new Hono<AppContext>()

// Public: lets the app check the workspace before any private call.
app.get('/api/auth/status', (c) => {
  const mode = authMode()
  c.header('Cache-Control', 'private, no-store')
  return c.json({ mode, database: Boolean(c.env.DB), files: Boolean(c.env.FILES) })
})

app.get('/api/health', (c) => c.json({ ok: true }))

const api = new Hono<AppContext>()
api.use('*', requireUser, requireDb)
api.route('/', workspace)
api.route('/transactions', transactions)
api.route('/categories', categories)
api.route('/accounts', accounts)
app.route('/api', api)

app.onError((error, c) => {
  console.error(error)
  return c.json({ error: 'Terjadi kesalahan.' }, 500)
})

app.notFound((c) => (c.req.path.startsWith('/api/') ? c.json({ error: 'Tidak ditemukan.' }, 404) : c.env.ASSETS.fetch(c.req.raw)))

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return Promise.resolve(app.fetch(request, env, ctx))
  },
}
