import { describe, it, expect } from 'vitest'
import {
  calculateBudgetSummary,
  calculateOrderCosts,
} from './budgetEngine'
import type { Order, Payment } from '../types/models'

const makePreorder = (overrides: Partial<Order> = {}): Order => ({
  id: 'order-1',
  kind: 'preorder',
  name: '1/7 比例模型',
  category: '模型／公仔',
  originalPrice: 6000,
  currency: 'TWD',
  exchangeRate: 1,
  convertedPriceTwd: 6000,
  shippingTwd: 0,
  proxyFeeTwd: 0,
  customsTwd: 0,
  otherFeeTwd: 0,
  totalCostTwd: 6000,
  orderDate: '2026-01-10',
  paymentStatus: 'deposit_paid',
  deliveryStatus: 'not_shipped',
  note: '',
  ...overrides,
})

describe('OshiBudget 核心預算引擎', () => {
  it('情境 1：一個月沒有消費，預算正確累積到下個月', () => {
    const summary = calculateBudgetSummary({
      targetMonth: '2026-02',
      startMonth: '2026-01',
      defaultMonthlyBudgetTwd: 5000,
      monthlyBudgets: [],
      orders: [],
      payments: [],
    })
    expect(summary.cumulativeBudgetTwd).toBe(10000)
    expect(summary.availableBudgetTwd).toBe(10000)
    expect(summary.overspentTwd).toBe(0)
  })

  it('情境 2：單月消費超過預算，正確顯示超支金額', () => {
    const payments: Payment[] = [
      {
        id: 'p-1',
        orderId: 'o-reg',
        type: 'full',
        amountTwd: 6500,
        paidDate: '2026-01-15',
        paymentMethod: '信用卡',
        note: '',
      },
    ]
    const summary = calculateBudgetSummary({
      targetMonth: '2026-01',
      startMonth: '2026-01',
      defaultMonthlyBudgetTwd: 5000,
      monthlyBudgets: [],
      orders: [],
      payments,
    })
    expect(summary.availableBudgetTwd).toBe(-1500)
    expect(summary.overspentTwd).toBe(1500)
  })

  it('情境 3 & 4：預購付訂金立即預留全額，半年後付尾款不重複計算', () => {
    const orders: Order[] = [makePreorder()]
    const depositOnly: Payment[] = [
      {
        id: 'p-dep',
        orderId: 'order-1',
        type: 'deposit',
        amountTwd: 2000,
        paidDate: '2026-01-10',
        paymentMethod: '轉帳',
        note: '訂金',
      },
    ]

    // 下單當月（1月）：累積預算 5000，預留 6000 -> 可用 -1000
    const jan = calculateBudgetSummary({
      targetMonth: '2026-01',
      startMonth: '2026-01',
      defaultMonthlyBudgetTwd: 5000,
      monthlyBudgets: [],
      orders,
      payments: depositOnly,
    })
    expect(jan.cumulativePaidTwd).toBe(2000)
    expect(jan.unpaidCommitmentTwd).toBe(4000)
    expect(jan.availableBudgetTwd).toBe(-1000)

    // 半年後（7月）付尾款 4000：歷月累積預算 35000，已付 6000，未付承諾歸零
    const withBalance: Payment[] = [
      ...depositOnly,
      {
        id: 'p-bal',
        orderId: 'order-1',
        type: 'balance',
        amountTwd: 4000,
        paidDate: '2026-07-10',
        paymentMethod: '轉帳',
        note: '尾款',
      },
    ]
    const jul = calculateBudgetSummary({
      targetMonth: '2026-07',
      startMonth: '2026-01',
      defaultMonthlyBudgetTwd: 5000,
      monthlyBudgets: [],
      orders: [makePreorder({ paymentStatus: 'paid_off' })],
      payments: withBalance,
    })
    expect(jul.cumulativePaidTwd).toBe(6000)
    expect(jul.unpaidCommitmentTwd).toBe(0)
    expect(jul.availableBudgetTwd).toBe(29000) // 35000 - 6000，沒有重複扣款
  })

  it('情境 5：取消預購後，釋放尚未支付的預留預算（不退訂）', () => {
    const orders: Order[] = [makePreorder({ paymentStatus: 'cancelled' })]
    const payments: Payment[] = [
      {
        id: 'p-dep',
        orderId: 'order-1',
        type: 'deposit',
        amountTwd: 2000,
        paidDate: '2026-01-10',
        paymentMethod: '轉帳',
        note: '訂金不退',
      },
    ]
    const summary = calculateBudgetSummary({
      targetMonth: '2026-02',
      startMonth: '2026-01',
      defaultMonthlyBudgetTwd: 5000,
      monthlyBudgets: [],
      orders,
      payments,
    })
    expect(summary.unpaidCommitmentTwd).toBe(0)
    expect(summary.cumulativePaidTwd).toBe(2000)
    expect(summary.availableBudgetTwd).toBe(8000) // 10000 - 2000
  })

  it('情境 7：跨年度時，預算餘額正確延續', () => {
    const summary = calculateBudgetSummary({
      targetMonth: '2027-02',
      startMonth: '2026-11',
      defaultMonthlyBudgetTwd: 5000,
      monthlyBudgets: [],
      orders: [],
      payments: [],
    })
    // 2026-11, 2026-12, 2027-01, 2027-02 共 4 個月
    expect(summary.cumulativeBudgetTwd).toBe(20000)
    expect(summary.availableBudgetTwd).toBe(20000)
  })

  it('情境 10：不同幣別正確換算並加上各項附加費用', () => {
    const costs = calculateOrderCosts({
      originalPrice: 12000, // 日幣
      exchangeRate: 0.215,
      shippingTwd: 350,
      proxyFeeTwd: 150,
      customsTwd: 100,
    })
    expect(costs.convertedPriceTwd).toBe(2580)
    expect(costs.totalCostTwd).toBe(3180)
  })

  it('練習 1：修改過去月份預算', () => {
    const summary = calculateBudgetSummary({
      targetMonth: '2026-03',
      startMonth: '2026-01',
      defaultMonthlyBudgetTwd: 5000,
      monthlyBudgets: [
        { monthKey: '2026-01', amountTwd: 8000, note: '壓歲錢加碼' },
      ],
      orders: [],
      payments: [],
    })
    expect(summary.cumulativeBudgetTwd).toBe(18000)
    expect(summary.availableBudgetTwd).toBe(18000)
    expect(summary.overspentTwd).toBe(0)
  })

  it('練習2：取消預購且訂金有退款', () => {
    const orders: Order[] = [makePreorder({ paymentStatus: 'cancelled' })]
    const payments: Payment[] = [
      {
        id: 'p-dep',
        orderId: 'order-1',
        type: 'deposit',
        amountTwd: 2000,
        paidDate: '2026-01-10',
        paymentMethod: '轉帳',
        note: '訂金不退',
      },
      {
        id: 'p-ref',
        orderId: 'order-1',
        type: 'refund',
        amountTwd: -2000,
        paidDate: '2026-01-10',
        paymentMethod: '轉帳',
        note: '訂金退還',
      },
    ]
    const summary = calculateBudgetSummary({
      targetMonth: '2026-02',
      startMonth: '2026-01',
      defaultMonthlyBudgetTwd: 5000,
      monthlyBudgets: [],
      orders,
      payments,
    })
    expect(summary.unpaidCommitmentTwd).toBe(0)
    expect(summary.cumulativePaidTwd).toBe(00)
    expect(summary.availableBudgetTwd).toBe(10000)
  })
})