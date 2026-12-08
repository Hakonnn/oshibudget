import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js'
import { Bar, Doughnut, Line } from 'react-chartjs-2'
import { db } from '../db/database'
import { buildAnalytics } from '../domain/analytics'
import { useBudgetData } from '../hooks/useBudgetData'
import { useI18n } from '../i18n/I18nContext'
import { currentMonthString, formatTwd } from '../utils/format'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
)

const PALETTE = [
  '#6366f1',
  '#f59e0b',
  '#ec4899',
  '#10b981',
  '#3b82f6',
  '#8b5cf6',
  '#ef4444',
]

export function AnalyticsPage() {
  const { dict } = useI18n()
  const t = dict.analytics
  const [year, setYear] = useState(() => Number(currentMonthString().slice(0, 4)))
  const budgetData = useBudgetData(`${year}-12`)
  const oshis = useLiveQuery(() => db.oshis.toArray(), [])

  if (!budgetData || !oshis) {
    return <p className="text-sm text-slate-500">{t.loading}</p>
  }

  const { orders, payments, summary } = budgetData

  if (payments.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500">
        {t.empty}
      </div>
    )
  }

  const stats = buildAnalytics({ year, orders, payments, oshis })
  const yearUsageRate =
    summary.yearBudgetTwd > 0
      ? Math.round((summary.yearPaidTwd / summary.yearBudgetTwd) * 100)
      : 0
  const categoryMap = dict.categories as Record<string, string>
  const translatedCategories = stats.categoryLabels.map((c) => categoryMap[c] ?? c)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-base">
          {year} {t.yearTitle}
        </h2>
        <div className="flex items-center gap-2 text-sm">
          <button
            onClick={() => setYear((y) => y - 1)}
            className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700"
          >
            ←
          </button>
          <span className="font-semibold tabular-nums">{year}</span>
          <button
            onClick={() => setYear((y) => y + 1)}
            className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700"
          >
            →
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500">{t.yearUsageRate}</p>
          <p className="text-lg font-bold mt-1 tabular-nums">{yearUsageRate}%</p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500">{t.avgMonthly}</p>
          <p className="text-lg font-bold mt-1 tabular-nums">
            {formatTwd(stats.averageMonthlyPaid)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500">{t.peakMonth}</p>
          <p className="text-lg font-bold mt-1">{stats.peakMonthLabel}</p>
        </div>
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
        <h3 className="text-sm font-semibold mb-3">
          {t.monthlyTrend} ({year})
        </h3>
        <Line
          data={{
            labels: Array.from({ length: 12 }, (_, i) => `${i + 1}`),
            datasets: [
              {
                label: t.paidLabel,
                data: stats.monthlyTotals,
                borderColor: '#6366f1',
                backgroundColor: 'rgba(99, 102, 241, 0.15)',
                tension: 0.3,
              },
            ],
          }}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <h3 className="text-sm font-semibold mb-3">{t.categoryRatio}</h3>
          <Doughnut
            data={{
              labels: translatedCategories,
              datasets: [{ data: stats.categoryValues, backgroundColor: PALETTE }],
            }}
          />
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <h3 className="text-sm font-semibold mb-3">{t.oshiRatio}</h3>
          <Doughnut
            data={{
              labels: stats.oshiLabels,
              datasets: [{ data: stats.oshiValues, backgroundColor: PALETTE }],
            }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <h3 className="text-sm font-semibold mb-3">{t.yearlyTrend}</h3>
          <Bar
            data={{
              labels: stats.yearlyLabels,
              datasets: [
                {
                  label: t.yearPaidLabel,
                  data: stats.yearlyValues,
                  backgroundColor: '#3b82f6',
                },
              ],
            }}
          />
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <h3 className="text-sm font-semibold mb-3">{t.regularVsPreorder}</h3>
          <Bar
            data={{
              labels: [t.regularLabel, t.preorderLabel],
              datasets: [
                {
                  label: t.totalPaidLabel,
                  data: [stats.regularPaid, stats.preorderPaid],
                  backgroundColor: ['#10b981', '#f59e0b'],
                },
              ],
            }}
          />
        </div>
      </div>
    </div>
  )
}