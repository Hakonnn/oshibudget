import { AlertTriangle, CalendarClock, Plus } from 'lucide-react'
import { useBudgetData } from '../hooks/useBudgetData'
import type { PageKey } from '../components/Layout'
import { currentMonthString, formatTwd } from '../utils/format'

interface DashboardPageProps {
  onNavigate: (page: PageKey) => void
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const thisMonth = currentMonthString()
  const data = useBudgetData(thisMonth)

  if (!data) return <p className="text-sm text-slate-500">載入中...</p>

  const { summary, orders, payments } = data
  const usagePercent = Math.round(summary.monthUsageRate * 100)
  const isOverBudget = summary.availableBudgetTwd < 0

  // 整理即將到期的未付清預購（有填預計尾款日期，依日期由近到遠排序）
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
      {/* 主視覺：目前可用預算卡片 */}
      <section
        className={`rounded-2xl p-5 text-white shadow-sm ${
          isOverBudget
            ? 'bg-gradient-to-br from-rose-600 to-rose-500'
            : 'bg-gradient-to-br from-indigo-600 to-violet-600'
        }`}
      >
        <div className="flex items-center justify-between">
          <p className="text-sm opacity-90">目前可用預算（{thisMonth}）</p>
          <button
            onClick={() => onNavigate('add')}
            className="flex items-center gap-1 px-3 py-1 rounded-full bg-white/20 hover:bg-white/30 text-xs font-medium transition"
          >
            <Plus className="w-3.5 h-3.5" /> 記一筆
          </button>
        </div>
        <p className="text-3xl sm:text-4xl font-bold mt-2 tabular-nums">
          {formatTwd(summary.availableBudgetTwd)}
        </p>
        {isOverBudget && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs bg-white/20 px-2.5 py-1 rounded-lg">
            <AlertTriangle className="w-3.5 h-3.5" />
            已超支 {formatTwd(summary.overspentTwd)}
          </p>
        )}
        <p className="text-xs opacity-80 mt-3 tabular-nums">
          歷月累積 {formatTwd(summary.cumulativeBudgetTwd)} − 累積已付{' '}
          {formatTwd(summary.cumulativePaidTwd)} − 未付預購承諾{' '}
          {formatTwd(summary.unpaidCommitmentTwd)}
        </p>
      </section>

      {/* 四大關鍵指標卡 */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: '當月預算', value: formatTwd(summary.monthBudgetTwd), accent: '' },
          { label: '當月已付款', value: formatTwd(summary.monthPaidTwd), accent: '' },
          {
            label: '未付預購承諾',
            value: formatTwd(summary.unpaidCommitmentTwd),
            accent: 'text-amber-600 dark:text-amber-400',
          },
          { label: '年度累積支出', value: formatTwd(summary.yearPaidTwd), accent: '' },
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

      {/* 當月預算使用比例 */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">當月預算使用比例</span>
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
        {/* 這裡就是你要加的新增區塊 */}
        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums pt-1">
          本年度剩餘額度：{formatTwd(summary.yearRemainingTwd)}
        </p>
      </section>

      {/* 即將到期的預購尾款 */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-sm flex items-center gap-1.5">
            <CalendarClock className="w-4 h-4 text-amber-500" />
            即將到期的預購尾款
          </h2>
          <button
            onClick={() => onNavigate('preorders')}
            className="text-xs text-indigo-600 dark:text-indigo-400 font-medium"
          >
            查看全部
          </button>
        </div>
        {upcomingPreorders.length === 0 ? (
          <p className="text-xs text-slate-400">目前沒有排定尾款日期的預購商品。</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {upcomingPreorders.map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between text-sm">
                <div className="min-w-0 pr-3">
                  <p className="font-medium truncate">{item.name}</p>
                  <p className="text-xs text-slate-400">預計尾款日：{item.expectedBalanceDate}</p>
                </div>
                <p className="font-semibold text-amber-600 dark:text-amber-400 tabular-nums shrink-0">
                  {formatTwd(item.remainingTwd)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 最近消費紀錄 */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-sm">最近消費紀錄</h2>
          <button
            onClick={() => onNavigate('expenses')}
            className="text-xs text-indigo-600 dark:text-indigo-400 font-medium"
          >
            查看全部
          </button>
        </div>
        {recentOrders.length === 0 ? (
          <p className="text-xs text-slate-400">還沒有任何消費紀錄，點右上角「記一筆」開始吧！</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentOrders.map((order) => (
              <div key={order.id} className="py-2.5 flex items-center justify-between text-sm">
                <div className="min-w-0 pr-3">
                  <p className="font-medium truncate">{order.name}</p>
                  <p className="text-xs text-slate-400">
                    {order.orderDate} · {order.category}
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