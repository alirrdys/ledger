import { Hono } from 'hono'

import { privateJson } from '../auth'
import { hueFor, id, mapCategory, monthKey, now } from '../db'
import type { AppContext } from '../env'

export const categories = new Hono<AppContext>()

const isKind = (value: unknown): value is 'income' | 'expense' => value === 'income' || value === 'expense'

/** Categories carry this month's spending so the budgets screen needs one call. */
const LIST_SQL = `
  SELECT c.*,
    COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount END), 0) AS spent,
    COUNT(CASE WHEN t.type = 'expense' THEN 1 END) AS tx_count
  FROM categories c
  LEFT JOIN transactions t
    ON t.category_id = c.id AND t.owner_sub = c.owner_sub AND substr(t.occurred_on, 1, 7) = ?
  WHERE c.owner_sub = ?
  GROUP BY c.id
  ORDER BY c.kind, spent DESC, c.name`

categories.get('/', async (c) => {
  const month = c.req.query('month')
  const key = month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : monthKey()
  const rows = await c.get('db').prepare(LIST_SQL).bind(key, c.get('user').sub).all()
  return privateJson(c, { month: key, items: (rows.results as Record<string, unknown>[]).map(mapCategory) })
})

categories.post('/', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const input = await c.req.json<{ name?: string; kind?: string; budget?: number | string }>()
  const name = input.name?.trim().slice(0, 40)
  if (!name) return c.json({ error: 'Nama wajib diisi.' }, 400)
  const kind = isKind(input.kind) ? input.kind : 'expense'
  const categoryId = id()
  const t = now()
  await db
    .prepare(
      `INSERT INTO categories (id, owner_sub, name, kind, hue, budget, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(categoryId, owner, name, kind, hueFor(name), kind === 'expense' ? Math.max(0, Math.round(Number(input.budget) || 0)) : 0, t, t)
    .run()
  const row = await db.prepare(`SELECT * FROM categories WHERE owner_sub = ? AND id = ?`).bind(owner, categoryId).first()
  return privateJson(c, { category: mapCategory(row as Record<string, unknown>) }, 201)
})

categories.patch('/:id', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const categoryId = c.req.param('id')
  const input = await c.req.json<{ name?: string; budget?: number | string; kind?: string }>()
  const existing = await db.prepare(`SELECT * FROM categories WHERE owner_sub = ? AND id = ?`).bind(owner, categoryId).first<Record<string, unknown>>()
  if (!existing) return c.json({ error: 'Tidak ditemukan.' }, 404)
  const name = (input.name ?? (existing.name as string)).trim().slice(0, 40)
  if (!name) return c.json({ error: 'Nama wajib diisi.' }, 400)
  const kind = isKind(input.kind) ? input.kind : (existing.kind as 'income' | 'expense')
  const budget =
    kind === 'income'
      ? 0
      : input.budget === undefined
        ? Number(existing.budget)
        : Math.max(0, Math.round(Number(input.budget) || 0))
  await db
    .prepare(`UPDATE categories SET name = ?, kind = ?, budget = ?, updated_at = ? WHERE owner_sub = ? AND id = ?`)
    .bind(name, kind, budget, now(), owner, categoryId)
    .run()
  const row = await db.prepare(`SELECT * FROM categories WHERE owner_sub = ? AND id = ?`).bind(owner, categoryId).first()
  return privateJson(c, { category: mapCategory(row as Record<string, unknown>) })
})

categories.delete('/:id', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const categoryId = c.req.param('id')
  await db.batch([
    // Keep the history: those rows simply become uncategorized.
    db.prepare(`UPDATE transactions SET category_id = NULL WHERE owner_sub = ? AND category_id = ?`).bind(owner, categoryId),
    db.prepare(`DELETE FROM categories WHERE owner_sub = ? AND id = ?`).bind(owner, categoryId),
  ])
  return privateJson(c, { ok: true })
})
