import { db } from './database'
import { supabase } from '../lib/supabase'
import type { MonthlyBudget, Order, Oshi, Payment } from '../types/models'
import { currentMonthString } from '../utils/format'

/** 取得目前登入中的使用者 ID（未登入或離線模式回傳 null） */
export async function getCurrentUserId(): Promise<string | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data.session?.user?.id ?? null
}

/** 1. 將本地 IndexedDB 所有資料上傳同步到 Supabase */
export async function pushLocalToCloud(userId: string): Promise<void> {
  if (!supabase) return

  const [oshis, orders, payments, budgets, settingsRows] = await Promise.all([
    db.oshis.toArray(),
    db.orders.toArray(),
    db.payments.toArray(),
    db.monthlyBudgets.toArray(),
    db.settings.toArray(),
  ])

  if (oshis.length > 0) {
    const { error } = await supabase.from('oshis').upsert(
      oshis.map((o) => ({
        id: o.id,
        user_id: userId,
        name: o.name,
        color: o.color,
        created_at: o.createdAt,
      })),
    )
    if (error) throw error
  }

  if (orders.length > 0) {
    const { error } = await supabase.from('orders').upsert(
      orders.map((o) => ({
        id: o.id,
        user_id: userId,
        kind: o.kind,
        name: o.name,
        oshi_id: o.oshiId ?? null,
        category: o.category,
        original_price: o.originalPrice,
        currency: o.currency,
        exchange_rate: o.exchangeRate,
        converted_price_twd: o.convertedPriceTwd,
        shipping_twd: o.shippingTwd,
        proxy_fee_twd: o.proxyFeeTwd,
        customs_twd: o.customsTwd,
        other_fee_twd: o.otherFeeTwd,
        total_cost_twd: o.totalCostTwd,
        order_date: o.orderDate,
        payment_status: o.paymentStatus,
        expected_balance_date: o.expectedBalanceDate ?? null,
        expected_release_date: o.expectedReleaseDate ?? null,
        delivery_status: o.deliveryStatus,
        note: o.note,
      })),
    )
    if (error) throw error
  }

  if (payments.length > 0) {
    const { error } = await supabase.from('payments').upsert(
      payments.map((p) => ({
        id: p.id,
        user_id: userId,
        order_id: p.orderId,
        type: p.type,
        amount_twd: p.amountTwd,
        paid_date: p.paidDate,
        payment_method: p.paymentMethod,
        note: p.note,
      })),
    )
    if (error) throw error
  }

  if (budgets.length > 0) {
    const { error } = await supabase.from('monthly_budgets').upsert(
      budgets.map((b) => ({
        user_id: userId,
        month_key: b.monthKey,
        amount_twd: b.amountTwd,
        note: b.note ?? null,
      })),
    )
    if (error) throw error
  }

  const settingsMap = new Map(settingsRows.map((r) => [r.key, r.value]))
  const { error: settingsErr } = await supabase.from('user_settings').upsert({
    user_id: userId,
    default_monthly_budget_twd: Number(settingsMap.get('defaultMonthlyBudgetTwd') ?? 5000),
    budget_start_month: String(settingsMap.get('budgetStartMonth') ?? currentMonthString()),
  })
  if (settingsErr) throw settingsErr
}

/** 2. 從 Supabase 拉取雲端資料覆蓋到本地；若雲端是空的則反向把本地上傳 */
export async function syncCloudWithLocal(userId: string): Promise<'pulled' | 'pushed'> {
  if (!supabase) return 'pushed'

  const [oshisRes, ordersRes, paymentsRes, budgetsRes, settingsRes] = await Promise.all([
    supabase.from('oshis').select('*'),
    supabase.from('orders').select('*'),
    supabase.from('payments').select('*'),
    supabase.from('monthly_budgets').select('*'),
    supabase.from('user_settings').select('*').maybeSingle(),
  ])

  if (oshisRes.error) throw oshisRes.error
  if (ordersRes.error) throw ordersRes.error
  if (paymentsRes.error) throw paymentsRes.error
  if (budgetsRes.error) throw budgetsRes.error
  if (settingsRes.error) throw settingsRes.error

  const cloudHasData =
    (oshisRes.data?.length ?? 0) > 0 ||
    (ordersRes.data?.length ?? 0) > 0 ||
    (budgetsRes.data?.length ?? 0) > 0

  if (!cloudHasData) {
    await pushLocalToCloud(userId)
    return 'pushed'
  }

  const oshis: Oshi[] = (oshisRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    color: r.color,
    createdAt: r.created_at,
  }))

  const orders: Order[] = (ordersRes.data ?? []).map((r) => ({
    id: r.id,
    kind: r.kind,
    name: r.name,
    oshiId: r.oshi_id ?? undefined,
    category: r.category,
    originalPrice: Number(r.original_price),
    currency: r.currency,
    exchangeRate: Number(r.exchange_rate),
    convertedPriceTwd: r.converted_price_twd,
    shippingTwd: r.shipping_twd,
    proxyFeeTwd: r.proxy_fee_twd,
    customsTwd: r.customs_twd,
    otherFeeTwd: r.other_fee_twd,
    totalCostTwd: r.total_cost_twd,
    orderDate: r.order_date,
    paymentStatus: r.payment_status,
    expectedBalanceDate: r.expected_balance_date ?? undefined,
    expectedReleaseDate: r.expected_release_date ?? undefined,
    deliveryStatus: r.delivery_status,
    note: r.note ?? '',
  }))

  const payments: Payment[] = (paymentsRes.data ?? []).map((r) => ({
    id: r.id,
    orderId: r.order_id,
    type: r.type,
    amountTwd: r.amount_twd,
    paidDate: r.paid_date,
    paymentMethod: r.payment_method,
    note: r.note ?? '',
  }))

  const budgets: MonthlyBudget[] = (budgetsRes.data ?? []).map((r) => ({
    monthKey: r.month_key,
    amountTwd: r.amount_twd,
    note: r.note ?? undefined,
  }))

  await db.transaction(
    'rw',
    [db.oshis, db.orders, db.payments, db.monthlyBudgets, db.settings],
    async () => {
      await Promise.all([
        db.oshis.clear(),
        db.orders.clear(),
        db.payments.clear(),
        db.monthlyBudgets.clear(),
      ])
      if (oshis.length) await db.oshis.bulkAdd(oshis)
      if (orders.length) await db.orders.bulkAdd(orders)
      if (payments.length) await db.payments.bulkAdd(payments)
      if (budgets.length) await db.monthlyBudgets.bulkAdd(budgets)
      if (settingsRes.data) {
        await db.settings.bulkPut([
          {
            key: 'defaultMonthlyBudgetTwd',
            value: settingsRes.data.default_monthly_budget_twd,
          },
          { key: 'budgetStartMonth', value: settingsRes.data.budget_start_month },
        ])
      }
    },
  )

  return 'pulled'
}

/** 3. 背景安全推送（離線時靜默略過，不影響本地記帳） */
export async function syncInBackground(): Promise<void> {
  try {
    const userId = await getCurrentUserId()
    if (userId) await pushLocalToCloud(userId)
  } catch {
    // 離線時忽略網路錯誤
  }
}

/** 4. 雲端同步刪除（訂單／月份預算／收藏對象） */
export async function deleteCloudRow(
  table: 'orders' | 'oshis' | 'monthly_budgets',
  column: string,
  value: string,
): Promise<void> {
  try {
    if (!supabase) return
    const userId = await getCurrentUserId()
    if (!userId) return
    await supabase.from(table).delete().eq(column, value)
  } catch {
    // 離線時忽略
  }
}