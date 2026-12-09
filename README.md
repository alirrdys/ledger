# Ledger

Pencatat keuangan pribadi dalam satu ruang kerja: dasbor dengan perbandingan
pengeluaran bulan ini vs bulan sebelumnya, kategori paling boros, transaksi,
anggaran per kategori, laporan (termasuk merchant teratas dan tren enam bulan),
serta saldo akun yang dihitung dari transaksi. Aplikasi berjalan di Freebuff
Sites dengan D1 untuk data dan R2 untuk berkas.

## Menjalankan

```sh
bun install
bun run dev        # http://localhost:5173 dengan D1 dan R2 lokal (Miniflare)
bun run build      # dist/client (aset) + dist/ledger/index.js (Worker)
bun run typecheck  # tsc --noEmit
bun test tests     # tes kecil untuk pemilik tunggal dan penjagaan same-origin
```

Aplikasi tidak memakai login: semua pengunjung masuk ke satu ruang kerja
bersama sebagai pemilik `dev-user` (nama `alirrdys`). Ruang kerja baru diisi
data contoh empat bulan; Pengaturan bisa memulihkan atau mengosongkannya.

## Menghubungkan ke Freebuff

1. `sites_create`, lalu `sites_add_storage` untuk D1 bernama `DB` dan R2 bernama `FILES`.
2. `bun run build`, lalu `sites_deploy` dengan `deploy.json`. Deploy memasang
   binding `DB` dan `FILES` serta variabel `APP_ORIGIN`.

Kalau binding belum ada, aplikasi menjelaskannya alih-alih gagal: halaman setup
menampilkan apa yang kurang.

## Struktur

- `src/worker/` adalah API Hono. `db.ts` memegang skema (dibuat pada permintaan
  pertama), `seed.ts` data contoh, `auth.ts` pemilik tunggal dan penjagaan
  same-origin, `routes/*` endpoint.
- `src/app/` adalah aplikasi React. `components/ui.tsx` berisi primitif
  (tombol, input, dialog, menu, toast), `components/charts.tsx` diagram batang
  dan daftar peringkat, `pages/*` layar-layarnya, `lib/api.ts` hook data
  (TanStack Query), `lib/format.ts` format rupiah dan tanggal Indonesia.
- `src/shared/types.ts` adalah kontrak antara Worker dan aplikasi.
- `src/styles.css` memegang token desain. Semua sudut membulat memakai squircle
  lewat `corner-shape`; lingkaran asli memakai kelas `round`.

## Catatan keamanan

Setiap rute `/api/*` memakai pemilik bersama dan membatasi query dengan
`owner_sub`. Mutasi harus same-origin (`isSameOriginRequest`). Respons
dipersonalisasi memakai `Cache-Control: private, no-store`.
