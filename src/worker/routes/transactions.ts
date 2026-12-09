import { Hono } from 'hono'

import { privateJson } from '../auth'
import { TX_SELECT, id, isDate, mapTransaction, monthKey, now } from '../db'
import type { AppContext } from '../env'

export const transactions = new Hono<AppContext>()

type Input = {
  type?: string
  amount?: number | string
  merchant?: string | null
  note?: string | null
  occurredOn?: string
  categoryId?: string | null
  accountId?: string | null
}

const isType = (value: unknown): value is 'income' | 'expense' => value === 'income' || value === 'expense'
const text = (value: unknown, max: number) => {
  const clean = typeof value === 'string' ? value.trim().slice(0, max) : ''
  return clean.length ? clean : null
}

/** A transaction may only point at a category and account owned by the caller. */
async function checkRefs(
  db: D1Database,
  owner: string,
  categoryId: string | null,
  accountId: string | null,
  txType: 'income' | 'expense',
): Promise<string | null> {
  if (categoryId) {
    const row = await db
      .prepare(`SELECT kind FROM categories WHERE owner_sub = ? AND id = ?`)
      .bind(owner, categoryId)
      .first<{ kind: 'income' | 'expense' }>()
    if (!row) return 'Kategori itu sudah tidak ada.'
    if (row.kind !== txType) return 'Kategori itu milik jenis transaksi lain.'
  }
  if (accountId) {
    const row = await db.prepare(`SELECT id FROM accounts WHERE owner_sub = ? AND id = ?`).bind(owner, accountId).first()
    if (!row) return 'That account no longer exists.'
  }
  return null
}

function filters(c: { req: { query: (key: string) => string | undefined } }) {
  const month = c.req.query('month')
  const key = month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : monthKey()
  const type = c.req.query('type')
  const categoryId = c.req.query('categoryId')
  const accountId = c.req.query('accountId')
  const q = (c.req.query('q') ?? '').trim()
  const where = ['t.owner_sub = ?', `substr(t.occurred_on, 1, 7) = ?`]
  const binds: (string | number)[] = [key]
  if (isType(type)) {
    where.push('t.type = ?')
    binds.push(type)
  }
  if (categoryId) {
    where.push('t.category_id = ?')
    binds.push(categoryId)
  }
  if (accountId) {
    where.push('t.account_id = ?')
    binds.push(accountId)
  }
  if (q) {
    where.push(`(t.merchant LIKE ? OR t.note LIKE ? OR c.name LIKE ?)`)
    const like = `%${q.replace(/[%_]/g, '')}%`
    binds.push(like, like, like)
  }
  return { key, where: where.join(' AND '), binds }
}

transactions.get('/', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const { key, where, binds } = filters(c)
  const [rows, totals, count] = await db.batch([
    db.prepare(`${TX_SELECT} WHERE ${where} ORDER BY t.occurred_on DESC, t.created_at DESC LIMIT 300`).bind(owner, ...binds),
    db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount END), 0) AS income,
           COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount END), 0) AS expense
         FROM transactions t LEFT JOIN categories c ON c.id = t.category_id AND c.owner_sub = t.owner_sub
         WHERE ${where}`,
      )
      .bind(owner, ...binds),
    db
      .prepare(
        `SELECT COUNT(*) AS n FROM transactions t LEFT JOIN categories c ON c.id = t.category_id AND c.owner_sub = t.owner_sub WHERE ${where}`,
      )
      .bind(owner, ...binds),
  ])
  const sum = totals.results[0] as { income: number; expense: number } | undefined
  return privateJson(c, {
    month: key,
    items: (rows.results as Record<string, unknown>[]).map(mapTransaction),
    totals: {
      income: Number(sum?.income ?? 0),
      expense: Number(sum?.expense ?? 0),
      net: Number(sum?.income ?? 0) - Number(sum?.expense ?? 0),
    },
    count: Number((count.results[0] as { n: number } | undefined)?.n ?? 0),
  })
})

transactions.post('/', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const input = await c.req.json<Input>()
  const amount = Math.round(Number(input.amount))
  if (!Number.isFinite(amount) || amount <= 0) return c.json({ error: 'Masukkan nominal lebih dari nol.' }, 400)
  if (!isDate(input.occurredOn)) return c.json({ error: 'Pilih tanggal yang valid.' }, 400)
  const txType = isType(input.type) ? input.type : 'expense'
  const categoryId = input.categoryId || null
  const accountId = input.accountId || null
  const problem = await checkRefs(db, owner, categoryId, accountId, txType)
  if (problem) return c.json({ error: problem }, 400)
  const txId = id()
  const t = now()
  await db
    .prepare(
      `INSERT INTO transactions (id, owner_sub, account_id, category_id, type, amount, merchant, note, occurred_on, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(txId, owner, accountId, categoryId, txType, amount, text(input.merchant, 80), text(input.note, 240), input.occurredOn, t, t)
    .run()
  const row = await db.prepare(`${TX_SELECT} WHERE t.owner_sub = ? AND t.id = ?`).bind(owner, txId).first()
  return privateJson(c, { transaction: mapTransaction(row as Record<string, unknown>) }, 201)
})

transactions.patch('/:id', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const txId = c.req.param('id')
  const input = await c.req.json<Input>()
  const existing = await db.prepare(`SELECT * FROM transactions WHERE owner_sub = ? AND id = ?`).bind(owner, txId).first<Record<string, unknown>>()
  if (!existing) return c.json({ error: 'Tidak ditemukan.' }, 404)
  const amount = input.amount === undefined ? Number(existing.amount) : Math.round(Number(input.amount))
  if (!Number.isFinite(amount) || amount <= 0) return c.json({ error: 'Masukkan nominal lebih dari nol.' }, 400)
  const occurredOn = input.occurredOn === undefined ? (existing.occurred_on as string) : input.occurredOn
  if (!isDate(occurredOn)) return c.json({ error: 'Pilih tanggal yang valid.' }, 400)
  const txType = isType(input.type) ? input.type : (existing.type as 'income' | 'expense')
  const categoryId = input.categoryId === undefined ? ((existing.category_id as string | null) ?? null) : input.categoryId || null
  const accountId = input.accountId === undefined ? ((existing.account_id as string | null) ?? null) : input.accountId || null
  const problem = await checkRefs(db, owner, categoryId, accountId, txType)
  if (problem) return c.json({ error: problem }, 400)
  await db
    .prepare(
      `UPDATE transactions SET account_id = ?, category_id = ?, type = ?, amount = ?, merchant = ?, note = ?, occurred_on = ?, updated_at = ?
       WHERE owner_sub = ? AND id = ?`,
    )
    .bind(
      accountId,
      categoryId,
      txType,
      amount,
      input.merchant === undefined ? ((existing.merchant as string | null) ?? null) : text(input.merchant, 80),
      input.note === undefined ? ((existing.note as string | null) ?? null) : text(input.note, 240),
      occurredOn,
      now(),
      owner,
      txId,
    )
    .run()
  const row = await db.prepare(`${TX_SELECT} WHERE t.owner_sub = ? AND t.id = ?`).bind(owner, txId).first()
  return privateJson(c, { transaction: mapTransaction(row as Record<string, unknown>) })
})

transactions.delete('/:id', async (c) => {
  await c.get('db').prepare(`DELETE FROM transactions WHERE owner_sub = ? AND id = ?`).bind(c.get('user').sub, c.req.param('id')).run()
  return privateJson(c, { ok: true })
})
