import { LayoutDashboard, Receipt, Settings, Target, TrendingUp, Wallet } from 'lucide-react'
import type { ReactNode } from 'react'
import { NavLink, Outlet } from 'react-router'

import { useMe } from '../lib/api'
import { cx } from '../lib/cx'
import { Avatar } from './ui'

const links = [
  { to: '/', label: 'Dasbor', icon: LayoutDashboard, end: true },
  { to: '/transactions', label: 'Transaksi', icon: Receipt },
  { to: '/budgets', label: 'Anggaran', icon: Target },
  { to: '/reports', label: 'Laporan', icon: TrendingUp },
  { to: '/accounts', label: 'Akun', icon: Wallet },
]

export function Shell() {
  const { data: me } = useMe()

  const navLink = (active: boolean) =>
    cx(
      'flex h-10 items-center gap-2.5 rounded-control px-3 text-[13.5px] font-medium transition-colors',
      active ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface hover:text-fg',
    )

  const brand = (tail: ReactNode) => (
    <div className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-[13px] bg-ink text-white">
        <Wallet className="size-4.5" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[14.5px] font-semibold tracking-tight">{me?.workspace.name ?? 'Ledger'}</p>
        <p className="text-[11.5px] text-faint">Pencatat uang</p>
      </div>
      {tail}
    </div>
  )

  return (
    <div className="flex h-full">
      <aside className="hidden w-[248px] shrink-0 flex-col p-4 lg:flex">
        {brand(<span className="ml-auto" />)}

        <nav className="mt-6 flex flex-col gap-1">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => navLink(isActive)}>
              <Icon className="size-4.5" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto flex flex-col gap-1">
          <NavLink to="/settings" className={({ isActive }) => navLink(isActive)}>
            <Settings className="size-4.5" />
            Pengaturan
          </NavLink>
          {me && (
            <NavLink to="/settings" className="mt-1 flex items-center gap-2.5 rounded-control px-2.5 py-2 transition-colors hover:bg-surface">
              <Avatar name={me.user.name ?? me.user.email ?? 'Kamu'} hue={256} src={me.user.picture} size={30} />
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-medium">{me.user.name ?? 'Kamu'}</span>
                {me.user.email && <span className="block truncate text-[11.5px] text-faint">{me.user.email}</span>}
              </span>
            </NavLink>
          )}
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <div className="scrollbar-thin h-full overflow-y-auto pb-tabs lg:pb-3 lg:pl-0 lg:pr-3 lg:pt-3">
          <Outlet />
        </div>
      </main>

      {/* Tab bar bawah untuk layar kecil */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] pt-2 lg:hidden"
        aria-label="Menu utama"
      >
        <div className="mx-auto flex max-w-[520px] items-center gap-0.5 rounded-[26px] bg-surface p-1.5 shadow-pop">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cx(
                  'flex flex-1 flex-col items-center gap-1 rounded-[18px] px-1 py-1.5 transition-colors',
                  isActive ? 'text-accent' : 'text-faint',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className={cx('grid h-9 w-full place-items-center rounded-[14px] transition-colors', isActive && 'bg-accent-soft')}>
                    <Icon className="size-[19px]" />
                  </span>
                  <span className="text-[10.5px] font-medium tracking-[-0.01em]">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
