import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Trash2 } from 'lucide-react'
import { db } from '../db/database'
import { deleteOrderWithPayments } from '../db/repository'
import { useI18n } from '../i18n/I18nContext'
import { formatTwd } from '../utils/format'

interface ExpensesPageProps {
  onGoAdd: () => void
}

export function ExpensesPage({ onGoAdd }: ExpensesPageProps) {
  const { dict } = useI18n()
  const t = dict.expenses
  const [keyword, setKeyword] = useState('')
  const orders = useLiveQuery(
    () => db.orders.orderBy('orderDate').reverse().toArray(),
    [],
  )

  if (!orders) return <p className="text-sm text-slate-500">{dict.loading}</p>

  const filtered = orders.filter((o) =>
    o.name.toLowerCase().includes(keyword.trim().toLowerCase()),
  )

  async function handleDelete(id: string) {
    if (!window.confirm(t.confirmDelete)) return
    await deleteOrderWithPayments(id)
  }

  return (
    <div className="space-y-4">
      <input
        type="search"
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        placeholder={t.searchPlaceholder}
        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm"
      />

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-3">
          <p className="text-slate-500 dark:text-slate-400 text-sm">{t.empty}</p>
          <button
            onClick={onGoAdd}
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium"
          >
            {t.addFirst}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => (
            <div
              key={order.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {dict.categories[order.category]}
                  </span>
                  <span className="text-xs text-slate-400">{order.orderDate}</span>
                </div>
                <p className="font-semibold truncate">{order.name}</p>
                {order.currency !== 'TWD' && (
                  <p className="text-xs text-slate-400 mt-0.5">
                    {t.originalPrice} {order.originalPrice} {order.currency} ({t.rate}{' '}
                    {order.exchangeRate})
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <p className="font-bold tabular-nums">{formatTwd(order.totalCostTwd)}</p>
                <button
                  onClick={() => handleDelete(order.id)}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  aria-label="Delete"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}