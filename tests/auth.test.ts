import { expect, test } from 'bun:test'
import { Hono } from 'hono'

import { USER, requireUser } from '../src/worker/auth'
import type { AppContext, Env } from '../src/worker/env'

const env = {} as Env

test('the workspace owner is alirrdys', () => {
  expect(USER.sub).toBe('dev-user')
  expect(USER.name).toBe('alirrdys')
  expect(USER.email).toBe('alirrdys@ledger.app')
})

test('private routes force same-origin for mutations and never cache', async () => {
  const app = new Hono<AppContext>()
  app.use('*', requireUser)
  app.all('*', (c) => c.json({ user: c.get('user').sub }))

  const read = await app.request('http://localhost:5173/private', {}, env)
  expect(read.status).toBe(200)
  expect(read.headers.get('Cache-Control')).toBe('private, no-store')

  for (const headers of [{ Origin: 'https://foreign.example' }, {}]) {
    const refused = await app.request('http://localhost:5173/private', { method: 'POST', headers }, env)
    expect(refused.status).toBe(403)
  }

  const own = await app.request(
    'http://localhost:5173/private',
    { method: 'POST', headers: { Origin: 'http://localhost:5173' } },
    env,
  )
  expect(own.status).toBe(200)
  expect(await own.json()).toEqual({ user: 'dev-user' })
})
