import { Hono } from 'hono'

import { privateJson } from '../auth'
import { hueFor, id, mapAccount, now } from '../db'
import type { AppContext } from '../env'
import { ACCOUNT_TYPES } from '../../shared/types'

export const accounts = new Hono<AppContext>()

const isAccountType = (value: unknown): value is string => ACCOUNT_TYPES.some((t) => t.key === value)

/** Balance is the starting balance plus every transaction booked on the account. */
const LIST_SQL = `
  SELECT a.*,
    a.starting_balance + COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE -t.amount END), 0) AS balance,
    COUNT(t.id) AS tx_count
  FROM accounts a
  LEFT JOIN transactions t ON t.account_id = a.id AND t.owner_sub = a.owner_sub
  WHERE a.owner_sub = ?
  GROUP BY a.id
  ORDER BY balance DESC, a.name`

accounts.get('/', async (c) => {
  const rows = await c.get('db').prepare(LIST_SQL).bind(c.get('user').sub).all()
  return privateJson(c, { items: (rows.results as Record<string, unknown>[]).map(mapAccount) })
})

accounts.post('/', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const input = await c.req.json<{ name?: string; type?: string; startingBalance?: number | string }>()
  const name = input.name?.trim().slice(0, 40)
  if (!name) return c.json({ error: 'Nama wajib diisi.' }, 400)
  const accountId = id()
  const t = now()
  await db
    .prepare(
      `INSERT INTO accounts (id, owner_sub, name, type, starting_balance, hue, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      accountId,
      owner,
      name,
      isAccountType(input.type) ? input.type : 'cash',
      Math.round(Number(input.startingBalance) || 0),
      hueFor(name),
      t,
      t,
    )
    .run()
  const row = await db.prepare(`${LIST_SQL.replace('WHERE a.owner_sub = ?', 'WHERE a.owner_sub = ? AND a.id = ?')}`).bind(owner, accountId).first()
  return privateJson(c, { account: mapAccount(row as Record<string, unknown>) }, 201)
})

accounts.patch('/:id', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const accountId = c.req.param('id')
  const input = await c.req.json<{ name?: string; type?: string; startingBalance?: number | string }>()
  const existing = await db.prepare(`SELECT * FROM accounts WHERE owner_sub = ? AND id = ?`).bind(owner, accountId).first<Record<string, unknown>>()
  if (!existing) return c.json({ error: 'Tidak ditemukan.' }, 404)
  const name = (input.name ?? (existing.name as string)).trim().slice(0, 40)
  if (!name) return c.json({ error: 'Nama wajib diisi.' }, 400)
  await db
    .prepare(`UPDATE accounts SET name = ?, type = ?, starting_balance = ?, updated_at = ? WHERE owner_sub = ? AND id = ?`)
    .bind(
      name,
      isAccountType(input.type) ? input.type : (existing.type as string),
      input.startingBalance === undefined ? Number(existing.starting_balance) : Math.round(Number(input.startingBalance) || 0),
      now(),
      owner,
      accountId,
    )
    .run()
  const row = await db.prepare(`${LIST_SQL.replace('WHERE a.owner_sub = ?', 'WHERE a.owner_sub = ? AND a.id = ?')}`).bind(owner, accountId).first()
  return privateJson(c, { account: mapAccount(row as Record<string, unknown>) })
})

accounts.delete('/:id', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const accountId = c.req.param('id')
  await db.batch([
    db.prepare(`UPDATE transactions SET account_id = NULL WHERE owner_sub = ? AND account_id = ?`).bind(owner, accountId),
    db.prepare(`DELETE FROM accounts WHERE owner_sub = ? AND id = ?`).bind(owner, accountId),
  ])
  return privateJson(c, { ok: true })
})
