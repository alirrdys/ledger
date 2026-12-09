const number = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })
const compact = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 })

/** Rupiah without decimals: Rp 1.250.000 */
export function money(value: number): string {
  const rounded = Math.round(value)
  return `${rounded < 0 ? '-' : ''}Rp ${number.format(Math.abs(rounded))}`
}

/** Rupiah for tight spots: Rp 1,3 jt */
export function moneyCompact(value: number): string {
  const rounded = Math.round(value)
  return `${rounded < 0 ? '-' : ''}Rp ${compact.format(Math.abs(rounded))}`
}

/** Signed amount for a transaction row: +Rp 50.000 / -Rp 50.000 */
export function signedMoney(type: 'income' | 'expense', value: number): string {
  return `${type === 'income' ? '+' : '-'}${money(value)}`
}

/** Change against the previous value, or null when there is nothing to compare. */
export function percentChange(current: number, previous: number): number | null {
  if (!previous) return null
  return (current - previous) / Math.abs(previous)
}

export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`
}

export function percent(value: number): string {
  return `${Math.round(value * 100)}%`
}

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

/** "2026-12" -> "Desember 2026" */
export function monthLabel(ym: string): string {
  const [year, month] = ym.split('-').map(Number)
  return `${MONTHS[month - 1]} ${year}`
}

/** "2026-12" -> "Des" */
export function monthShort(ym: string): string {
  const [, month] = ym.split('-').map(Number)
  return MONTHS[month - 1]?.slice(0, 3) ?? ym
}

export const currentMonth = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export function shiftMonth(ym: string, delta: number): string {
  const [year, month] = ym.split('-').map(Number)
  const date = new Date(year, month - 1 + delta, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function monthOptions(count = 12, from = currentMonth()): { value: string; label: string }[] {
  return Array.from({ length: count }, (_, i) => {
    const value = shiftMonth(from, -i)
    return { value, label: monthLabel(value) }
  })
}

/** "2026-12-08" -> "Sen, 8 Des" */
export function dayLabel(date: string): string {
  const parsed = new Date(`${date}T00:00:00`)
  return parsed.toLocaleDateString('id-ID', { weekday: 'short', month: 'short', day: 'numeric' })
}

export function todayISO(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export function daysInMonth(ym: string): number {
  const [year, month] = ym.split('-').map(Number)
  return new Date(year, month, 0).getDate()
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}
