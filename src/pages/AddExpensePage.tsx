import { useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/database'
import { createPreorder, createRegularOrder } from '../db/repository'
import { calculateOrderCosts } from '../domain/budgetEngine'
import type { Category, OrderKind } from '../types/models'
import { fetchRateToTwd } from '../utils/exchangeRate'
import { formatTwd, todayString } from '../utils/format'

const CATEGORIES: Category[] = [
  '一般周邊',
  '生日／周年套組',
  '簽名商品',
  '模型／公仔',
  '演唱會門票',
  '演唱會周邊',
  '其他娛樂消費',
]

const CURRENCIES = ['TWD', 'JPY', 'USD', 'KRW']

interface AddExpensePageProps {
  onSaved: (kind: OrderKind) => void
}

export function AddExpensePage({ onSaved }: AddExpensePageProps) {
  // ✅ 修正 1：useLiveQuery 與 useState 要寫在元件函式裡面
  const oshis = useLiveQuery(() => db.oshis.toArray(), [])
  const [oshiId, setOshiId] = useState('')

  const [kind, setKind] = useState<OrderKind>('regular')
  const [name, setName] = useState('')
  const [category, setCategory] = useState<Category>('一般周邊')
  const [currency, setCurrency] = useState('TWD')
  const [exchangeRate, setExchangeRate] = useState('1')
  const [rateHint, setRateHint] = useState('')
  const [isFetchingRate, setIsFetchingRate] = useState(false)
  const [originalPrice, setOriginalPrice] = useState('')
  const [otherFeeTwd, setOtherFeeTwd] = useState('')
  const [orderDate, setOrderDate] = useState(todayString())
  const [paidDate, setPaidDate] = useState(todayString())
  const [paymentMethod, setPaymentMethod] = useState('信用卡')
  const [depositTwd, setDepositTwd] = useState('')
  const [expectedBalanceDate, setExpectedBalanceDate] = useState('')
  const [expectedReleaseDate, setExpectedReleaseDate] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  const costs = calculateOrderCosts({
    originalPrice: Number(originalPrice) || 0,
    exchangeRate: Number(exchangeRate) || 0,
    otherFeeTwd: Number(otherFeeTwd) || 0,
  })
  const depositAmount = Number(depositTwd) || 0
  const remainingBalance = Math.max(0, costs.totalCostTwd - depositAmount)

  async function handleCurrencyChange(code: string) {
    setCurrency(code)
    if (code === 'TWD') {
      setExchangeRate('1')
      setRateHint('')
      return
    }
    setIsFetchingRate(true)
    setRateHint('抓取即時匯率中...')
    const result = await fetchRateToTwd(code)
    setExchangeRate(String(result.rate))
    setRateHint(
      result.source === 'live'
        ? '已更新為即時匯率（可手動微調）'
        : '目前離線，已帶入上次快取／預設匯率',
    )
    setIsFetchingRate(false)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setError('請輸入商品名稱')
      return
    }
    if ((Number(originalPrice) || 0) <= 0) {
      setError('金額必須大於 0')
      return
    }
    if (kind === 'preorder' && depositAmount > costs.totalCostTwd) {
      setError('訂金金額不能大於預估總金額')
      return
    }
    setError('')

    const baseOrder = {
      name: name.trim(),
      oshiId: oshiId || undefined,
      category,
      originalPrice: Number(originalPrice),
      currency,
      exchangeRate: Number(exchangeRate) || 1,
      convertedPriceTwd: costs.convertedPriceTwd,
      shippingTwd: 0,
      proxyFeeTwd: 0,
      customsTwd: 0,
      otherFeeTwd: Number(otherFeeTwd) || 0,
      totalCostTwd: costs.totalCostTwd,
      orderDate,
      expectedBalanceDate: kind === 'preorder' && expectedBalanceDate ? expectedBalanceDate : undefined,
      expectedReleaseDate: kind === 'preorder' && expectedReleaseDate ? expectedReleaseDate : undefined,
      deliveryStatus: kind === 'preorder' ? ('not_shipped' as const) : ('arrived' as const),
      note: note.trim(),
    }

    if (kind === 'preorder') {
      await createPreorder(baseOrder, {
        depositTwd: depositAmount,
        paidDate,
        paymentMethod,
      })
    } else {
      await createRegularOrder(baseOrder, { paidDate, paymentMethod })
    }

    onSaved(kind)
  }

  const inputClass =
    'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500'

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 space-y-4"
    >
      {/* 一般消費 / 預購切換頁籤 */}
      <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
        {(['regular', 'preorder'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setKind(tab)}
            className={`py-2 rounded-lg text-sm font-semibold transition ${
              kind === tab
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {tab === 'regular' ? '一般消費' : '預購商品'}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 px-3 py-2 text-sm">
          {error}
        </div>
      )}

      <div>
        <label className="block text-sm font-medium mb-1">商品名稱 *</label>
        <input
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={kind === 'preorder' ? '例如：1/7 比例模型' : '例如：周年紀念立牌'}
        />
      </div>

      {/* ✅ 修正 2：三欄加入「收藏對象」下拉選單 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-sm font-medium mb-1">收藏對象</label>
          <select
            className={inputClass}
            value={oshiId}
            onChange={(e) => setOshiId(e.target.value)}
          >
            <option value="">未指定</option>
            {oshis?.map((o) => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">商品分類</label>
          <select
            className={inputClass}
            value={category}
            onChange={(e) => setCategory(e.target.value as Category)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">付款方式</label>
          <select
            className={inputClass}
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
          >
            <option value="信用卡">信用卡</option>
            <option value="LINE Pay">LINE Pay</option>
            <option value="現金">現金</option>
            <option value="銀行轉帳">銀行轉帳</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-sm font-medium mb-1">幣別</label>
          <select
            className={inputClass}
            value={currency}
            onChange={(e) => handleCurrencyChange(e.target.value)}
          >
            {CURRENCIES.map((code) => (
              <option key={code} value={code}>{code}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">原始金額 *</label>
          <input
            type="number"
            min="0"
            step="any"
            className={inputClass}
            value={originalPrice}
            onChange={(e) => setOriginalPrice(e.target.value)}
            placeholder="0"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">匯率</label>
          <input
            type="number"
            min="0"
            step="any"
            disabled={currency === 'TWD' || isFetchingRate}
            className={`${inputClass} disabled:opacity-60`}
            value={exchangeRate}
            onChange={(e) => setExchangeRate(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">其他費用 (TWD)</label>
          <input
            type="number"
            min="0"
            className={inputClass}
            value={otherFeeTwd}
            onChange={(e) => setOtherFeeTwd(e.target.value)}
            placeholder="0"
          />
        </div>
      </div>

      {rateHint && (
        <p className="text-xs text-indigo-600 dark:text-indigo-400">{rateHint}</p>
      )}

      {/* 預購專屬欄位 */}
      {kind === 'preorder' && (
        <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 p-4 space-y-3">
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
            預購付款與發售資訊
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">已付訂金 (TWD，未付可留空)</label>
              <input
                type="number"
                min="0"
                className={inputClass}
                value={depositTwd}
                onChange={(e) => setDepositTwd(e.target.value)}
                placeholder="0"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">預計尾款日期</label>
              <input
                type="date"
                className={inputClass}
                value={expectedBalanceDate}
                onChange={(e) => setExpectedBalanceDate(e.target.value)}
              />
            </div>
            {/* ✅ 修正 3：自由填寫預計發售時間 */}
            <div>
              <label className="block text-xs font-medium mb-1">預計發售時間</label>
              <input
                type="text"
                className={inputClass}
                value={expectedReleaseDate}
                onChange={(e) => setExpectedReleaseDate(e.target.value)}
                placeholder="例如：2027-06、2027 Q3 或 2027"
              />
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium mb-1">
            {kind === 'preorder' ? '下單日期' : '購買日期'}
          </label>
          <input type="date" className={inputClass} value={orderDate} onChange={(e) => setOrderDate(e.target.value)} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">
            {kind === 'preorder' ? '訂金付款日期' : '付款日期'}
          </label>
          <input type="date" className={inputClass} value={paidDate} onChange={(e) => setPaidDate(e.target.value)} />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium mb-1">備註</label>
        <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="選填" />
      </div>

      <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/40 p-4 space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">
            {kind === 'preorder' ? '預估總金額（立即預留預算）' : '實際總金額'}
          </span>
          <span className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
            {formatTwd(costs.totalCostTwd)}
          </span>
        </div>
        {kind === 'preorder' && (
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 pt-1">
            <span>本次實付訂金：{formatTwd(depositAmount)}</span>
            <span className="font-semibold text-amber-600 dark:text-amber-400">
              未付款承諾：{formatTwd(remainingBalance)}
            </span>
          </div>
        )}
      </div>

      <button
        type="submit"
        className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition"
      >
        {kind === 'preorder' ? '建立預購單' : '儲存消費紀錄'}
      </button>
    </form>
  )
}