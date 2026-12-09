import { Plus } from 'lucide-react'
import { useState } from 'react'

import { AccountForm } from '../components/forms'
import { Badge, Button, Card, PageHeader, Skeleton } from '../components/ui'
import { useAccounts } from '../lib/api'
import { cx } from '../lib/cx'
import { money } from '../lib/format'
import { ACCOUNT_TYPES, type Account } from '../../shared/types'

const typeLabel = (type: Account['type']) => ACCOUNT_TYPES.find((option) => option.key === type)?.label ?? type

export function Accounts() {
  const { data, isLoading } = useAccounts()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Account | null>(null)

  const items = data?.items ?? []
  const total = items.reduce((sum, account) => sum + account.balance, 0)

  return (
    <div className="mx-auto max-w-[900px] px-4 pt-5 sm:p-8">
      <PageHeader
        title="Akun"
        subtitle="Saldo tunai, bank, dan e-wallet yang dihitung dari transaksimu."
        actions={
          <Button variant="primary" onClick={() => setAdding(true)}>
            <Plus /> Tambah akun
          </Button>
        }
      />

      <div className="mt-5 flex flex-wrap items-end justify-between gap-3 rounded-card bg-ink p-5 text-white shadow-dialog">
        <div>
          <p className="text-[11.5px] font-medium uppercase tracking-[0.12em] text-white/55">Total saldo</p>
          <p className={cx('mt-2 whitespace-nowrap text-[26px] font-semibold tracking-[-0.03em] tabular-nums', total < 0 && 'text-white/70')}>
            {money(total)}
          </p>
        </div>
        <p className="text-[12.5px] text-white/50">{items.length} akun</p>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[116px] rounded-card" />)
          : items.map((account) => (
              <Card key={account.id} className="p-4">
                <button type="button" className="w-full text-left" onClick={() => setEditing(account)}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="grid size-9 shrink-0 place-items-center rounded-tile text-[13px] font-semibold"
                        style={{ background: `hsl(${account.hue} 60% 95%)`, color: `hsl(${account.hue} 50% 38%)` }}
                      >
                        {account.name.trim()[0]?.toUpperCase() ?? '?'}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[14px] font-medium">{account.name}</span>
                        <span className="block text-[12px] text-faint">{typeLabel(account.type)}</span>
                      </span>
                    </div>
                    <Badge tone="neutral">{account.txCount ?? 0} transaksi</Badge>
                  </div>
                  <p className={cx('mt-3 text-[20px] font-semibold tabular-nums', account.balance < 0 && 'text-danger')}>{money(account.balance)}</p>
                  <p className="mt-0.5 text-[11.5px] text-faint">Saldo awal {money(account.startingBalance)}</p>
                </button>
              </Card>
            ))}
        {data && items.length === 0 && (
          <Card className="p-8 text-center text-[13.5px] text-muted sm:col-span-2">
            Belum ada akun. Tambahkan satu supaya setiap transaksi punya dompet.
          </Card>
        )}
      </div>

      <AccountForm open={adding} onClose={() => setAdding(false)} />
      <AccountForm open={Boolean(editing)} initial={editing ?? undefined} onClose={() => setEditing(null)} />
    </div>
  )
}
