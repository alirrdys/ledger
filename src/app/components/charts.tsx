import { motion } from 'motion/react'

import { cx } from '../lib/cx'
import { money, moneyCompact } from '../lib/format'
import type { MonthPoint } from '../../shared/types'

// Small CSS/SVG charts: no chart dependency, crisp at any size, easy to restyle.

/** Diagram batang: pemasukan dan pengeluaran berdampingan untuk beberapa bulan. */
export function MonthBars({ data, height = 168 }: { data: MonthPoint[]; height?: number }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]))
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((fraction) => fraction * max)
  return (
    <div className="flex gap-2 sm:gap-3">
      <div
        className="flex w-12 shrink-0 flex-col justify-between text-right text-[10.5px] tabular-nums text-faint"
        style={{ height }}
        aria-hidden
      >
        {[...ticks].reverse().map((tick, i) => (
          <span key={i} className="leading-none">
            {moneyCompact(tick)}
          </span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div className="relative border-b border-line-strong" style={{ height }}>
          {ticks.slice(1).map((tick, i) => (
            <span key={i} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(tick / max) * 100}%` }} />
          ))}
          <div className="absolute inset-0 flex items-end gap-1.5 sm:gap-3">
            {data.map((month, i) => (
              <div key={month.key} className="flex h-full min-w-0 flex-1 items-end justify-center gap-[3px] sm:gap-1.5">
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${Math.max(2, (month.income / max) * 100)}%` }}
                  transition={{ duration: 0.6, delay: i * 0.04, ease: [0.22, 1, 0.36, 1] }}
                  className="w-1/2 max-w-[26px] rounded-t-[6px] bg-accent"
                  title={`${month.label}: pemasukan ${money(month.income)}`}
                />
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${Math.max(2, (month.expense / max) * 100)}%` }}
                  transition={{ duration: 0.6, delay: i * 0.04 + 0.05, ease: [0.22, 1, 0.36, 1] }}
                  className="w-1/2 max-w-[26px] rounded-t-[6px] bg-ink/85"
                  title={`${month.label}: pengeluaran ${money(month.expense)}`}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-2 flex gap-1.5 sm:gap-3">
          {data.map((month) => (
            <span key={month.key} className="flex-1 text-center text-[11.5px] text-faint">
              {month.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

export function Legend() {
  return (
    <div className="flex items-center gap-4 text-[12px] text-muted">
      <span className="inline-flex items-center gap-1.5">
        <span className="round size-2 rounded-full bg-accent" /> Pemasukan
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="round size-2 rounded-full bg-ink" /> Pengeluaran
      </span>
    </div>
  )
}

/** Ranked bars for category spending. */
export function RankBars({
  data,
  showDelta,
}: {
  data: { id: string; name: string; hue: number; value: number; previous: number; caption?: string }[]
  showDelta?: boolean
}) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <ul className="flex flex-col gap-3.5">
      {data.map((item, i) => {
        const delta = item.previous > 0 ? (item.value - item.previous) / item.previous : null
        return (
          <li key={item.id} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-2 text-[13px]">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-fg">{item.name}</span>
              {showDelta && delta !== null && (
                <span className={cx('shrink-0 text-[11.5px] font-medium tabular-nums', delta > 0 ? 'text-danger' : 'text-success')}>
                  {delta > 0 ? '+' : ''}
                  {Math.round(delta * 100)}%
                </span>
              )}
            </div>
            <div className="text-right">
              <span className="block font-medium tabular-nums">{moneyCompact(item.value)}</span>
              {item.caption && <span className="block text-[11px] text-faint tabular-nums">{item.caption}</span>}
            </div>
            <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
              <motion.span
                className="block h-full rounded-full bg-accent"
                initial={{ width: 0 }}
                animate={{ width: `${(item.value / max) * 100}%` }}
                transition={{ duration: 0.7, delay: i * 0.04, ease: [0.22, 1, 0.36, 1] }}
              />
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/** One bar per day of the month, for spotting spikes. */
export function DayBars({ days }: { days: { day: number; expense: number }[] }) {
  const max = Math.max(1, ...days.map((d) => d.expense))
  return (
    <div>
      <div className="flex h-[120px] items-end gap-[2px]">
        {days.map((day) => (
          <div key={day.day} className="group flex h-full flex-1 items-end" title={`Tanggal ${day.day}: ${money(day.expense)}`}>
            <div
              className={cx('w-full rounded-t-[3px] transition-colors', day.expense > 0 ? 'bg-accent/70 group-hover:bg-accent' : 'bg-surface-2')}
              style={{ height: `${Math.max(3, (day.expense / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-faint">
        <span>1</span>
        <span>{Math.round(days.length / 2)}</span>
        <span>{days.length}</span>
      </div>
    </div>
  )
}
