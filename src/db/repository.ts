import { db } from './database'
import type {
  DeliveryStatus,
  MonthlyBudget,
  Order,
  Oshi,
  Payment,
  PaymentStatus,
} from '../types/models'
import { currentMonthString } from '../utils/format'
import { deleteCloudRow, syncInBackground } from './cloudSync'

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

  void syncInBackground()
  return order
}

/** 2. 刪除一筆訂單，並連帶刪除底下的所有付款紀錄 */
export async function deleteOrderWithPayments(orderId: string): Promise<void> {
  await db.transaction('rw', db.orders, db.payments, async () => {
    await db.payments.where('orderId').equals(orderId).delete()
    await db.orders.delete(orderId)
  })
  void deleteCloudRow('orders', 'id', orderId)
}

/** 3. 新增或修改某個月份的自訂預算 */
export async function upsertMonthlyBudget(budget: MonthlyBudget): Promise<void> {
  await db.monthlyBudgets.put(budget)
  void syncInBackground()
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
  void syncInBackground()
  return oshi
}

/** 5. 新增預購商品（若有付訂金則同步寫入訂金付款紀錄） */
export async function createPreorder(
  orderInput: Omit<Order, 'id' | 'kind' | 'paymentStatus'>,
  depositInfo: {
    depositTwd: number
    paidDate: string
    paymentMethod: string
  },
): Promise<Order> {
  const deposit = Math.max(0, Math.round(depositInfo.depositTwd))
  let paymentStatus: PaymentStatus = 'unpaid'
  if (deposit >= orderInput.totalCostTwd && orderInput.totalCostTwd > 0) {
    paymentStatus = 'paid_off'
  } else if (deposit > 0) {
    paymentStatus = 'deposit_paid'
  }

  const order: Order = {
    ...orderInput,
    id: crypto.randomUUID(),
    kind: 'preorder',
    paymentStatus,
  }

  await db.transaction('rw', db.orders, db.payments, async () => {
    await db.orders.add(order)
    if (deposit > 0) {
      await db.payments.add({
        id: crypto.randomUUID(),
        orderId: order.id,
        type: paymentStatus === 'paid_off' ? 'full' : 'deposit',
        amountTwd: deposit,
        paidDate: depositInfo.paidDate,
        paymentMethod: depositInfo.paymentMethod,
        note: '預購訂金',
      })
    }
  })

  void syncInBackground()
  return order
}

/** 6. 登記預購的尾款或部分付款，並自動更新付款狀態 */
export async function recordPreorderPayment(
  orderId: string,
  input: {
    amountTwd: number
    paidDate: string
    paymentMethod: string
    note?: string
  },
): Promise<void> {
  const amount = Math.round(input.amountTwd)
  if (amount <= 0) return

  await db.transaction('rw', db.orders, db.payments, async () => {
    const order = await db.orders.get(orderId)
    if (!order || order.paymentStatus === 'cancelled') return

    const existing = await db.payments.where('orderId').equals(orderId).toArray()
    const paidBefore = existing.reduce((sum, p) => sum + p.amountTwd, 0)
    const paidAfter = paidBefore + amount
    const isPaidOff = paidAfter >= order.totalCostTwd

    await db.payments.add({
      id: crypto.randomUUID(),
      orderId,
      type: isPaidOff ? 'balance' : 'partial',
      amountTwd: amount,
      paidDate: input.paidDate,
      paymentMethod: input.paymentMethod,
      note: input.note?.trim() || (isPaidOff ? '支付尾款' : '部分付款'),
    })

    await db.orders.update(orderId, {
      paymentStatus: isPaidOff ? 'paid_off' : 'partial',
    })
  })

  void syncInBackground()
}

/** 7. 取消預購（可選擇是否將已付金額退款沖銷） */
export async function cancelPreorder(
  orderId: string,
  refundPaid: boolean,
  cancelDate: string,
): Promise<void> {
  await db.transaction('rw', db.orders, db.payments, async () => {
    const order = await db.orders.get(orderId)
    if (!order || order.paymentStatus === 'cancelled') return

    if (refundPaid) {
      const existing = await db.payments.where('orderId').equals(orderId).toArray()
      const totalPaid = existing.reduce((sum, p) => sum + p.amountTwd, 0)
      if (totalPaid > 0) {
        await db.payments.add({
          id: crypto.randomUUID(),
          orderId,
          type: 'refund',
          amountTwd: -totalPaid,
          paidDate: cancelDate,
          paymentMethod: '退款',
          note: '取消預購退還已付款項',
        })
      }
    }

    await db.orders.update(orderId, {
      paymentStatus: 'cancelled',
      deliveryStatus: 'cancelled',
    })
  })

  void syncInBackground()
}

/** 8. 更新商品到貨狀態 */
export async function updateDeliveryStatus(
  orderId: string,
  deliveryStatus: DeliveryStatus,
): Promise<void> {
  await db.orders.update(orderId, { deliveryStatus })
  void syncInBackground()
}

/** 9. 讀取預算全域設定（若尚未設定則回傳預設值） */
export async function getBudgetSettings(): Promise<{
  defaultMonthlyBudgetTwd: number
  budgetStartMonth: string
}> {
  const rows = await db.settings.toArray()
  const map = new Map(rows.map((r) => [r.key, r.value]))
  return {
    defaultMonthlyBudgetTwd: Number(map.get('defaultMonthlyBudgetTwd') ?? 5000),
    budgetStartMonth: String(
      map.get('budgetStartMonth') ?? currentMonthString(),
    ),
  }
}

/** 10. 儲存預算全域設定 */
export async function saveBudgetSettings(input: {
  defaultMonthlyBudgetTwd: number
  budgetStartMonth: string
}): Promise<void> {
  await db.settings.bulkPut([
    {
      key: 'defaultMonthlyBudgetTwd',
      value: Math.max(0, Math.round(input.defaultMonthlyBudgetTwd)),
    },
    { key: 'budgetStartMonth', value: input.budgetStartMonth },
  ])
  void syncInBackground()
}

/** 11. 移除某月份的自訂預算（恢復沿用預設月預算） */
export async function deleteMonthlyBudget(monthKey: string): Promise<void> {
  await db.monthlyBudgets.delete(monthKey)
  void deleteCloudRow('monthly_budgets', 'month_key', monthKey)
}