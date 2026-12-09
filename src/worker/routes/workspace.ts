import { Hono } from 'hono'

import { authMode, privateJson } from '../auth'
import { TX_SELECT, isMonth, mapTransaction, monthKey, now, shiftMonth } from '../db'
import type { AppContext } from '../env'
import { clearWorkspace, seedWorkspace } from '../seed'
import type { CategorySpend, MonthPoint, MonthTotals, Me, Overview, Reports } from '../../shared/types'

export const workspace = new Hono<AppContext>()

async function ensureWorkspace(db: D1Database, owner: string, name: string) {
  const row = await db.prepare(`SELECT name, seeded_at FROM workspaces WHERE owner_sub = ?`).bind(owner).first<{ name: string; seeded_at: number | null }>()
  if (row) return row
  await db.prepare(`INSERT INTO workspaces (owner_sub, name, created_at) VALUES (?, ?, ?)`).bind(owner, name, now()).run()
  // A brand-new workspace gets sample data so the product is furnished on first open.
  await seedWorkspace(db, owner)
  return { name, seeded_at: now() }
}

// Nama bulan ditulis langsung supaya hasilnya sama di runtime mana pun,
// tanpa bergantung pada data locale ICU yang tersedia.
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

const monthLabel = (ym: string) => {
  const [year, month] = ym.split('-').map(Number)
  return `${MONTHS[month - 1]} ${year}`
}
const shortLabel = (ym: string) => {
  const [, month] = ym.split('-').map(Number)
  return MONTHS_SHORT[month - 1] ?? ym
}

async function totalsFor(db: D1Database, owner: string, ym: string): Promise<MonthTotals & { count: number }> {
  const row = await db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN type = 'income' THEN amount END), 0) AS income,
         COALESCE(SUM(CASE WHEN type = 'expense' THEN amount END), 0) AS expense,
         COUNT(*) AS n
       FROM transactions WHERE owner_sub = ? AND substr(occurred_on, 1, 7) = ?`,
    )
    .bind(owner, ym)
    .first<{ income: number; expense: number; n: number }>()
  const income = Number(row?.income ?? 0)
  const expense = Number(row?.expense ?? 0)
  return { income, expense, net: income - expense, count: Number(row?.n ?? 0) }
}

/** Every expense category with what it took in one month, biggest first. */
async function categorySpend(db: D1Database, owner: string, ym: string): Promise<CategorySpend[]> {
  const rows = await db
    .prepare(
      `SELECT c.id, c.name, c.hue, c.budget,
         COALESCE(SUM(t.amount), 0) AS spent,
         COUNT(t.id) AS n
       FROM categories c
       LEFT JOIN transactions t
         ON t.category_id = c.id AND t.owner_sub = c.owner_sub AND t.type = 'expense' AND substr(t.occurred_on, 1, 7) = ?
       WHERE c.owner_sub = ? AND c.kind = 'expense'
       GROUP BY c.id
       ORDER BY spent DESC, c.name`,
    )
    .bind(ym, owner)
    .all<Record<string, unknown>>()
  return rows.results.map((r) => ({
    id: r.id as string,
    name: r.name as string,
    hue: Number(r.hue ?? 220),
    spent: Number(r.spent ?? 0),
    previous: 0,
    share: 0,
    count: Number(r.n ?? 0),
    budget: Number(r.budget ?? 0),
  }))
}

async function seriesFor(db: D1Database, owner: string, endYm: string, months = 6): Promise<MonthPoint[]> {
  const keys: string[] = []
  for (let i = months - 1; i >= 0; i--) keys.push(shiftMonth(endYm, -i))
  const rows = await db
    .prepare(
      `SELECT substr(occurred_on, 1, 7) AS ym, type, COALESCE(SUM(amount), 0) AS v
       FROM transactions
       WHERE owner_sub = ? AND substr(occurred_on, 1, 7) >= ?
       GROUP BY ym, type`,
    )
    .bind(owner, keys[0])
    .all<{ ym: string; type: string; v: number }>()
  const income = new Map<string, number>()
  const expense = new Map<string, number>()
  for (const row of rows.results) {
    const target = row.type === 'income' ? income : expense
    target.set(row.ym, (target.get(row.ym) ?? 0) + Number(row.v))
  }
  return keys.map((key) => ({
    key,
    label: shortLabel(key),
    income: income.get(key) ?? 0,
    expense: expense.get(key) ?? 0,
  }))
}

workspace.get('/me', async (c) => {
  const user = c.get('user')
  const db = c.get('db')
  const ws = await ensureWorkspace(db, user.sub, `${user.name?.split(' ')[0] ?? 'Your'}'s workspace`)
  const body: Me = {
    user: { sub: user.sub, name: user.name, email: user.email, picture: user.picture },
    workspace: { name: ws.name, seededAt: ws.seeded_at },
    capabilities: {
      database: true,
      files: Boolean(c.env.FILES),
      auth: authMode(),
    },
  }
  return privateJson(c, body)
})

workspace.patch('/workspace', async (c) => {
  const { name } = await c.req.json<{ name?: string }>()
  const clean = name?.trim().slice(0, 60)
  if (!clean) return c.json({ error: 'Nama wajib diisi.' }, 400)
  await c.get('db').prepare(`UPDATE workspaces SET name = ? WHERE owner_sub = ?`).bind(clean, c.get('user').sub).run()
  return privateJson(c, { ok: true })
})

workspace.post('/workspace/reset', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  await clearWorkspace(db, owner)
  await seedWorkspace(db, owner)
  return privateJson(c, { ok: true })
})

workspace.delete('/workspace/data', async (c) => {
  await clearWorkspace(c.get('db'), c.get('user').sub)
  return privateJson(c, { ok: true })
})

workspace.get('/overview', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const today = new Date()
  const month = monthKey(today)
  const previousMonth = shiftMonth(month, -1)

  const [current, previous, accounts, currentCats, previousCats, recent, series, allTime] = await Promise.all([
    totalsFor(db, owner, month),
    totalsFor(db, owner, previousMonth),
    db.prepare(`SELECT COALESCE(SUM(starting_balance), 0) AS s FROM accounts WHERE owner_sub = ?`).bind(owner).first<{ s: number }>(),
    categorySpend(db, owner, month),
    categorySpend(db, owner, previousMonth),
    db.prepare(`${TX_SELECT} WHERE t.owner_sub = ? ORDER BY t.occurred_on DESC, t.created_at DESC LIMIT 6`).bind(owner).all(),
    seriesFor(db, owner, month),
    db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN type = 'income' THEN amount END), 0) AS income,
           COALESCE(SUM(CASE WHEN type = 'expense' THEN amount END), 0) AS expense
         FROM transactions WHERE owner_sub = ?`,
      )
      .bind(owner)
      .first<{ income: number; expense: number }>(),
  ])

  const previousById = new Map(previousCats.map((cat) => [cat.id, cat.spent]))
  const categories = currentCats.map((cat) => ({
    ...cat,
    previous: previousById.get(cat.id) ?? 0,
    share: current.expense > 0 ? cat.spent / current.expense : 0,
  }))

  const body: Overview = {
    month,
    monthLabel: monthLabel(month),
    totals: { income: current.income, expense: current.expense, net: current.net },
    previous: { income: previous.income, expense: previous.expense, net: previous.net },
    balance: Number(accounts?.s ?? 0) + Number(allTime?.income ?? 0) - Number(allTime?.expense ?? 0),
    spendingSeries: series,
    topCategories: categories.filter((cat) => cat.spent > 0).slice(0, 6),
    budgets: categories.filter((cat) => cat.budget > 0),
    recent: (recent.results as Record<string, unknown>[]).map(mapTransaction),
    txCount: current.count,
    today: `${month}-${String(today.getDate()).padStart(2, '0')}`,
  }
  return privateJson(c, body)
})

workspace.get('/reports', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const requested = c.req.query('month')
  const month = isMonth(requested) ? requested : monthKey()
  const previousMonth = shiftMonth(month, -1)
  const [year, monthNumber] = month.split('-').map(Number)
  const daysInMonth = new Date(year, monthNumber, 0).getDate()
  const isCurrent = month === monthKey()
  const daysElapsed = isCurrent ? Math.min(new Date().getDate(), daysInMonth) : daysInMonth

  const [current, previous, currentCats, previousCats, series, dayRows, merchants] = await Promise.all([
    totalsFor(db, owner, month),
    totalsFor(db, owner, previousMonth),
    categorySpend(db, owner, month),
    categorySpend(db, owner, previousMonth),
    seriesFor(db, owner, month),
    db
      .prepare(
        `SELECT substr(occurred_on, 9, 2) AS day, type, COALESCE(SUM(amount), 0) AS v
         FROM transactions WHERE owner_sub = ? AND substr(occurred_on, 1, 7) = ?
         GROUP BY day, type`,
      )
      .bind(owner, month)
      .all<{ day: string; type: string; v: number }>(),
    db
      .prepare(
        `SELECT COALESCE(merchant, 'No merchant') AS name, COALESCE(SUM(amount), 0) AS spent, COUNT(*) AS n
         FROM transactions
         WHERE owner_sub = ? AND type = 'expense' AND substr(occurred_on, 1, 7) = ?
         GROUP BY merchant ORDER BY spent DESC LIMIT 5`,
      )
      .bind(owner, month)
      .all<{ name: string; spent: number; n: number }>(),
  ])

  const previousById = new Map(previousCats.map((cat) => [cat.id, cat.spent]))
  const categories = currentCats.map((cat) => ({
    ...cat,
    previous: previousById.get(cat.id) ?? 0,
    share: current.expense > 0 ? cat.spent / current.expense : 0,
  }))

  const days = Array.from({ length: daysInMonth }, (_, i) => ({ day: i + 1, expense: 0, income: 0 }))
  for (const row of dayRows.results) {
    const entry = days[Number(row.day) - 1]
    if (!entry) continue
    if (row.type === 'income') entry.income += Number(row.v)
    else entry.expense += Number(row.v)
  }

  const body: Reports = {
    month,
    monthLabel: monthLabel(month),
    previousLabel: monthLabel(previousMonth),
    totals: { income: current.income, expense: current.expense, net: current.net },
    previous: { income: previous.income, expense: previous.expense, net: previous.net },
    categories,
    series,
    days,
    topMerchants: merchants.results.map((row) => ({ name: row.name, spent: Number(row.spent), count: Number(row.n) })),
    biggest: categories.find((cat) => cat.spent > 0) ?? null,
    averageDaily: daysElapsed > 0 ? Math.round(current.expense / daysElapsed) : 0,
    txCount: current.count,
    daysElapsed,
    daysInMonth,
  }
  return privateJson(c, body)
})
