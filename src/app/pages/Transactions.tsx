import { Plus, Receipt } from 'lucide-react'
import { useMemo, useState } from 'react'

import { TransactionForm } from '../components/forms'
import { Button, Card, EmptyState, Input, PageHeader, Select, Skeleton } from '../components/ui'
import { useCategories, useTransactions } from '../lib/api'
import { cx } from '../lib/cx'
import { currentMonth, dayLabel, money, monthOptions, signedMoney } from '../lib/format'
import type { Transaction } from '../../shared/types'

export function Transactions() {
  const [month, setMonth] = useState(currentMonth())
  const [type, setType] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Transaction | null>(null)

  const { data: categories } = useCategories()
  const { data, isLoading } = useTransactions({
    month,
    type: type || undefined,
    categoryId: categoryId || undefined,
    q: q.trim() || undefined,
  })

  const groups = useMemo(() => {
    const map = new Map<string, Transaction[]>()
    for (const item of data?.items ?? []) {
      const list = map.get(item.occurredOn) ?? []
      list.push(item)
      map.set(item.occurredOn, list)
    }
    return [...map.entries()]
  }, [data])

  const categoryOptions = (categories?.items ?? []).filter((category) => !type || category.kind === type)

  return (
    <div className="mx-auto max-w-[1000px] px-4 pt-5 sm:p-8">
      <PageHeader
        title="Transaksi"
        subtitle="Semua pengeluaran dan pemasukan, yang terbaru di atas."
        actions={
          <Button variant="primary" onClick={() => setAdding(true)}>
            <Plus /> Tambah transaksi
          </Button>
        }
      />

      <div className="mt-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <Select className="sm:w-[180px]" aria-label="Bulan" value={month} onChange={(e) => setMonth(e.target.value)}>
          {monthOptions(18).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
        <Select
          className="sm:w-[140px]"
          aria-label="Jenis"
          value={type}
          onChange={(e) => {
            setType(e.target.value)
            setCategoryId('')
          }}
        >
          <option value="">Semua jenis</option>
          <option value="expense">Pengeluaran</option>
          <option value="income">Pemasukan</option>
        </Select>
        <Select className="col-span-2 sm:w-[180px]" aria-label="Kategori" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">Semua kategori</option>
          {categoryOptions.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </Select>
        <Input
          className="col-span-2 sm:flex-1"
          type="search"
          aria-label="Cari"
          placeholder="Cari merchant, catatan, atau kategori"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-3">
        {[
          { label: 'Pengeluaran', value: money(data?.totals.expense ?? 0), tone: 'text-fg' },
          { label: 'Pemasukan', value: money(data?.totals.income ?? 0), tone: 'text-success' },
          { label: 'Bersih', value: money(data?.totals.net ?? 0), tone: (data?.totals.net ?? 0) < 0 ? 'text-danger' : 'text-fg' },
        ].map((item) => (
          <Card key={item.label} className="p-3.5 sm:p-4">
            <p className="text-[12px] text-muted">{item.label}</p>
            <p className={cx('mt-0.5 whitespace-nowrap text-[14px] font-semibold tabular-nums sm:text-[17px]', item.tone)}>{item.value}</p>
          </Card>
        ))}
      </div>

      <p className="mt-5 text-[12.5px] text-faint">{data ? `${data.count} transaksi` : 'Memuat'}</p>

      {isLoading && !data ? (
        <div className="mt-3 flex flex-col gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-14 rounded-card" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <Card className="mt-3">
          <EmptyState
            icon={<Receipt />}
            title="Belum ada transaksi"
            description="Coba bulan atau filter lain, atau tambahkan catatan pertama."
            action={
              <Button variant="primary" onClick={() => setAdding(true)}>
                <Plus /> Tambah transaksi
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="mt-2 flex flex-col gap-4">
          {groups.map(([date, items]) => {
            const dayTotal = items.reduce((sum, item) => sum + (item.type === 'expense' ? -item.amount : item.amount), 0)
            return (
              <div key={date}>
                <div className="flex items-baseline justify-between px-1 pb-1.5">
                  <p className="text-[12.5px] font-medium text-muted">{dayLabel(date)}</p>
                  <p className={cx('text-[12px] font-medium tabular-nums', dayTotal < 0 ? 'text-faint' : 'text-success')}>
                    {dayTotal < 0 ? `-${money(-dayTotal)}` : `+${money(dayTotal)}`}
                  </p>
                </div>
                <Card className="divide-y divide-line overflow-hidden">
                  {items.map((tx) => (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => setEditing(tx)}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2/60 active:bg-surface-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-medium">{tx.merchant ?? tx.note ?? tx.categoryName ?? 'Transaksi'}</p>
                      </div>
                      <span
                        className={cx(
                          'shrink-0 text-[13.5px] font-semibold tabular-nums',
                          tx.type === 'income' ? 'text-success' : 'text-fg',
                        )}
                      >
                        {signedMoney(tx.type, tx.amount)}
                      </span>
                    </button>
                  ))}
                </Card>
              </div>
            )
          })}
        </div>
      )}

      <TransactionForm open={adding} onClose={() => setAdding(false)} />
      <TransactionForm open={Boolean(editing)} initial={editing ?? undefined} onClose={() => setEditing(null)} />
    </div>
  )
}
