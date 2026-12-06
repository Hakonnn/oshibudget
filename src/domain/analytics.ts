import type { Order, Oshi, Payment } from '../types/models'

export function buildAnalytics(params: {
  year: number
  orders: Order[]
  payments: Payment[]
  oshis: Oshi[]
}) {
  const { year, orders, payments, oshis } = params
  const yearStr = String(year)

  // 1. 該年度每月實付趨勢（1~12月）
  const monthlyTotals = Array(12).fill(0) as number[]
  const yearlyMap = new Map<string, number>()

  for (const p of payments) {
    const pYear = p.paidDate.slice(0, 4)
    yearlyMap.set(pYear, (yearlyMap.get(pYear) ?? 0) + p.amountTwd)
    if (pYear === yearStr) {
      const mIndex = Number(p.paidDate.slice(5, 7)) - 1
      if (mIndex >= 0 && mIndex < 12) {
        monthlyTotals[mIndex] += p.amountTwd
      }
    }
  }

  // 2. 平均每月消費（以有消費的月份計算）與年度最高消費月份
  const activeMonths = monthlyTotals.filter((v) => v > 0)
  const totalYearPaid = monthlyTotals.reduce((a, b) => a + b, 0)
  const averageMonthlyPaid =
    activeMonths.length > 0 ? Math.round(totalYearPaid / activeMonths.length) : 0

  let peakMonthIndex = -1
  let peakMonthAmount = 0
  monthlyTotals.forEach((val, idx) => {
    if (val > peakMonthAmount) {
      peakMonthAmount = val
      peakMonthIndex = idx
    }
  })

  // 3. 依訂單歸類（排除已取消）：商品分類、收藏對象、一般 vs 預購
  const orderPaidMap = new Map<string, number>()
  for (const p of payments) {
    orderPaidMap.set(p.orderId, (orderPaidMap.get(p.orderId) ?? 0) + p.amountTwd)
  }

  const categoryMap = new Map<string, number>()
  const oshiNameMap = new Map(oshis.map((o) => [o.id, o.name]))
  const oshiMap = new Map<string, number>()
  let regularPaid = 0
  let preorderPaid = 0

  for (const o of orders) {
    if (o.paymentStatus === 'cancelled') continue
    const paid = orderPaidMap.get(o.id) ?? 0
    if (paid <= 0) continue

    categoryMap.set(o.category, (categoryMap.get(o.category) ?? 0) + paid)
    const oshiLabel = o.oshiId ? (oshiNameMap.get(o.oshiId) ?? '未指定') : '未指定'
    oshiMap.set(oshiLabel, (oshiMap.get(oshiLabel) ?? 0) + paid)

    if (o.kind === 'preorder') preorderPaid += paid
    else regularPaid += paid
  }

  const yearlyEntries = Array.from(yearlyMap.entries()).sort(([a], [b]) =>
    a.localeCompare(b),
  )

  return {
    monthlyTotals,
    yearlyLabels: yearlyEntries.map(([y]) => `${y}年`),
    yearlyValues: yearlyEntries.map(([, v]) => v),
    categoryLabels: Array.from(categoryMap.keys()),
    categoryValues: Array.from(categoryMap.values()),
    oshiLabels: Array.from(oshiMap.keys()),
    oshiValues: Array.from(oshiMap.values()),
    regularPaid,
    preorderPaid,
    averageMonthlyPaid,
    peakMonthLabel: peakMonthIndex >= 0 ? `${peakMonthIndex + 1} 月` : '無紀錄',
    peakMonthAmount,
  }
}