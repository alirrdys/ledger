import { useState } from 'react'

import { Avatar, Badge, Button, ConfirmDialog, Field, Input, PageHeader, useToast } from '../components/ui'
import { api, financeKeys, useApiMutation, useMe } from '../lib/api'

export function Settings() {
  const { data: me } = useMe()
  const toast = useToast()
  const [name, setName] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<'reset' | 'clear' | null>(null)

  const rename = useApiMutation((value: string) => api('/workspace', { method: 'PATCH', json: { name: value } }), ['me'], {
    onSuccess: () => toast('Nama ruang kerja diperbarui'),
  })
  const reset = useApiMutation(() => api('/workspace/reset', { method: 'POST' }), ['me', ...financeKeys], {
    onSuccess: () => {
      setConfirm(null)
      toast('Data contoh dipulihkan')
    },
  })
  const clear = useApiMutation(() => api('/workspace/data', { method: 'DELETE' }), ['me', ...financeKeys], {
    onSuccess: () => {
      setConfirm(null)
      toast('Ruang kerja dikosongkan')
    },
  })

  if (!me) return null
  const value = name ?? me.workspace.name

  return (
    <div className="mx-auto max-w-[720px] px-4 pt-5 sm:p-8">
      <PageHeader title="Pengaturan" />

      <section className="mt-8">
        <h2 className="text-[14px] font-semibold">Akun</h2>
        <div className="mt-3 flex items-center gap-4 rounded-card border border-line p-4">
          <Avatar name={me.user.name ?? me.user.email ?? 'Kamu'} hue={228} src={me.user.picture} size={48} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-medium">{me.user.name ?? 'Kamu'}</p>
            {me.user.email && <p className="truncate text-[13px] text-muted">{me.user.email}</p>}
          </div>
          <Badge>Ruang kerja lokal</Badge>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-[14px] font-semibold">Ruang kerja</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (value.trim() && value !== me.workspace.name) rename.mutate(value.trim())
          }}
          className="mt-3 flex items-end gap-2"
        >
          <Field label="Nama" className="flex-1">
            <Input value={value} onChange={(e) => setName(e.target.value)} maxLength={60} />
          </Field>
          <Button variant="primary" type="submit" loading={rename.isPending} disabled={!value.trim() || value === me.workspace.name}>
            Simpan
          </Button>
        </form>
      </section>

      <section className="mt-8">
        <h2 className="text-[14px] font-semibold">Data</h2>
        <div className="mt-3 divide-y divide-line rounded-card border border-line">
          <div className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center">
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-medium">Pulihkan data contoh</span>
              <span className="block text-[12.5px] text-muted">Mengganti semuanya dengan empat bulan contoh pengeluaran, akun, dan anggaran.</span>
            </span>
            <Button onClick={() => setConfirm('reset')}>Pulihkan</Button>
          </div>
          <div className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center">
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-medium">Kosongkan ruang kerja</span>
              <span className="block text-[12.5px] text-muted">Menghapus semua transaksi, kategori, dan akun. Tidak bisa dibatalkan.</span>
            </span>
            <Button variant="danger" onClick={() => setConfirm('clear')}>
              Kosongkan
            </Button>
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={confirm === 'reset'}
        onClose={() => setConfirm(null)}
        onConfirm={() => reset.mutate(undefined)}
        loading={reset.isPending}
        title="Pulihkan data contoh?"
        description="Semua isi ruang kerja diganti dengan data contoh."
        confirmLabel="Pulihkan"
      />
      <ConfirmDialog
        open={confirm === 'clear'}
        onClose={() => setConfirm(null)}
        onConfirm={() => clear.mutate(undefined)}
        loading={clear.isPending}
        title="Kosongkan ruang kerja?"
        description="Semua transaksi, kategori, dan akun dihapus, menyisakan pelacak yang kosong."
        confirmLabel="Kosongkan semua"
      />
    </div>
  )
}
