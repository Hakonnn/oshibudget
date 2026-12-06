import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { db } from './database'
import {
  createOshi,
  createPreorder,
  createRegularOrder,
  deleteOrderWithPayments,
  recordPreorderPayment,
  upsertMonthlyBudget,
} from './repository'

describe('IndexedDB 本地資料庫層', () => {
  beforeEach(async () => {
    await db.orders.clear()
    await db.payments.clear()
    await db.monthlyBudgets.clear()
    await db.oshis.clear()
  })

  it('新增一般消費時，會同步建立訂單與一筆全額付款紀錄', async () => {
    const order = await createRegularOrder(
      {
        name: '周年紀念壓克力立牌',
        category: '生日／周年套組',
        originalPrice: 1500,
        currency: 'JPY',
        exchangeRate: 0.22,
        convertedPriceTwd: 330,
        shippingTwd: 100,
        proxyFeeTwd: 50,
        customsTwd: 0,
        otherFeeTwd: 0,
        totalCostTwd: 480,
        orderDate: '2026-12-01',
        deliveryStatus: 'arrived',
        note: '',
      },
      { paidDate: '2026-12-01', paymentMethod: '信用卡' },
    )

    const savedOrder = await db.orders.get(order.id)
    const savedPayments = await db.payments
      .where('orderId')
      .equals(order.id)
      .toArray()

    expect(savedOrder?.name).toBe('周年紀念壓克力立牌')
    expect(savedPayments).toHaveLength(1)
    expect(savedPayments[0].amountTwd).toBe(480)
  })

  it('刪除訂單時，關聯的付款紀錄也會一併清除', async () => {
    const order = await createRegularOrder(
      {
        name: '演唱會螢光棒',
        category: '演唱會周邊',
        originalPrice: 800,
        currency: 'TWD',
        exchangeRate: 1,
        convertedPriceTwd: 800,
        shippingTwd: 0,
        proxyFeeTwd: 0,
        customsTwd: 0,
        otherFeeTwd: 0,
        totalCostTwd: 800,
        orderDate: '2026-12-02',
        deliveryStatus: 'arrived',
        note: '',
      },
      { paidDate: '2026-12-02', paymentMethod: '現金' },
    )

    await deleteOrderWithPayments(order.id)

    expect(await db.orders.count()).toBe(0)
    expect(await db.payments.count()).toBe(0)
  })

  it('重複設定同一個月份的預算會更新而非重複新增', async () => {
    await upsertMonthlyBudget({ monthKey: '2026-12', amountTwd: 5000 })
    await upsertMonthlyBudget({ monthKey: '2026-12', amountTwd: 8000 })

    const all = await db.monthlyBudgets.toArray()
    expect(all).toHaveLength(1)
    expect(all[0].amountTwd).toBe(8000)
  })

  it('能新增收藏對象並從資料庫讀出', async () => {
    // 1. 寫入資料庫（因為要等寫完，前面必須加 await）
    await createOshi('  星街彗星  ', '#3b82f6')

    // 2. 從資料庫把所有收藏對象讀出來，變成一個陣列
    const all = await db.oshis.toArray()

    // 3. 檢查結果
    expect(all).toHaveLength(1)     // 裡面應該有幾筆資料？
    expect(all[0].name).toBe('星街彗星')   // 去掉前後空白後的名字是什麼？
  })

  it('預購付訂金後狀態為已付訂金，補齊尾款後自動變為已付清', async () => {
    // 1. 建立一筆總額 6000、先付訂金 2000 的預購單
    const order = await createPreorder(
      {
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
        orderDate: '2026-12-01',
        deliveryStatus: 'not_shipped',
        note: '',
      },
      { depositTwd: 2000, paidDate: '2026-12-01', paymentMethod: '銀行轉帳' },
    )

    // 確認剛下單時的狀態
    expect(order.paymentStatus).toBe('deposit_paid') // 提示：'deposit_paid'

    // 2. 登記尾款 4000
    await recordPreorderPayment(order.id, {
      amountTwd: 4000,
      paidDate: '2026-12-06',
      paymentMethod: '銀行轉帳',
    })

    // 3. 重新從資料庫讀出來檢查
    const updatedOrder = await db.orders.get(order.id)
    const savedPayments = await db.payments
      .where('orderId')
      .equals(order.id)
      .toArray()

    expect(updatedOrder?.paymentStatus).toBe('paid_off') // 提示：'paid_off'
    expect(savedPayments).toHaveLength(2)         // 訂金＋尾款共有幾筆？
  })
})