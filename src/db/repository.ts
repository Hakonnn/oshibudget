import { db } from './database'
import type { MonthlyBudget, Order, Oshi, Payment } from '../types/models'

/** 1. 新增一筆一般消費（同時建立 Order 與全額 Payment） */
export async function createRegularOrder(
  orderInput: Omit<Order, 'id' | 'kind' | 'paymentStatus'>,
  paymentInfo: { paidDate: string; paymentMethod: string },
): Promise<Order> {
  const order: Order = {
    ...orderInput,
    id: crypto.randomUUID(),
    kind: 'regular',
    paymentStatus: 'paid_off',
  }

  const payment: Payment = {
    id: crypto.randomUUID(),
    orderId: order.id,
    type: 'full',
    amountTwd: order.totalCostTwd,
    paidDate: paymentInfo.paidDate,
    paymentMethod: paymentInfo.paymentMethod,
    note: '',
  }

  await db.transaction('rw', db.orders, db.payments, async () => {
    await db.orders.add(order)
    await db.payments.add(payment)
  })

  return order
}

/** 2. 刪除一筆訂單，並連帶刪除底下的所有付款紀錄 */
export async function deleteOrderWithPayments(orderId: string): Promise<void> {
  await db.transaction('rw', db.orders, db.payments, async () => {
    await db.payments.where('orderId').equals(orderId).delete()
    await db.orders.delete(orderId)
  })
}

/** 3. 新增或修改某個月份的自訂預算 */
export async function upsertMonthlyBudget(budget: MonthlyBudget): Promise<void> {
  await db.monthlyBudgets.put(budget)
}

/** 4. 新增收藏對象（推） */
export async function createOshi(name: string, color: string): Promise<Oshi> {
  const oshi: Oshi = {
    id: crypto.randomUUID(),
    name: name.trim(),
    color,
    createdAt: new Date().toISOString(),
  }
  await db.oshis.add(oshi)
  return oshi
}