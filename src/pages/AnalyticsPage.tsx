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
  const [year, setYear] = useState(() => Number(currentMonthString().slice(0, 4)))
  const budgetData = useBudgetData(`${year}-12`)
  const oshis = useLiveQuery(() => db.oshis.toArray(), [])

  if (!budgetData || !oshis) {
    return <p className="text-sm text-slate-500">載入統計中...</p>
  }

  const { orders, payments, summary } = budgetData

  if (payments.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500">
        目前還沒有實際付款紀錄，新增消費後這裡會自動產生真實統計圖表。
      </div>
    )
  }

  const stats = buildAnalytics({ year, orders, payments, oshis })
  const yearUsageRate =
    summary.yearBudgetTwd > 0
      ? Math.round((summary.yearPaidTwd / summary.yearBudgetTwd) * 100)
      : 0

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-base">{year} 年消費統計</h2>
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

      {/* 關鍵指標卡 */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500">年度預算使用率</p>
          <p className="text-lg font-bold mt-1 tabular-nums">{yearUsageRate}%</p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500">平均每月消費</p>
          <p className="text-lg font-bold mt-1 tabular-nums">
            {formatTwd(stats.averageMonthlyPaid)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500">最高消費月份</p>
          <p className="text-lg font-bold mt-1">{stats.peakMonthLabel}</p>
        </div>
      </div>

      {/* 每月消費趨勢 */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
        <h3 className="text-sm font-semibold mb-3">每月消費趨勢（{year} 年）</h3>
        <Line
          data={{
            labels: Array.from({ length: 12 }, (_, i) => `${i + 1}月`),
            datasets: [
              {
                label: '實付金額 (TWD)',
                data: stats.monthlyTotals,
                borderColor: '#6366f1',
                backgroundColor: 'rgba(99, 102, 241, 0.15)',
                tension: 0.3,
              },
            ],
          }}
        />
      </div>

      {/* 分類佔比 & 收藏對象佔比 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <h3 className="text-sm font-semibold mb-3">各類商品消費比例</h3>
          <Doughnut
            data={{
              labels: stats.categoryLabels,
              datasets: [{ data: stats.categoryValues, backgroundColor: PALETTE }],
            }}
          />
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <h3 className="text-sm font-semibold mb-3">不同收藏對象消費比例</h3>
          <Doughnut
            data={{
              labels: stats.oshiLabels,
              datasets: [{ data: stats.oshiValues, backgroundColor: PALETTE }],
            }}
          />
        </div>
      </div>

      {/* 每年趨勢 & 一般 vs 預購比較 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <h3 className="text-sm font-semibold mb-3">每年消費趨勢</h3>
          <Bar
            data={{
              labels: stats.yearlyLabels,
              datasets: [
                {
                  label: '年度實付 (TWD)',
                  data: stats.yearlyValues,
                  backgroundColor: '#3b82f6',
                },
              ],
            }}
          />
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <h3 className="text-sm font-semibold mb-3">一般商品 vs 預購商品</h3>
          <Bar
            data={{
              labels: ['一般商品', '預購商品'],
              datasets: [
                {
                  label: '累積實付 (TWD)',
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