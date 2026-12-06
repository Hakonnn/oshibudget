import type { ReactNode } from 'react'
import {
  BarChart3,
  Home,
  Moon,
  Package,
  PiggyBank,
  PlusCircle,
  Receipt,
  Settings,
  Sun,
  Wallet,
} from 'lucide-react'

export type PageKey =
  | 'dashboard'
  | 'expenses'
  | 'add'
  | 'preorders'
  | 'budget'
  | 'analytics'
  | 'settings'

interface LayoutProps {
  currentPage: PageKey
  onNavigate: (page: PageKey) => void
  isDark: boolean
  onToggleDark: () => void
  children: ReactNode
}

const ALL_NAV_ITEMS: { key: PageKey; label: string; icon: typeof Home }[] = [
  { key: 'dashboard', label: '首頁', icon: Home },
  { key: 'expenses', label: '消費紀錄', icon: Receipt },
  { key: 'add', label: '新增消費', icon: PlusCircle },
  { key: 'preorders', label: '預購管理', icon: Package },
  { key: 'budget', label: '預算設定', icon: PiggyBank },
  { key: 'analytics', label: '統計分析', icon: BarChart3 },
  { key: 'settings', label: '設定備份', icon: Settings },
]

const MOBILE_NAV_KEYS: PageKey[] = [
  'dashboard',
  'expenses',
  'add',
  'preorders',
  'analytics',
]

export function Layout({
  currentPage,
  onNavigate,
  isDark,
  onToggleDark,
  children,
}: LayoutProps) {
  const currentTitle =
    ALL_NAV_ITEMS.find((item) => item.key === currentPage)?.label ?? 'OshiBudget'

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex">
      {/* 電腦版左側導覽欄 */}
      <aside className="hidden md:flex md:flex-col md:w-60 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex items-center gap-2.5 px-2 py-3 mb-4">
          <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
            <Wallet className="w-5 h-5" />
          </div>
          <span className="font-bold text-lg tracking-tight">OshiBudget</span>
        </div>
        <nav className="space-y-1 flex-1">
          {ALL_NAV_ITEMS.map(({ key, label, icon: Icon }) => {
            const active = currentPage === key
            return (
              <button
                key={key}
                onClick={() => onNavigate(key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-5 h-5" />
                {label}
              </button>
            )
          })}
        </nav>
      </aside>

      {/* 主要內容區 */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-10 h-14 px-4 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur flex items-center justify-between">
          <h1 className="font-bold text-base md:text-lg">{currentTitle}</h1>
          <div className="flex items-center gap-1">
            <button
              onClick={() => onNavigate('budget')}
              className="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="預算設定"
            >
              <PiggyBank className="w-5 h-5" />
            </button>
            <button
              onClick={() => onNavigate('settings')}
              className="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="設定與備份"
            >
              <Settings className="w-5 h-5" />
            </button>
            <button
              onClick={onToggleDark}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="切換深色模式"
            >
              {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 pb-24 md:pb-8 max-w-4xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* 手機版底部導覽列 */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-10 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-5 h-16">
        {MOBILE_NAV_KEYS.map((key) => {
          const item = ALL_NAV_ITEMS.find((i) => i.key === key)!
          const Icon = item.icon
          const active = currentPage === key
          return (
            <button
              key={key}
              onClick={() => onNavigate(key)}
              className={`flex flex-col items-center justify-center gap-0.5 text-xs ${
                active
                  ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label.slice(0, 2)}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}