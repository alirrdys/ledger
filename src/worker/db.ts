import type { MiddlewareHandler } from 'hono'

import type { AppContext } from './env'

// Schema lives with the Worker: D1 has no migration tool on Freebuff Sites, so
// tables are created on the first request of each isolate (cheap: one batch of
// IF NOT EXISTS statements). Add new statements at the end for new columns or
// tables; never edit existing ones in place once deployed.
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS workspaces (
    owner_sub TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    seeded_at INTEGER,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    owner_sub TEXT NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'cash',
    starting_balance INTEGER NOT NULL DEFAULT 0,
    hue INTEGER NOT NULL DEFAULT 220,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS accounts_owner ON accounts(owner_sub, name)`,
  `CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    owner_sub TEXT NOT NULL,
    name TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'expense',
    hue INTEGER NOT NULL DEFAULT 220,
    budget INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS categories_owner ON categories(owner_sub, kind, name)`,
  `CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    owner_sub TEXT NOT NULL,
    account_id TEXT,
    category_id TEXT,
    type TEXT NOT NULL DEFAULT 'expense',
    amount INTEGER NOT NULL,
    merchant TEXT,
    note TEXT,
    occurred_on TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS transactions_owner ON transactions(owner_sub, occurred_on DESC)`,
  `CREATE INDEX IF NOT EXISTS transactions_category ON transactions(owner_sub, category_id)`,
  // Sisa data contoh berbahasa Inggris diganti ke bahasa Indonesia. Hanya nama
  // bawaan yang cocok persis, jadi kategori buatan sendiri tidak tersentuh.
  `UPDATE categories SET name = 'Makan & minum' WHERE name = 'Food & drinks'`,
  `UPDATE categories SET name = 'Belanja dapur' WHERE name = 'Groceries'`,
  `UPDATE categories SET name = 'Transportasi' WHERE name = 'Transport'`,
  `UPDATE categories SET name = 'Tagihan & utilitas' WHERE name = 'Bills & utilities'`,
  `UPDATE categories SET name = 'Belanja' WHERE name = 'Shopping'`,
  `UPDATE categories SET name = 'Kesehatan' WHERE name = 'Health'`,
  `UPDATE categories SET name = 'Hiburan' WHERE name = 'Entertainment'`,
  `UPDATE categories SET name = 'Lainnya' WHERE name = 'Other'`,
  `UPDATE categories SET name = 'Gaji' WHERE name = 'Salary'`,
  `UPDATE transactions SET merchant = 'Gaji bulanan' WHERE merchant = 'Monthly salary'`,
  `UPDATE transactions SET merchant = 'Redesain aplikasi' WHERE merchant = 'App redesign'`,
  `UPDATE transactions SET merchant = 'Audit merek' WHERE merchant = 'Brand audit'`,
  `UPDATE transactions SET merchant = 'Retainer desain' WHERE merchant = 'Design retainer'`,
  `UPDATE transactions SET merchant = 'Proyek landing page' WHERE merchant = 'Landing page project'`,
  // Tabel CRM lama dibuang: ruang kerja ini sekarang pencatat keuangan dan
  // barisnya tidak punya pasangan lagi.
  `DROP TABLE IF EXISTS files`,
  `DROP TABLE IF EXISTS activities`,
  `DROP TABLE IF EXISTS tasks`,
  `DROP TABLE IF EXISTS deals`,
  `DROP TABLE IF EXISTS contacts`,
  `DROP TABLE IF EXISTS companies`,
]

const ready = new WeakMap<D1Database, Promise<void>>()

export function ensureSchema(db: D1Database): Promise<void> {
  let pending = ready.get(db)
  if (!pending) {
    pending = db.batch(SCHEMA.map((sql) => db.prepare(sql))).then(() => undefined).catch((error) => {
      ready.delete(db)
      throw error
    })
    ready.set(db, pending)
  }
  return pending
}

/** Rejects early with a clear message when the database binding is missing. */
export const requireDb: MiddlewareHandler<AppContext> = async (c, next) => {
  const db = c.env.DB
  if (!db) {
    return c.json(
      { error: 'database_missing', message: 'Belum ada database yang terpasang. Tambahkan penyimpanan D1 bernama DB lalu deploy ulang.' },
      503,
    )
  }
  await ensureSchema(db)
  c.set('db', db)
  await next()
}

export const id = () => crypto.randomUUID()
export const now = () => Date.now()

export function hueFor(text: string): number {
  let h = 0
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 360
  return h
}

type Row = Record<string, unknown>

export function mapAccount(r: Row) {
  return {
    id: r.id as string,
    name: r.name as string,
    type: (r.type as 'cash' | 'bank' | 'ewallet' | 'credit') ?? 'cash',
    startingBalance: Number(r.starting_balance ?? 0),
    hue: Number(r.hue ?? 220),
    balance: Number(r.balance ?? r.starting_balance ?? 0),
    ...(r.tx_count !== undefined ? { txCount: Number(r.tx_count) } : {}),
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  }
}

export function mapCategory(r: Row) {
  return {
    id: r.id as string,
    name: r.name as string,
    kind: (r.kind as 'income' | 'expense') ?? 'expense',
    hue: Number(r.hue ?? 220),
    budget: Number(r.budget ?? 0),
    ...(r.spent !== undefined ? { spent: Number(r.spent ?? 0) } : {}),
    ...(r.tx_count !== undefined ? { txCount: Number(r.tx_count) } : {}),
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  }
}

export function mapTransaction(r: Row) {
  return {
    id: r.id as string,
    type: (r.type as 'income' | 'expense') ?? 'expense',
    amount: Number(r.amount ?? 0),
    merchant: (r.merchant as string | null) ?? null,
    note: (r.note as string | null) ?? null,
    occurredOn: r.occurred_on as string,
    accountId: (r.account_id as string | null) ?? null,
    accountName: (r.account_name as string | null) ?? null,
    accountType: (r.account_type as 'cash' | 'bank' | 'ewallet' | 'credit' | null) ?? null,
    categoryId: (r.category_id as string | null) ?? null,
    categoryName: (r.category_name as string | null) ?? null,
    categoryHue: r.category_hue === null || r.category_hue === undefined ? null : Number(r.category_hue),
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  }
}

export const TX_SELECT = `
  SELECT t.*, c.name AS category_name, c.hue AS category_hue, a.name AS account_name, a.type AS account_type
  FROM transactions t
  LEFT JOIN categories c ON c.id = t.category_id AND c.owner_sub = t.owner_sub
  LEFT JOIN accounts a ON a.id = t.account_id AND a.owner_sub = t.owner_sub`

// Month helpers. Dates are stored as YYYY-MM-DD strings so month filters are a
// plain prefix match and no timezone can shift a transaction into another day.
export const pad2 = (n: number) => String(n).padStart(2, '0')

export const monthKey = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`

export function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return monthKey(d)
}

export const isMonth = (value: string | undefined): value is string => Boolean(value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value))

export const isDate = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value)
