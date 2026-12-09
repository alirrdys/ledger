import { hueFor, id, monthKey, pad2, shiftMonth } from './db'

// Sample data: four months of daily spending and two income sources, so the
// dashboard has a real month-over-month comparison on first open.

const EXPENSE_PLAN: {
  category: string
  count: [number, number]
  amount: [number, number]
  merchants: string[]
  accounts: string[]
}[] = [
  {
    category: 'Makan & minum',
    count: [8, 11],
    amount: [25_000, 145_000],
    merchants: ['Warung Bu Tini', 'Kopi Kenangan', 'GoFood', "McDonald's", 'Sate Pak Kumis', 'Bakso Pak No'],
    accounts: ['GoPay', 'Cash', 'BCA'],
  },
  {
    category: 'Belanja dapur',
    count: [3, 4],
    amount: [85_000, 420_000],
    merchants: ['Indomaret', 'Alfamart', 'Superindo', 'Transmart'],
    accounts: ['BCA', 'Cash'],
  },
  {
    category: 'Transportasi',
    count: [5, 7],
    amount: [15_000, 85_000],
    merchants: ['Gojek', 'Grab', 'KRL Commuter', 'Shell', 'Parkir Mall'],
    accounts: ['GoPay', 'Cash'],
  },
  {
    category: 'Tagihan & utilitas',
    count: [3, 3],
    amount: [120_000, 480_000],
    merchants: ['PLN', 'Telkomsel', 'IndiHome', 'Netflix', 'Spotify'],
    accounts: ['BCA'],
  },
  {
    category: 'Belanja',
    count: [1, 2],
    amount: [150_000, 780_000],
    merchants: ['Shopee', 'Tokopedia', 'Uniqlo', 'IKEA'],
    accounts: ['BCA', 'Jenius'],
  },
  {
    category: 'Kesehatan',
    count: [1, 2],
    amount: [60_000, 320_000],
    merchants: ['Apotek K-24', 'Klinik Sehat', 'Halodoc'],
    accounts: ['BCA', 'Cash'],
  },
  {
    category: 'Hiburan',
    count: [1, 2],
    amount: [45_000, 240_000],
    merchants: ['CGV', 'Steam', 'Bioskop XXI'],
    accounts: ['GoPay', 'Jenius'],
  },
  {
    category: 'Lainnya',
    count: [1, 1],
    amount: [50_000, 260_000],
    merchants: ['Donasi', 'Hadiah', 'Laundry Kilat'],
    accounts: ['Cash'],
  },
]

// Freelance work only lands in some months, so the income line moves instead of
// repeating the same figure four times.
const FREELANCE: Record<number, { amount: number; day: number; merchant: string; account: string }> = {
  3: { amount: 4_000_000, day: 14, merchant: 'Redesain aplikasi', account: 'BCA' },
  2: { amount: 2_000_000, day: 18, merchant: 'Audit merek', account: 'Jenius' },
  1: { amount: 3_500_000, day: 12, merchant: 'Retainer desain', account: 'BCA' },
  0: { amount: 1_750_000, day: 5, merchant: 'Proyek landing page', account: 'Jenius' },
}
const SALARY = { amount: 12_500_000, day: 2, merchant: 'Gaji bulanan' }

const ACCOUNTS = [
  { name: 'Cash', type: 'cash', balance: 6_500_000 },
  { name: 'BCA', type: 'bank', balance: 12_000_000 },
  { name: 'GoPay', type: 'ewallet', balance: 2_500_000 },
  { name: 'Jenius', type: 'bank', balance: 4_000_000 },
]

const CATEGORIES: { name: string; kind: 'income' | 'expense'; budget: number }[] = [
  { name: 'Makan & minum', kind: 'expense', budget: 2_500_000 },
  { name: 'Belanja dapur', kind: 'expense', budget: 1_800_000 },
  { name: 'Transportasi', kind: 'expense', budget: 900_000 },
  { name: 'Tagihan & utilitas', kind: 'expense', budget: 1_200_000 },
  { name: 'Belanja', kind: 'expense', budget: 1_000_000 },
  { name: 'Kesehatan', kind: 'expense', budget: 600_000 },
  { name: 'Hiburan', kind: 'expense', budget: 500_000 },
  { name: 'Lainnya', kind: 'expense', budget: 400_000 },
  { name: 'Gaji', kind: 'income', budget: 0 },
  { name: 'Freelance', kind: 'income', budget: 0 },
]

// Deterministic pseudo-random so every reset produces the same readable sample.
function makeRandom(start: number) {
  let state = start
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

export async function seedWorkspace(db: D1Database, owner: string) {
  const t = Date.now()
  const today = new Date(t)
  const rand = makeRandom(20261208)
  const pick = <T,>(items: T[]): T => items[Math.floor(rand() * items.length)]
  const between = (min: number, max: number) => Math.round((min + rand() * (max - min)) / 1000) * 1000
  const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1))

  const statements: D1PreparedStatement[] = []

  const accountIds = new Map<string, string>()
  for (const account of ACCOUNTS) {
    const accountId = id()
    accountIds.set(account.name, accountId)
    statements.push(
      db
        .prepare(
          `INSERT INTO accounts (id, owner_sub, name, type, starting_balance, hue, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(accountId, owner, account.name, account.type, account.balance, hueFor(account.name), t, t),
    )
  }

  const categoryIds = new Map<string, string>()
  for (const category of CATEGORIES) {
    const categoryId = id()
    categoryIds.set(category.name, categoryId)
    statements.push(
      db
        .prepare(
          `INSERT INTO categories (id, owner_sub, name, kind, hue, budget, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(categoryId, owner, category.name, category.kind, hueFor(category.name), category.budget, t, t),
    )
  }

  const addTx = (input: {
    type: 'income' | 'expense'
    amount: number
    category: string
    merchant: string
    account: string
    date: string
    note?: string
  }) => {
    statements.push(
      db
        .prepare(
          `INSERT INTO transactions (id, owner_sub, account_id, category_id, type, amount, merchant, note, occurred_on, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          id(),
          owner,
          accountIds.get(input.account) ?? null,
          categoryIds.get(input.category) ?? null,
          input.type,
          input.amount,
          input.merchant,
          input.note ?? null,
          input.date,
          t,
          t,
        ),
    )
  }

  const currentMonth = monthKey(today)

  for (let offset = 3; offset >= 0; offset--) {
    const key = shiftMonth(currentMonth, -offset)
    const [year, month] = key.split('-').map(Number)
    const daysInMonth = new Date(year, month, 0).getDate()
    // The current month is only as far along as today, so its totals stay a
    // partial month instead of looking like a full one.
    const maxDay = offset === 0 ? today.getDate() : daysInMonth
    const progress = maxDay / daysInMonth
    // A partial month still spends most days, just fewer transactions per category.
    const factor = offset === 0 ? 0.55 + 0.45 * progress : 1

    for (const plan of EXPENSE_PLAN) {
      const count = Math.max(1, Math.round(int(plan.count[0], plan.count[1]) * factor))
      for (let i = 0; i < count; i++) {
        addTx({
          type: 'expense',
          amount: between(plan.amount[0], plan.amount[1]),
          category: plan.category,
          merchant: pick(plan.merchants),
          account: pick(plan.accounts),
          date: `${key}-${pad2(int(1, maxDay))}`,
        })
      }
    }

    if (SALARY.day <= maxDay) {
      addTx({
        type: 'income',
        amount: SALARY.amount,
        category: 'Salary',
        merchant: SALARY.merchant,
        account: 'BCA',
        date: `${key}-${pad2(SALARY.day)}`,
      })
    }
    const freelance = FREELANCE[offset]
    if (freelance && freelance.day <= maxDay) {
      addTx({
        type: 'income',
        amount: freelance.amount,
        category: 'Freelance',
        merchant: freelance.merchant,
        account: freelance.account,
        date: `${key}-${pad2(freelance.day)}`,
      })
    }
  }

  statements.push(db.prepare(`UPDATE workspaces SET seeded_at = ? WHERE owner_sub = ?`).bind(t, owner))
  // D1 batches are limited in size; chunk to stay well under the limit.
  for (let i = 0; i < statements.length; i += 40) await db.batch(statements.slice(i, i + 40))
}

export async function clearWorkspace(db: D1Database, owner: string) {
  await db.batch(
    ['transactions', 'categories', 'accounts'].map((table) => db.prepare(`DELETE FROM ${table} WHERE owner_sub = ?`).bind(owner)),
  )
  await db.prepare(`UPDATE workspaces SET seeded_at = NULL WHERE owner_sub = ?`).bind(owner).run()
}
