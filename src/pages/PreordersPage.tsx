import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/database'
import {
  cancelPreorder,
  recordPreorderPayment,
  updateDeliveryStatus,
} from '../db/repository'
import type { DeliveryStatus, PaymentStatus } from '../types/models'
import { formatTwd, todayString } from '../utils/format'

const STATUS_LABEL: Record<PaymentStatus, string> = {
  unpaid: '尚未付款',
  deposit_paid: '已付訂金',
  partial: '部分付款',
  paid_off: '已付清',
  cancelled: '已取消',
}

interface PreordersPageProps {
  onGoAdd: () => void
}

export function PreordersPage({ onGoAdd }: PreordersPageProps) {
  const [tab, setTab] = useState<'active' | 'paid_off' | 'cancelled'>('active')
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null)
  const [payAmount, setPayAmount] = useState('')
  const [payDate, setPayDate] = useState(todayString())
  const [payMethod, setPayMethod] = useState('銀行轉帳')

  const orders = useLiveQuery(
    () => db.orders.where('kind').equals('preorder').reverse().sortBy('orderDate'),
    [],
  )
  const payments = useLiveQuery(() => db.payments.toArray(), [])

  if (!orders || !payments) {
    return <p className="text-sm text-slate-500">載入中...</p>
  }

  const filtered = orders.filter((o) => {
    if (tab === 'active') {
      return o.paymentStatus !== 'paid_off' && o.paymentStatus !== 'cancelled'
    }
    return o.paymentStatus === tab
  })

  function getPaidTotal(orderId: string): number {
    return payments!
      .filter((p) => p.orderId === orderId)
      .reduce((sum, p) => sum + p.amountTwd, 0)
  }

  function openPayForm(orderId: string, remaining: number) {
    setPayingOrderId(orderId)
    setPayAmount(String(remaining))
    setPayDate(todayString())
  }

  async function handleConfirmPay(orderId: string) {
    const amount = Number(payAmount) || 0
    if (amount <= 0) return
    await recordPreorderPayment(orderId, {
      amountTwd: amount,
      paidDate: payDate,
      paymentMethod: payMethod,
    })
    setPayingOrderId(null)
    setPayAmount('')
  }

  async function handleCancel(orderId: string, name: string, paidTwd: number) {
    if (!window.confirm(`確定要取消預購「${name}」嗎？未付款承諾將立即釋放。`)) {
      return
    }
    let refundPaid = false
    if (paidTwd > 0) {
      refundPaid = window.confirm(
        `此商品已付款 ${formatTwd(paidTwd)}。\n按「確定」＝已退還款項（將沖銷支出）；\n按「取消」＝訂金不退還（保留已付支出）。`,
      )
    }
    await cancelPreorder(orderId, refundPaid, todayString())
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800">
        {([
          ['active', '進行中'],
          ['paid_off', '已付清'],
          ['cancelled', '已取消'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`py-2 rounded-lg text-sm font-semibold transition ${
              tab === key
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-3">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            這個分類目前沒有預購商品。
          </p>
          <button
            onClick={onGoAdd}
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium"
          >
            新增預購商品
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => {
            const paid = getPaidTotal(order.id)
            const remaining = Math.max(0, order.totalCostTwd - paid)
            const percent =
              order.totalCostTwd > 0
                ? Math.min(100, Math.round((paid / order.totalCostTwd) * 100))
                : 0
            const isActive =
              order.paymentStatus !== 'paid_off' &&
              order.paymentStatus !== 'cancelled'

            return (
              <div
                key={order.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300 font-medium">
                        {STATUS_LABEL[order.paymentStatus]}
                      </span>
                      <span className="text-xs text-slate-400">{order.category}</span>
                    </div>
                    <h3 className="font-semibold">{order.name}</h3>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 space-x-3">
                      {order.expectedBalanceDate && (
                        <span>預計尾款：{order.expectedBalanceDate}</span>
                      )}
                      {order.expectedReleaseDate && (
                        <span>預計發售：{order.expectedReleaseDate}</span>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold tabular-nums">{formatTwd(order.totalCostTwd)}</p>
                    {isActive && (
                      <p className="text-xs text-amber-600 dark:text-amber-400 tabular-nums">
                        剩餘 {formatTwd(remaining)}
                      </p>
                    )}
                  </div>
                </div>

                {/* 付款進度條 */}
                <div className="space-y-1">
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 rounded-full transition-all"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>已付 {formatTwd(paid)}</span>
                    <span>{percent}%</span>
                  </div>
                </div>

                {/* 到貨狀態與操作按鈕 */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {order.paymentStatus !== 'cancelled' && (
                    <select
                      value={order.deliveryStatus}
                      onChange={(e) =>
                        updateDeliveryStatus(order.id, e.target.value as DeliveryStatus)
                      }
                      className="text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5"
                    >
                      <option value="not_shipped">尚未出貨</option>
                      <option value="shipped">已出貨</option>
                      <option value="arrived">已到貨</option>
                    </select>
                  )}

                  {isActive && (
                    <div className="flex gap-2 ml-auto">
                      <button
                        onClick={() => openPayForm(order.id, remaining)}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
                      >
                        登記付款
                      </button>
                      <button
                        onClick={() => handleCancel(order.id, order.name, paid)}
                        className="px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-medium"
                      >
                        取消預購
                      </button>
                    </div>
                  )}
                </div>

                {/* 展開登記付款小表單 */}
                {payingOrderId === order.id && (
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3 space-y-2 border border-slate-200 dark:border-slate-700">
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="number"
                        min="1"
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        placeholder="付款金額"
                        className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm"
                      />
                      <input
                        type="date"
                        value={payDate}
                        onChange={(e) => setPayDate(e.target.value)}
                        className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm"
                      />
                      <select
                        value={payMethod}
                        onChange={(e) => setPayMethod(e.target.value)}
                        className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1.5 text-sm"
                      >
                        <option value="銀行轉帳">銀行轉帳</option>
                        <option value="信用卡">信用卡</option>
                        <option value="LINE Pay">LINE Pay</option>
                        <option value="現金">現金</option>
                      </select>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => setPayingOrderId(null)}
                        className="px-3 py-1.5 text-xs text-slate-500"
                      >
                        取消
                      </button>
                      <button
                        onClick={() => handleConfirmPay(order.id)}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium"
                      >
                        確認入帳
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}