import { isSameOriginRequest } from '@freebuff/auth'
import type { FreebuffUser } from '@freebuff/auth'
import type { Context, MiddlewareHandler } from 'hono'

import type { AppContext, Env } from './env'

// Login is removed: the app opens straight into one shared workspace, so every
// visitor is the same owner and there is nothing to sign in to.
export const USER: FreebuffUser = {
  sub: 'dev-user',
  name: 'alirrdys',
  email: 'alirrdys@ledger.app',
  email_verified: true,
}

export function authMode(): 'development' {
  return 'development'
}

export function currentUser(): Promise<FreebuffUser> {
  return Promise.resolve(USER)
}

export function appOrigin(env: Env, request: Request): string {
  return env.APP_ORIGIN || new URL(request.url).origin
}

/** Resolves the shared owner and, for mutations, requires a same-origin request. */
export const requireUser: MiddlewareHandler<AppContext> = async (c, next) => {
  c.header('Cache-Control', 'private, no-store')
  const request = c.req.raw
  if (request.method !== 'GET' && request.method !== 'HEAD' && !isSameOriginRequest(request, appOrigin(c.env, request))) {
    return c.json({ error: 'Permintaan lintas origin ditolak.' }, 403)
  }
  c.set('user', await currentUser())
  await next()
}

export function privateJson<T>(c: Context<AppContext>, body: T, status = 200) {
  c.header('Cache-Control', 'private, no-store')
  return c.json(body as never, status as never)
}
