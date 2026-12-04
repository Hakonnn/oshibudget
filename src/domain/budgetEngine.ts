import type {
  BudgetSummary,
  MonthlyBudget,
  Order,
  Payment,
} from '../types/models'

/** 1. 計算單筆商品換算後的台幣與實際總成本 */
export function calculateOrderCosts(input: {
  originalPrice: number
  exchangeRate: number
  shippingTwd?: number
  proxyFeeTwd?: number
  customsTwd?: number
  otherFeeTwd?: number
}) {
  const convertedPriceTwd = Math.round(input.originalPrice * input.exchangeRate)
  const shipping = Math.round(input.shippingTwd ?? 0)
  const proxyFee = Math.round(input.proxyFeeTwd ?? 0)
  const customs = Math.round(input.customsTwd ?? 0)
  const otherFee = Math.round(input.otherFeeTwd ?? 0)

  return {
    convertedPriceTwd,
    totalCostTwd: convertedPriceTwd + shipping + proxyFee + customs + otherFee,
  }
}

/** 2. 產生起訖月份之間的所有 YYYY-MM 清單（自動支援跨年度） */
export function listMonthsBetween(startMonth: string, endMonth: string): string[] {
  if (startMonth > endMonth) return []

  const [startYear, startM] = startMonth.split('-').map(Number)
  const [endYear, endM] = endMonth.split('-').map(Number)

  const months: string[] = []
  let year = startYear
  let month = startM

  while (year < endYear || (year === endYear && month <= endM)) {
    months.push(`${year}-${String(month).padStart(2, '0')}`)
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }
  return months
}

/** 3. 取得指定月份的預算（有自訂就用自訂，否則用預設值） */
export function getMonthBudgetTwd(
  monthKey: string,
  defaultMonthlyBudgetTwd: number,
  monthlyBudgets: MonthlyBudget[],
): number {
  const custom = monthlyBudgets.find((b) => b.monthKey === monthKey)
  return custom ? custom.amountTwd : defaultMonthlyBudgetTwd
}

/** 4. 計算單筆訂單截至指定月份的「尚未付款承諾」 */
export function calculateOrderUnpaidCommitment(
  order: Order,
  payments: Payment[],
  asOfMonth: string,
): number {
  if (order.kind !== 'preorder') return 0
  if (order.paymentStatus === 'cancelled') return 0
  if (order.orderDate.slice(0, 7) > asOfMonth) return 0

  const paidTwd = payments
    .filter((p) => p.orderId === order.id && p.paidDate.slice(0, 7) <= asOfMonth)
    .reduce((sum, p) => sum + p.amountTwd, 0)

  return Math.max(0, order.totalCostTwd - paidTwd)
}

/** 5. 核心彙總函式：計算儀表板與年度所需的所有預算指標 */
export function calculateBudgetSummary(params: {
  targetMonth: string
  startMonth: string
  defaultMonthlyBudgetTwd: number
  monthlyBudgets: MonthlyBudget[]
  orders: Order[]
  payments: Payment[]
}): BudgetSummary {
  const {
    targetMonth,
    startMonth,
    defaultMonthlyBudgetTwd,
    monthlyBudgets,
    orders,
    payments,
  } = params

  const monthBudgetTwd = getMonthBudgetTwd(
    targetMonth,
    defaultMonthlyBudgetTwd,
    monthlyBudgets,
  )

  const monthPaidTwd = payments
    .filter((p) => p.paidDate.slice(0, 7) === targetMonth)
    .reduce((sum, p) => sum + p.amountTwd, 0)

  const monthUsageRate = monthBudgetTwd > 0 ? monthPaidTwd / monthBudgetTwd : 0

  const months = listMonthsBetween(startMonth, targetMonth)
  const cumulativeBudgetTwd = months.reduce(
    (sum, m) => sum + getMonthBudgetTwd(m, defaultMonthlyBudgetTwd, monthlyBudgets),
    0,
  )

  const cumulativePaidTwd = payments
    .filter((p) => p.paidDate.slice(0, 7) <= targetMonth)
    .reduce((sum, p) => sum + p.amountTwd, 0)

  const unpaidCommitmentTwd = orders.reduce(
    (sum, order) =>
      sum + calculateOrderUnpaidCommitment(order, payments, targetMonth),
    0,
  )

  const availableBudgetTwd =
    cumulativeBudgetTwd - cumulativePaidTwd - unpaidCommitmentTwd
  const overspentTwd = availableBudgetTwd < 0 ? Math.abs(availableBudgetTwd) : 0

  const year = targetMonth.slice(0, 4)
  const yearMonths = listMonthsBetween(`${year}-01`, `${year}-12`)
  const yearBudgetTwd = yearMonths.reduce(
    (sum, m) => sum + getMonthBudgetTwd(m, defaultMonthlyBudgetTwd, monthlyBudgets),
    0,
  )
  const yearPaidTwd = payments
    .filter((p) => p.paidDate.slice(0, 4) === year)
    .reduce((sum, p) => sum + p.amountTwd, 0)

  return {
    monthBudgetTwd,
    monthPaidTwd,
    monthUsageRate,
    cumulativeBudgetTwd,
    cumulativePaidTwd,
    unpaidCommitmentTwd,
    availableBudgetTwd,
    overspentTwd,
    yearBudgetTwd,
    yearPaidTwd,
    yearRemainingTwd: yearBudgetTwd - yearPaidTwd,
  }
}