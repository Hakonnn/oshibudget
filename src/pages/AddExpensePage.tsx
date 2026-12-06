import { useState, type FormEvent } from 'react'
import { calculateOrderCosts } from '../domain/budgetEngine'
import { createRegularOrder } from '../db/repository'
import type { Category } from '../types/models'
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

const CURRENCIES = [
  { code: 'TWD', defaultRate: 1 },
  { code: 'JPY', defaultRate: 0.22 },
  { code: 'USD', defaultRate: 32 },
]

interface AddExpensePageProps {
  onSaved: () => void
}

export function AddExpensePage({ onSaved }: AddExpensePageProps) {
  const [name, setName] = useState('')
  const [category, setCategory] = useState<Category>('一般周邊')
  const [currency, setCurrency] = useState('TWD')
  const [exchangeRate, setExchangeRate] = useState('1')
  const [originalPrice, setOriginalPrice] = useState('')
  const [shippingTwd, setShippingTwd] = useState('0')
  const [proxyFeeTwd, setProxyFeeTwd] = useState('0')
  const [customsTwd, setCustomsTwd] = useState('0')
  const [otherFeeTwd, setOtherFeeTwd] = useState('0')
  const [orderDate, setOrderDate] = useState(todayString())
  const [paidDate, setPaidDate] = useState(todayString())
  const [paymentMethod, setPaymentMethod] = useState('信用卡')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  const costs = calculateOrderCosts({
    originalPrice: Number(originalPrice) || 0,
    exchangeRate: Number(exchangeRate) || 0,
    shippingTwd: Number(shippingTwd) || 0,
    proxyFeeTwd: Number(proxyFeeTwd) || 0,
    customsTwd: Number(customsTwd) || 0,
    otherFeeTwd: Number(otherFeeTwd) || 0,
  })

  function handleCurrencyChange(code: string) {
    setCurrency(code)
    const found = CURRENCIES.find((c) => c.code === code)
    if (found) setExchangeRate(String(found.defaultRate))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setError('請輸入商品名稱')
      return
    }
    if ((Number(originalPrice) || 0) <= 0) {
      setError('商品原價必須大於 0')
      return
    }
    setError('')

    await createRegularOrder(
      {
        name: name.trim(),
        category,
        originalPrice: Number(originalPrice),
        currency,
        exchangeRate: Number(exchangeRate) || 1,
        convertedPriceTwd: costs.convertedPriceTwd,
        shippingTwd: Number(shippingTwd) || 0,
        proxyFeeTwd: Number(proxyFeeTwd) || 0,
        customsTwd: Number(customsTwd) || 0,
        otherFeeTwd: Number(otherFeeTwd) || 0,
        totalCostTwd: costs.totalCostTwd,
        orderDate,
        deliveryStatus: 'arrived',
        note: note.trim(),
      },
      { paidDate, paymentMethod },
    )
    onSaved()
  }

  const inputClass =
    'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500'

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 space-y-4"
    >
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
          placeholder="例如：周年紀念立牌"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
            <option value="現金">現金</option>
            <option value="銀行轉帳">銀行轉帳</option>
            <option value="Apple Pay">Apple Pay</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="block text-sm font-medium mb-1">幣別</label>
          <select
            className={inputClass}
            value={currency}
            onChange={(e) => handleCurrencyChange(e.target.value)}
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>{c.code}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">原價 *</label>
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
            className={inputClass}
            value={exchangeRate}
            onChange={(e) => setExchangeRate(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs text-slate-500 mb-1">國際運費 (TWD)</label>
          <input type="number" min="0" className={inputClass} value={shippingTwd} onChange={(e) => setShippingTwd(e.target.value)} />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">代購費 (TWD)</label>
          <input type="number" min="0" className={inputClass} value={proxyFeeTwd} onChange={(e) => setProxyFeeTwd(e.target.value)} />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">關稅 (TWD)</label>
          <input type="number" min="0" className={inputClass} value={customsTwd} onChange={(e) => setCustomsTwd(e.target.value)} />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">其他費用 (TWD)</label>
          <input type="number" min="0" className={inputClass} value={otherFeeTwd} onChange={(e) => setOtherFeeTwd(e.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium mb-1">購買日期</label>
          <input type="date" className={inputClass} value={orderDate} onChange={(e) => setOrderDate(e.target.value)} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">付款日期</label>
          <input type="date" className={inputClass} value={paidDate} onChange={(e) => setPaidDate(e.target.value)} />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium mb-1">備註</label>
        <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="選填" />
      </div>

      {/* 即時試算總成本 */}
      <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/40 p-4 flex items-center justify-between">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            換算商品價 {formatTwd(costs.convertedPriceTwd)}
          </p>
          <p className="text-sm font-medium">實際總成本</p>
        </div>
        <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
          {formatTwd(costs.totalCostTwd)}
        </p>
      </div>

      <button
        type="submit"
        className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition"
      >
        儲存消費紀錄
      </button>
    </form>
  )
}