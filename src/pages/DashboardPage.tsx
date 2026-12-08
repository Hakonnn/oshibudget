import { AlertTriangle, CalendarClock, Plus } from 'lucide-react'
import type { PageKey } from '../components/Layout'
import { useBudgetData } from '../hooks/useBudgetData'
import { useI18n } from '../i18n/I18nContext'
import { currentMonthString, formatTwd } from '../utils/format'

interface DashboardPageProps {
  onNavigate: (page: PageKey) => void
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { dict } = useI18n()
  const t = dict.dashboard
  const thisMonth = currentMonthString()
  const data = useBudgetData(thisMonth)

  if (!data) return <p className="text-sm text-slate-500">{dict.loading}</p>

  const { summary, orders, payments } = data
  const usagePercent = Math.round(summary.monthUsageRate * 100)
  const isOverBudget = summary.availableBudgetTwd < 0

  const upcomingPreorders = orders
    .filter(
      (o) =>
        o.kind === 'preorder' &&
        o.paymentStatus !== 'paid_off' &&
        o.paymentStatus !== 'cancelled' &&
        o.expectedBalanceDate,
    )
    .map((o) => {
      const paid = payments
        .filter((p) => p.orderId === o.id)
        .reduce((sum, p) => sum + p.amountTwd, 0)
      return { ...o, remainingTwd: Math.max(0, o.totalCostTwd - paid) }
    })
    .sort((a, b) =>
      (a.expectedBalanceDate ?? '').localeCompare(b.expectedBalanceDate ?? ''),
    )
    .slice(0, 5)

  const recentOrders = orders.slice(0, 5)

  return (
    <div className="space-y-4">
      <section
        className={`rounded-2xl p-5 text-white shadow-sm ${
          isOverBudget
            ? 'bg-linear-to-br from-rose-600 to-rose-500'
            : 'bg-linear-to-br from-indigo-600 to-violet-600'
        }`}
      >
        <div className="flex items-center justify-between">
          <p className="text-sm opacity-90">
            {t.availableBudget} ({thisMonth})
          </p>
          <button
            onClick={() => onNavigate('add')}
            className="flex items-center gap-1 px-3 py-1 rounded-full bg-white/20 hover:bg-white/30 text-xs font-medium transition"
          >
            <Plus className="w-3.5 h-3.5" /> {t.quickAdd}
          </button>
        </div>
        <p className="text-3xl sm:text-4xl font-bold mt-2 tabular-nums">
          {formatTwd(summary.availableBudgetTwd)}
        </p>
        {isOverBudget && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs bg-white/20 px-2.5 py-1 rounded-lg">
            <AlertTriangle className="w-3.5 h-3.5" />
            {t.overspent} {formatTwd(summary.overspentTwd)}
          </p>
        )}
        <p className="text-xs opacity-80 mt-3 tabular-nums">
          {t.formulaCumulative} {formatTwd(summary.cumulativeBudgetTwd)} −{' '}
          {t.formulaPaid} {formatTwd(summary.cumulativePaidTwd)} −{' '}
          {t.formulaCommitment} {formatTwd(summary.unpaidCommitmentTwd)}
        </p>
      </section>

      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: t.monthBudget, value: formatTwd(summary.monthBudgetTwd), accent: '' },
          { label: t.monthPaid, value: formatTwd(summary.monthPaidTwd), accent: '' },
          {
            label: t.unpaidCommitment,
            value: formatTwd(summary.unpaidCommitmentTwd),
            accent: 'text-amber-600 dark:text-amber-400',
          },
          { label: t.yearPaid, value: formatTwd(summary.yearPaidTwd), accent: '' },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">{card.label}</p>
            <p className={`text-lg font-bold mt-1 tabular-nums ${card.accent}`}>
              {card.value}
            </p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">{t.monthUsage}</span>
          <span
            className={`font-bold tabular-nums ${
              usagePercent > 100
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-indigo-600 dark:text-indigo-400'
            }`}
          >
            {usagePercent}%
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              usagePercent > 100 ? 'bg-rose-500' : 'bg-indigo-500'
            }`}
            style={{ width: `${Math.min(100, usagePercent)}%` }}
          />
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums pt-1">
          {t.yearRemaining}: {formatTwd(summary.yearRemainingTwd)}
        </p>
      </section>

      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-sm flex items-center gap-1.5">
            <CalendarClock className="w-4 h-4 text-amber-500" />
            {t.upcomingTitle}
          </h2>
          <button
            onClick={() => onNavigate('preorders')}
            className="text-xs text-indigo-600 dark:text-indigo-400 font-medium"
          >
            {t.viewAll}
          </button>
        </div>
        {upcomingPreorders.length === 0 ? (
          <p className="text-xs text-slate-400">{t.noUpcoming}</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {upcomingPreorders.map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between text-sm">
                <div className="min-w-0 pr-3">
                  <p className="font-medium truncate">{item.name}</p>
                  <p className="text-xs text-slate-400">
                    {t.expectedBalance}: {item.expectedBalanceDate}
                  </p>
                </div>
                <p className="font-semibold text-amber-600 dark:text-amber-400 tabular-nums shrink-0">
                  {formatTwd(item.remainingTwd)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-sm">{t.recentTitle}</h2>
          <button
            onClick={() => onNavigate('expenses')}
            className="text-xs text-indigo-600 dark:text-indigo-400 font-medium"
          >
            {t.viewAll}
          </button>
        </div>
        {recentOrders.length === 0 ? (
          <p className="text-xs text-slate-400">{t.noRecent}</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentOrders.map((order) => (
              <div key={order.id} className="py-2.5 flex items-center justify-between text-sm">
                <div className="min-w-0 pr-3">
                  <p className="font-medium truncate">{order.name}</p>
                  <p className="text-xs text-slate-400">
                    {order.orderDate} · {dict.categories[order.category]}
                  </p>
                </div>
                <p className="font-semibold tabular-nums shrink-0">
                  {formatTwd(order.totalCostTwd)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}