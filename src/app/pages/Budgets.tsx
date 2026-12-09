import { Plus } from 'lucide-react'
import { useState } from 'react'

import { CategoryForm } from '../components/forms'
import { Badge, Button, Card, CategoryMark, PageHeader, Skeleton } from '../components/ui'
import { useCategories } from '../lib/api'
import { cx } from '../lib/cx'
import { currentMonth, money, monthLabel, percent } from '../lib/format'
import type { Category } from '../../shared/types'

export function Budgets() {
  const { data, isLoading } = useCategories()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)

  const expense = (data?.items ?? []).filter((category) => category.kind === 'expense')
  const withBudget = expense.filter((category) => category.budget > 0)
  const totalBudget = withBudget.reduce((sum, category) => sum + category.budget, 0)
  const totalSpent = withBudget.reduce((sum, category) => sum + (category.spent ?? 0), 0)
  const overCount = withBudget.filter((category) => (category.spent ?? 0) > category.budget).length

  return (
    <div className="mx-auto max-w-[900px] px-4 pt-5 sm:p-8">
      <PageHeader
        title="Anggaran"
        subtitle="Batas pengeluaran bulanan per kategori dan berapa yang sudah terpakai."
        actions={
          <Button variant="primary" onClick={() => setAdding(true)}>
            <Plus /> Kategori baru
          </Button>
        }
      />

      <Card className="mt-6 p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[13px] text-muted">Anggaran terpakai</p>
            <p className="mt-1 text-[24px] font-semibold tabular-nums">{money(totalSpent)}</p>
            <p className="text-[12.5px] text-faint">
              dari {money(totalBudget)} di {withBudget.length} kategori
            </p>
          </div>
          <div className="flex items-center gap-2">
            {overCount > 0 && <Badge tone="danger">{overCount} lewat anggaran</Badge>}
            <Badge tone="neutral">{monthLabel(currentMonth())}</Badge>
          </div>
        </div>
        <span className="mt-4 block h-2 overflow-hidden rounded-full bg-surface-2">
          <span
            className={cx('block h-full rounded-full', totalSpent > totalBudget ? 'bg-danger' : 'bg-accent')}
            style={{ width: `${totalBudget ? Math.min(100, (totalSpent / totalBudget) * 100) : 0}%` }}
          />
        </span>
      </Card>

      <div className="mt-5 flex flex-col gap-2.5">
        {isLoading
          ? Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-[86px] rounded-card" />)
          : expense.map((category) => {
              const spent = category.spent ?? 0
              const hasBudget = category.budget > 0
              const used = hasBudget ? spent / category.budget : 0
              const remaining = category.budget - spent
              const over = hasBudget && remaining < 0
              return (
                <Card key={category.id} className="p-4">
                  <button type="button" className="w-full text-left" onClick={() => setEditing(category)}>
                    <div className="flex items-center gap-3">
                      <CategoryMark name={category.name} hue={category.hue} size={36} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-medium">{category.name}</p>
                        <p className="text-[12px] leading-snug text-faint">
                          {hasBudget ? `${percent(used)} dari ${money(category.budget)}` : 'Belum dianggarkan'}
                          {category.txCount ? ` · ${category.txCount} transaksi` : ''}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[14px] font-semibold tabular-nums">{money(spent)}</p>
                        <p className={cx('text-[12px] tabular-nums', over ? 'text-danger' : 'text-faint')}>
                          {hasBudget ? (over ? `${money(-remaining)} lebih` : `${money(remaining)} tersisa`) : '—'}
                        </p>
                      </div>
                    </div>
                    {hasBudget && (
                      <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-surface-2">
                        <span
                          className={cx('block h-full rounded-full', over ? 'bg-danger' : used > 0.8 ? 'bg-warning' : 'bg-accent')}
                          style={{ width: `${Math.min(100, used * 100)}%` }}
                        />
                      </span>
                    )}
                  </button>
                </Card>
              )
            })}
        {data && expense.length === 0 && (
          <Card className="p-8 text-center text-[13.5px] text-muted">Belum ada kategori pengeluaran. Tambahkan satu untuk mulai menganggarkan.</Card>
        )}
      </div>

      <CategoryForm open={adding} onClose={() => setAdding(false)} defaults={{ kind: 'expense' }} />
      <CategoryForm open={Boolean(editing)} initial={editing ?? undefined} onClose={() => setEditing(null)} />
    </div>
  )
}
