import { useEffect, useState, type FormEvent } from 'react'

import { api, useAccounts, useApiMutation, useCategories } from '../lib/api'
import { todayISO } from '../lib/format'
import { Button, ConfirmDialog, Dialog, Field, Input, Select, Textarea, useFieldId, useToast } from './ui'
import { ACCOUNT_TYPES, TX_TYPES, type Account, type Category, type Transaction, type TxType } from '../../shared/types'

// Each form works for create and edit: pass `initial` to edit.

function FieldInput(props: React.ComponentPropsWithoutRef<typeof Input>) {
  const id = useFieldId()
  return <Input id={id} {...props} />
}
function FieldSelect(props: React.ComponentPropsWithoutRef<typeof Select>) {
  const id = useFieldId()
  return <Select id={id} {...props} />
}

export function TransactionForm({
  open,
  onClose,
  initial,
  defaults,
}: {
  open: boolean
  onClose: () => void
  initial?: Transaction
  defaults?: { type?: TxType }
}) {
  const toast = useToast()
  const { data: categories } = useCategories()
  const { data: accounts } = useAccounts()
  const [form, setForm] = useState(blankTransaction(initial, defaults))
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (open) {
      setForm(blankTransaction(initial, defaults))
      setConfirmDelete(false)
    }
  }, [open, initial, defaults])

  const options = (categories?.items ?? []).filter((category) => category.kind === form.type)

  const save = useApiMutation(
    (input: typeof form) => {
      const payload = {
        type: input.type,
        amount: Number(input.amount.replace(/\./g, '')) || 0,
        merchant: input.merchant,
        note: input.note,
        occurredOn: input.occurredOn,
        categoryId: input.categoryId || null,
        accountId: input.accountId || null,
      }
      return initial
        ? api<{ transaction: Transaction }>(`/transactions/${initial.id}`, { method: 'PATCH', json: payload })
        : api<{ transaction: Transaction }>('/transactions', { method: 'POST', json: payload })
    },
    ['transactions', 'overview', 'reports', 'categories', 'accounts'],
    {
      onSuccess: () => {
        toast(initial ? 'Transaksi diperbarui' : form.type === 'income' ? 'Pemasukan ditambahkan' : 'Pengeluaran ditambahkan')
        onClose()
      },
    },
  )

  const remove = useApiMutation(
    () => api(`/transactions/${initial?.id}`, { method: 'DELETE' }),
    ['transactions', 'overview', 'reports', 'categories', 'accounts'],
    {
      onSuccess: () => {
        toast('Transaksi dihapus')
        setConfirmDelete(false)
        onClose()
      },
    },
  )

  function submit(e: FormEvent) {
    e.preventDefault()
    save.mutate(form)
  }

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        title={initial ? 'Ubah transaksi' : form.type === 'income' ? 'Tambah pemasukan' : 'Tambah pengeluaran'}
        width={520}
        footer={
          <>
            {initial && (
              <Button variant="ghost" className="mr-auto text-danger hover:bg-danger-soft" onClick={() => setConfirmDelete(true)}>
                Hapus
              </Button>
            )}
            <Button onClick={onClose}>Batal</Button>
            <Button variant="primary" type="submit" form="transaction-form" loading={save.isPending}>
              {initial ? 'Simpan' : 'Tambah'}
            </Button>
          </>
        }
      >
        <form id="transaction-form" onSubmit={submit} className="grid gap-4">
          <div className="grid grid-cols-2 gap-1 rounded-control bg-surface-2 p-1">
            {TX_TYPES.map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => setForm({ ...form, type: option.key, categoryId: '' })}
                className={
                  form.type === option.key
                    ? 'h-8 rounded-tile bg-surface text-[13px] font-medium shadow-card'
                    : 'h-8 rounded-tile text-[13px] font-medium text-muted'
                }
              >
                {option.label}
              </button>
            ))}
          </div>

          <Field label="Jumlah">
            <span className="relative block">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13.5px] text-faint">Rp</span>
              <FieldInput
                required
                type="number"
                inputMode="numeric"
                min={1}
                step="any"
                placeholder="0"
                className="pl-10 text-[15px] font-medium tabular-nums"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
              />
            </span>
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Kategori">
              <FieldSelect value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                <option value="">Tanpa kategori</option>
                {options.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </FieldSelect>
            </Field>
            <Field label="Akun">
              <FieldSelect value={form.accountId} onChange={(e) => setForm({ ...form, accountId: e.target.value })}>
                <option value="">Tanpa akun</option>
                {accounts?.items.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </FieldSelect>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Merchant">
              <FieldInput placeholder="mis. Indomaret" value={form.merchant} onChange={(e) => setForm({ ...form, merchant: e.target.value })} />
            </Field>
            <Field label="Tanggal">
              <FieldInput required type="date" value={form.occurredOn} onChange={(e) => setForm({ ...form, occurredOn: e.target.value })} />
            </Field>
          </div>

          <Field label="Catatan">
            <Textarea placeholder="Opsional" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </Field>

          {save.error && <p className="text-[13px] text-danger">{save.error.message}</p>}
        </form>
      </Dialog>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => remove.mutate(undefined)}
        loading={remove.isPending}
        title="Hapus transaksi ini?"
        description="Transaksi ini dihapus dari semua total dan laporan."
      />
    </>
  )
}

function blankTransaction(initial?: Transaction, defaults?: { type?: TxType }) {
  return {
    type: initial?.type ?? defaults?.type ?? ('expense' as TxType),
    amount: initial ? String(initial.amount) : '',
    merchant: initial?.merchant ?? '',
    note: initial?.note ?? '',
    occurredOn: initial?.occurredOn ?? todayISO(),
    categoryId: initial?.categoryId ?? '',
    accountId: initial?.accountId ?? '',
  }
}

export function CategoryForm({
  open,
  onClose,
  initial,
  defaults,
}: {
  open: boolean
  onClose: () => void
  initial?: Category
  defaults?: { kind?: TxType }
}) {
  const toast = useToast()
  const [form, setForm] = useState(blankCategory(initial, defaults))
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (open) {
      setForm(blankCategory(initial, defaults))
      setConfirmDelete(false)
    }
  }, [open, initial, defaults])

  const save = useApiMutation(
    (input: typeof form) =>
      initial
        ? api<{ category: Category }>(`/categories/${initial.id}`, { method: 'PATCH', json: { name: input.name, kind: input.kind, budget: Number(input.budget) || 0 } })
        : api<{ category: Category }>('/categories', { method: 'POST', json: { name: input.name, kind: input.kind, budget: Number(input.budget) || 0 } }),
    ['categories', 'overview', 'reports', 'transactions'],
    {
      onSuccess: () => {
        toast(initial ? 'Kategori diperbarui' : 'Kategori ditambahkan')
        onClose()
      },
    },
  )

  const remove = useApiMutation(() => api(`/categories/${initial?.id}`, { method: 'DELETE' }), ['categories', 'overview', 'reports', 'transactions', 'accounts'], {
    onSuccess: () => {
      toast('Kategori dihapus')
      setConfirmDelete(false)
      onClose()
    },
  })

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        title={initial ? 'Ubah kategori' : 'Kategori baru'}
        width={440}
        footer={
          <>
            {initial && (
              <Button variant="ghost" className="mr-auto text-danger hover:bg-danger-soft" onClick={() => setConfirmDelete(true)}>
                Hapus
              </Button>
            )}
            <Button onClick={onClose}>Batal</Button>
            <Button variant="primary" type="submit" form="category-form" loading={save.isPending}>
              {initial ? 'Simpan' : 'Tambah kategori'}
            </Button>
          </>
        }
      >
        <form
          id="category-form"
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate(form)
          }}
          className="grid gap-4"
        >
          <Field label="Nama">
            <FieldInput required maxLength={40} placeholder="mis. Kopi" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Jenis">
            <FieldSelect value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as TxType })}>
              {TX_TYPES.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </FieldSelect>
          </Field>
          {form.kind === 'expense' && (
            <Field label="Anggaran bulanan" hint="Isi 0 kalau kategori ini tidak dianggarkan.">
              <span className="relative block">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13.5px] text-faint">Rp</span>
                <FieldInput
                  type="number"
                  min={0}
                  step="any"
                  className="pl-10 tabular-nums"
                  value={form.budget}
                  onChange={(e) => setForm({ ...form, budget: e.target.value })}
                />
              </span>
            </Field>
          )}
          {save.error && <p className="text-[13px] text-danger">{save.error.message}</p>}
        </form>
      </Dialog>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => remove.mutate(undefined)}
        loading={remove.isPending}
        title="Hapus kategori ini?"
        description="Transaksi di dalamnya tetap ada, tetapi menjadi tanpa kategori."
      />
    </>
  )
}

function blankCategory(initial?: Category, defaults?: { kind?: TxType }) {
  return {
    name: initial?.name ?? '',
    kind: initial?.kind ?? defaults?.kind ?? ('expense' as TxType),
    budget: initial?.budget ? String(initial.budget) : '',
  }
}

export function AccountForm({ open, onClose, initial }: { open: boolean; onClose: () => void; initial?: Account }) {
  const toast = useToast()
  const [form, setForm] = useState(blankAccount(initial))
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (open) {
      setForm(blankAccount(initial))
      setConfirmDelete(false)
    }
  }, [open, initial])

  const save = useApiMutation(
    (input: typeof form) =>
      initial
        ? api<{ account: Account }>(`/accounts/${initial.id}`, { method: 'PATCH', json: { name: input.name, type: input.type, startingBalance: Number(input.startingBalance) || 0 } })
        : api<{ account: Account }>('/accounts', { method: 'POST', json: { name: input.name, type: input.type, startingBalance: Number(input.startingBalance) || 0 } }),
    ['accounts', 'overview'],
    {
      onSuccess: () => {
        toast(initial ? 'Akun diperbarui' : 'Akun ditambahkan')
        onClose()
      },
    },
  )

  const remove = useApiMutation(() => api(`/accounts/${initial?.id}`, { method: 'DELETE' }), ['accounts', 'overview', 'transactions'], {
    onSuccess: () => {
      toast('Akun dihapus')
      setConfirmDelete(false)
      onClose()
    },
  })

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        title={initial ? 'Ubah akun' : 'Akun baru'}
        width={440}
        footer={
          <>
            {initial && (
              <Button variant="ghost" className="mr-auto text-danger hover:bg-danger-soft" onClick={() => setConfirmDelete(true)}>
                Hapus
              </Button>
            )}
            <Button onClick={onClose}>Batal</Button>
            <Button variant="primary" type="submit" form="account-form" loading={save.isPending}>
              {initial ? 'Simpan' : 'Tambah akun'}
            </Button>
          </>
        }
      >
        <form
          id="account-form"
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate(form)
          }}
          className="grid gap-4"
        >
          <Field label="Nama">
            <FieldInput required maxLength={40} placeholder="mis. BCA" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Jenis">
            <FieldSelect value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as Account['type'] })}>
              {ACCOUNT_TYPES.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </FieldSelect>
          </Field>
          <Field label="Saldo awal" hint="Saldo sebelum transaksi apa pun di aplikasi ini. Saldo saat ini menambahkan setiap transaksi di atasnya.">
            <span className="relative block">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13.5px] text-faint">Rp</span>
              <FieldInput
                type="number"
                step="any"
                className="pl-10 tabular-nums"
                value={form.startingBalance}
                onChange={(e) => setForm({ ...form, startingBalance: e.target.value })}
              />
            </span>
          </Field>
          {save.error && <p className="text-[13px] text-danger">{save.error.message}</p>}
        </form>
      </Dialog>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => remove.mutate(undefined)}
        loading={remove.isPending}
        title="Hapus akun ini?"
        description="Transaksinya tetap tersimpan tanpa akun."
      />
    </>
  )
}

function blankAccount(initial?: Account) {
  return {
    name: initial?.name ?? '',
    type: initial?.type ?? ('bank' as Account['type']),
    startingBalance: initial ? String(initial.startingBalance) : '',
  }
}
