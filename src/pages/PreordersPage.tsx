import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/database'
import {
  cancelPreorder,
  recordPreorderPayment,
  updateDeliveryStatus,
} from '../db/repository'
import { useI18n } from '../i18n/I18nContext'
import type { DeliveryStatus } from '../types/models'
import { formatTwd, todayString } from '../utils/format'

interface PreordersPageProps {
  onGoAdd: () => void
}

export function PreordersPage({ onGoAdd }: PreordersPageProps) {
  const { dict } = useI18n()
  const t = dict.preorders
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
    return <p className="text-sm text-slate-500">{dict.loading}</p>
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
    if (!window.confirm(`確定要取消預購「${name}」嗎？ / Cancel "${name}"?`)) {
      return
    }
    let refundPaid = false
    if (paidTwd > 0) {
      refundPaid = window.confirm(
        `已付 ${formatTwd(paidTwd)}：按「確定」＝已退還款項（Refunded）；按「取消」＝訂金不退還（Non-refundable）。`,
      )
    }
    await cancelPreorder(orderId, refundPaid, todayString())
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800">
        {([
          ['active', t.tabActive],
          ['paid_off', t.tabPaid],
          ['cancelled', t.tabCancelled],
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
          <p className="text-sm text-slate-500 dark:text-slate-400">{t.empty}</p>
          <button
            onClick={onGoAdd}
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium"
          >
            {t.addBtn}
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
                        {dict.paymentStatus[order.paymentStatus]}
                      </span>
                      <span className="text-xs text-slate-400">
                        {dict.categories[order.category]}
                      </span>
                    </div>
                    <h3 className="font-semibold">{order.name}</h3>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 space-x-3">
                      {order.expectedBalanceDate && (
                        <span>{t.expectedBalance}: {order.expectedBalanceDate}</span>
                      )}
                      {order.expectedReleaseDate && (
                        <span>{t.expectedRelease}: {order.expectedReleaseDate}</span>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold tabular-nums">{formatTwd(order.totalCostTwd)}</p>
                    {isActive && (
                      <p className="text-xs text-amber-600 dark:text-amber-400 tabular-nums">
                        {t.remaining} {formatTwd(remaining)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 rounded-full transition-all"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>{t.paid} {formatTwd(paid)}</span>
                    <span>{percent}%</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {order.paymentStatus !== 'cancelled' && (
                    <select
                      value={order.deliveryStatus}
                      onChange={(e) =>
                        updateDeliveryStatus(order.id, e.target.value as DeliveryStatus)
                      }
                      className="text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5"
                    >
                      <option value="not_shipped">{dict.deliveryStatus.not_shipped}</option>
                      <option value="shipped">{dict.deliveryStatus.shipped}</option>
                      <option value="arrived">{dict.deliveryStatus.arrived}</option>
                    </select>
                  )}

                  {isActive && (
                    <div className="flex gap-2 ml-auto">
                      <button
                        onClick={() => openPayForm(order.id, remaining)}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
                      >
                        {t.recordPayment}
                      </button>
                      <button
                        onClick={() => handleCancel(order.id, order.name, paid)}
                        className="px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-medium"
                      >
                        {t.cancelPreorder}
                      </button>
                    </div>
                  )}
                </div>

                {payingOrderId === order.id && (
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3 space-y-2 border border-slate-200 dark:border-slate-700">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="number"
                        min="1"
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        placeholder={t.payAmountPlaceholder}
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
                        className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm"
                      >
                        <option value="銀行轉帳">銀行轉帳 / Bank</option>
                        <option value="信用卡">信用卡 / Card</option>
                        <option value="LINE Pay">LINE Pay</option>
                        <option value="現金">現金 / Cash</option>
                      </select>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => setPayingOrderId(null)}
                        className="px-3 py-1.5 text-xs text-slate-500"
                      >
                        {t.cancelBtn}
                      </button>
                      <button
                        onClick={() => handleConfirmPay(order.id)}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium"
                      >
                        {t.confirmPay}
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