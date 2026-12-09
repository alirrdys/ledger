import { ArrowDownRight, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Wallet } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { DayBars, Legend, MonthBars } from '../components/charts'
import { Button, Card, CategoryMark, PageHeader, Select, Skeleton } from '../components/ui'
import { useReports } from '../lib/api'
import { cx } from '../lib/cx'
import { currentMonth, money, monthLabel, monthOptions, percent, percentChange, shiftMonth } from '../lib/format'

function Delta({ value, goodWhenDown }: { value: number | null; goodWhenDown?: boolean }) {
  if (value === null) return null
  const up = value >= 0
  const good = goodWhenDown ? !up : up
  return (
    <span className={cx('inline-flex items-center font-medium', good ? 'text-success' : 'text-danger')}>
      {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
      {Math.abs(Math.round(value * 100))}%
    </span>
  )
}

function Kpi({
  label,
  value,
  icon,
  tone,
  children,
}: {
  label: string
  value: string
  icon: ReactNode
  tone: string
  children: ReactNode
}) {
  return (
    <Card className="flex min-h-[112px] flex-col p-4">
      <span className={cx('mb-3 grid size-9 place-items-center rounded-[12px] [&_svg]:size-4', tone)}>{icon}</span>
      <p className="text-[12px] text-muted">{label}</p>
      <div>
        <p
          className={cx(
            'whitespace-nowrap text-[17px] font-semibold tracking-[-0.02em] tabular-nums sm:text-[22px]',
            value.startsWith('-') && 'text-danger',
          )}
        >
          {value}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[11.5px] text-faint sm:text-[12px]">{children}</p>
      </div>
    </Card>
  )
}

export function Reports() {
  const [month, setMonth] = useState(currentMonth())
  const { data, isLoading } = useReports(month)

  const spendDelta = data ? percentChange(data.totals.expense, data.previous.expense) : null
  const incomeDelta = data ? percentChange(data.totals.income, data.previous.income) : null
  const netDelta = data ? percentChange(data.totals.net, Math.abs(data.previous.net)) : null
  const comparison = (data?.categories ?? []).filter((category) => category.spent > 0 || category.previous > 0)
  const maxComparison = Math.max(1, ...comparison.flatMap((category) => [category.spent, category.previous]))

  return (
    <div className="mx-auto max-w-[1100px] px-4 pt-5 sm:p-8">
      <PageHeader
        title="Laporan"
        subtitle="Bandingkan satu bulan dengan bulan sebelumnya dan lihat ke mana uang pergi."
        actions={
          <div className="flex items-center gap-1.5">
            <Button size="icon" aria-label="Bulan sebelumnya" onClick={() => setMonth(shiftMonth(month, -1))}>
              <ChevronLeft />
            </Button>
            <Select className="w-[180px]" aria-label="Bulan" value={month} onChange={(e) => setMonth(e.target.value)}>
              {monthOptions(18).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
            <Button
              size="icon"
              aria-label="Bulan berikutnya"
              disabled={month >= currentMonth()}
              onClick={() => setMonth(shiftMonth(month, 1))}
            >
              <ChevronRight />
            </Button>
          </div>
        }
      />

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {isLoading || !data
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[112px] rounded-card" />)
          : [
              <Kpi key="spent" label="Pengeluaran" value={money(data.totals.expense)} icon={<ArrowUpRight />} tone="bg-danger-soft text-danger">
                <Delta value={spendDelta} goodWhenDown />
                <span className="whitespace-nowrap">vs {data.previousLabel}</span>
              </Kpi>,
              <Kpi key="income" label="Pemasukan" value={money(data.totals.income)} icon={<ArrowDownRight />} tone="bg-success-soft text-success">
                <Delta value={incomeDelta} />
                <span className="whitespace-nowrap">vs {data.previousLabel}</span>
              </Kpi>,
              <Kpi key="net" label="Bersih" value={money(data.totals.net)} icon={<Wallet />} tone="bg-accent-soft text-accent">
                <Delta value={netDelta} />
                <span className="whitespace-nowrap">vs {data.previousLabel}</span>
              </Kpi>,
              <Kpi key="avg" label="Rata-rata per hari" value={money(data.averageDaily)} icon={<CalendarDays />} tone="bg-surface-2 text-fg">
                {data.daysElapsed} dari {data.daysInMonth} hari · {data.txCount} transaksi
              </Kpi>,
            ]}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-[14px] font-semibold">Ke mana uang pergi</h2>
          {data?.biggest ? (
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
              <CategoryMark name={data.biggest.name} hue={data.biggest.hue} size={44} />
              <div className="min-w-0 flex-1">
                <p className="text-[12px] text-muted">Kategori terbesar bulan ini</p>
                <p className="break-words text-[16px] font-semibold">{data.biggest.name}</p>
              </div>
              <div className="w-full text-left sm:w-auto sm:text-right">
                <p className="text-[16px] font-semibold tabular-nums">{money(data.biggest.spent)}</p>
                <p className="text-[12px] text-faint">{percent(data.biggest.share)} dari pengeluaran</p>
              </div>
            </div>
          ) : (
            <p className="mt-6 text-[13px] text-muted">Belum ada pengeluaran bulan ini.</p>
          )}

          <h3 className="mt-6 text-[13px] font-medium text-muted">Merchant teratas</h3>
          <ul className="mt-2 divide-y divide-line">
            {data?.topMerchants.map((merchant) => (
              <li key={merchant.name} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                <span className="truncate">{merchant.name}</span>
                <span className="shrink-0 tabular-nums">
                  <span className="font-medium">{money(merchant.spent)}</span>
                  <span className="ml-1.5 text-faint">{merchant.count}x</span>
                </span>
              </li>
            ))}
            {data && data.topMerchants.length === 0 && <li className="py-4 text-[13px] text-faint">Belum ada catatan.</li>}
          </ul>
        </Card>

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[14px] font-semibold">Tren enam bulan</h2>
            <Legend />
          </div>
          <div className="mt-5">{data ? <MonthBars data={data.series} height={150} /> : <Skeleton className="h-[170px]" />}</div>
          <h3 className="mt-6 text-[13px] font-medium text-muted">Pengeluaran harian</h3>
          <div className="mt-3">{data ? <DayBars days={data.days} /> : <Skeleton className="h-[120px]" />}</div>
        </Card>
      </div>

      <Card className="mt-3 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[14px] font-semibold">Perbandingan kategori</h2>
          <p className="text-[12.5px] text-faint">
            {monthLabel(month)} vs {data?.previousLabel ?? 'bulan sebelumnya'}
          </p>
        </div>
        <ul className="mt-4 divide-y divide-line">
          {comparison.map((category) => {
            const delta = percentChange(category.spent, category.previous)
            return (
              <li key={category.id} className="py-3">
                <div className="flex items-center gap-2 text-[13px]">
                  <CategoryMark name={category.name} hue={category.hue} size={26} />
                  <span className="min-w-0 flex-1 truncate font-medium">{category.name}</span>
                  <span className="shrink-0 tabular-nums">{money(category.spent)}</span>
                  <span className="w-[58px] shrink-0 text-right">
                    <Delta value={delta} goodWhenDown />
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-[1fr_auto] items-center gap-2">
                  <div className="flex flex-col gap-1">
                    <span className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                      <span
                        className="block h-full rounded-full"
                        style={{ width: `${(category.spent / maxComparison) * 100}%`, background: `hsl(${category.hue} 58% 55%)` }}
                      />
                    </span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                      <span className="block h-full rounded-full bg-faint/50" style={{ width: `${(category.previous / maxComparison) * 100}%` }} />
                    </span>
                  </div>
                  <span className="w-[92px] text-right text-[11.5px] text-faint tabular-nums">{money(category.previous)}</span>
                </div>
              </li>
            )
          })}
          {data && comparison.length === 0 && <li className="py-6 text-center text-[13px] text-muted">Belum ada yang bisa dibandingkan bulan ini.</li>}
        </ul>
        <p className="mt-3 text-[11.5px] text-faint">
          Batang berwarna: {monthLabel(month)} · Batang abu-abu: {data?.previousLabel ?? 'bulan sebelumnya'}
        </p>
      </Card>
    </div>
  )
}
