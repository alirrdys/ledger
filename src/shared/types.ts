// Types shared by the Worker (src/worker) and the app (src/app).

export type TxType = 'income' | 'expense'
export const TX_TYPES: { key: TxType; label: string }[] = [
  { key: 'expense', label: 'Pengeluaran' },
  { key: 'income', label: 'Pemasukan' },
]

export type AccountType = 'cash' | 'bank' | 'ewallet' | 'credit'
export const ACCOUNT_TYPES: { key: AccountType; label: string }[] = [
  { key: 'cash', label: 'Tunai' },
  { key: 'bank', label: 'Bank' },
  { key: 'ewallet', label: 'E-wallet' },
  { key: 'credit', label: 'Kartu kredit' },
]

export interface Account {
  id: string
  name: string
  type: AccountType
  startingBalance: number
  hue: number
  balance: number
  txCount?: number
  createdAt: number
  updatedAt: number
}

export interface Category {
  id: string
  name: string
  kind: TxType
  hue: number
  budget: number
  spent?: number
  txCount?: number
  createdAt: number
  updatedAt: number
}

export interface Transaction {
  id: string
  type: TxType
  amount: number
  merchant: string | null
  note: string | null
  occurredOn: string
  accountId: string | null
  accountName?: string | null
  accountType?: AccountType | null
  categoryId: string | null
  categoryName?: string | null
  categoryHue?: number | null
  createdAt: number
  updatedAt: number
}

export interface Me {
  user: { sub: string; name?: string; email?: string; picture?: string }
  workspace: { name: string; seededAt: number | null }
  capabilities: { database: boolean; files: boolean; auth: 'freebuff' | 'development' }
}

export interface MonthTotals {
  income: number
  expense: number
  net: number
}

export interface CategorySpend {
  id: string
  name: string
  hue: number
  spent: number
  previous: number
  share: number
  count: number
  budget: number
}

export interface MonthPoint {
  key: string
  label: string
  income: number
  expense: number
}

export interface Overview {
  month: string
  monthLabel: string
  totals: MonthTotals
  previous: MonthTotals
  balance: number
  spendingSeries: MonthPoint[]
  topCategories: CategorySpend[]
  budgets: CategorySpend[]
  recent: Transaction[]
  txCount: number
  today: string
}

export interface Reports {
  month: string
  monthLabel: string
  previousLabel: string
  totals: MonthTotals
  previous: MonthTotals
  categories: CategorySpend[]
  series: MonthPoint[]
  days: { day: number; expense: number; income: number }[]
  topMerchants: { name: string; spent: number; count: number }[]
  biggest: CategorySpend | null
  averageDaily: number
  txCount: number
  daysElapsed: number
  daysInMonth: number
}
