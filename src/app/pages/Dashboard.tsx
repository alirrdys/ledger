import { Plus, Settings, Wallet } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { Legend, MonthBars, RankBars } from '../components/charts'
import { TransactionForm } from '../components/forms'
import { Button, Card, Skeleton } from '../components/ui'
import { useMe, useOverview } from '../lib/api'
import { cx } from '../lib/cx'
import { dayLabel, money, moneyCompact, percent, signedMoney } from '../lib/format'

export function Dashboard() {
  const { data } = useOverview()
  const { data: me } = useMe()
  const [adding, setAdding] = useState(false)

  const first = me?.user.name?.split(' ')[0]
  const hour = new Date().getHours()
  const greeting = hour < 11 ? 'Selamat pagi' : hour < 15 ? 'Selamat siang' : hour < 19 ? 'Selamat sore' : 'Selamat malam'

  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-5 sm:p-8">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12.5px] font-medium text-muted">{data?.monthLabel ?? 'Bulan ini'}</p>
          <h1 className="mt-0.5 text-[23px] font-semibold tracking-[-0.025em] sm:text-[24px]">
            Halo{first ? `, ${first}` : ''} 👋
          </h1>
          <p className="mt-0.5 text-[12.5px] text-faint">{greeting}. Ini posisi keuanganmu.</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            to="/settings"
            aria-label="Pengaturan"
            className="grid size-10 place-items-center rounded-control bg-surface text-fg shadow-card transition-colors hover:bg-surface-2 [&_svg]:size-[18px]"
          >
            <Settings />
          </Link>
          <button
            type="button"
            aria-label="Tambah transaksi"
            onClick={() => setAdding(true)}
            className="grid size-10 place-items-center rounded-control bg-ink text-white shadow-card active:scale-[0.98] [&_svg]:size-[18px]"
          >
            <Plus />
          </button>
        </div>
      </div>

      {/* Kartu saldo gelap */}
      <div className="mt-5 overflow-hidden rounded-card bg-ink p-5 text-white shadow-dialog">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11.5px] font-medium uppercase tracking-[0.12em] text-white/55">Saldo</p>
            <p className="mt-2 whitespace-nowrap text-[26px] font-semibold tracking-[-0.03em] tabular-nums sm:text-[30px]">
              {data ? money(data.balance) : '—'}
            </p>
          </div>
          <span className="grid size-9 shrink-0 place-items-center rounded-[12px] bg-white/10 text-white/85">
            <Wallet className="size-4" />
          </span>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10.5px] uppercase tracking-[0.1em] text-white/45">Bersih bulan ini</p>
            <p className="mt-0.5 truncate text-[13px] font-medium tabular-nums text-white/90">
              {data ? money(data.totals.net) : '—'}
            </p>
          </div>
          <Button variant="primary" size="sm" onClick={() => setAdding(true)} className="h-9 px-4 text-[12.5px]">
            Tambah
          </Button>
        </div>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[14.5px] font-semibold tracking-[-0.01em]">Pengeluaran vs pemasukan</h2>
            <Legend />
          </div>
          <div className="mt-5">{data ? <MonthBars data={data.spendingSeries} /> : <Skeleton className="h-[190px]" />}</div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[14.5px] font-semibold tracking-[-0.01em]">Anggaran</h2>
            <Link to="/budgets" className="text-[12.5px] text-muted hover:text-fg">
              Kelola
            </Link>
          </div>
          <ul className="mt-4 flex flex-col gap-3.5">
            {data?.budgets.slice(0, 4).map((budget) => {
              const used = budget.budget ? budget.spent / budget.budget : 0
              const over = used > 1
              return (
                <li key={budget.id}>
                  <div className="flex items-baseline justify-between gap-2 text-[12.5px]">
                    <span className="truncate font-medium">{budget.name}</span>
                    <span className={cx('shrink-0 tabular-nums', over ? 'text-danger' : 'text-faint')}>
                      {moneyCompact(budget.spent)} / {moneyCompact(budget.budget)}
                    </span>
                  </div>
                  <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <span
                      className={cx('block h-full rounded-full', over ? 'bg-danger' : used > 0.8 ? 'bg-warning' : 'bg-accent')}
                      style={{ width: `${Math.min(100, used * 100)}%` }}
                    />
                  </span>
                </li>
              )
            })}
            {data && data.budgets.length === 0 && <li className="py-6 text-center text-[13px] text-muted">Belum ada anggaran</li>}
          </ul>
        </Card>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[14.5px] font-semibold tracking-[-0.01em]">Kategori paling boros</h2>
            <Link to="/reports" className="text-[12.5px] text-muted hover:text-fg">
              Laporan lengkap
            </Link>
          </div>
          <div className="mt-4">
            {data && data.topCategories.length > 0 ? (
              <RankBars
                data={data.topCategories.map((category) => ({
                  id: category.id,
                  name: category.name,
                  hue: category.hue,
                  value: category.spent,
                  previous: category.previous,
                  caption: percent(category.share),
                }))}
                showDelta
              />
            ) : (
              <p className="py-8 text-center text-[13px] text-muted">Belum ada pengeluaran bulan ini</p>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[14.5px] font-semibold tracking-[-0.01em]">Transaksi terbaru</h2>
            <Link to="/transactions" className="text-[12.5px] text-muted hover:text-fg">
              Lihat semua
            </Link>
          </div>
          <ul className="mt-3 flex flex-col gap-1">
            {data?.recent.map((tx) => (
              <li key={tx.id} className="flex items-center gap-3 rounded-[16px] py-2.5 transition-colors hover:bg-surface-2">
                <div className="min-w-0 flex-1 pl-1">
                  <p className="truncate text-[13.5px] font-medium">{tx.merchant ?? tx.note ?? tx.categoryName ?? 'Transaksi'}</p>
                  <p className="truncate text-[11.5px] text-faint">{dayLabel(tx.occurredOn)}</p>
                </div>
                <span className={cx('shrink-0 text-[13px] font-semibold tabular-nums', tx.type === 'income' ? 'text-success' : 'text-fg')}>
                  {signedMoney(tx.type, tx.amount)}
                </span>
              </li>
            ))}
            {data && data.recent.length === 0 && <li className="py-8 text-center text-[13px] text-muted">Belum ada catatan</li>}
          </ul>
        </Card>
      </div>

      <TransactionForm open={adding} onClose={() => setAdding(false)} />
    </div>
  )
}
