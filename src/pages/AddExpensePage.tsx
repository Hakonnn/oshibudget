import { useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/database'
import { createPreorder, createRegularOrder } from '../db/repository'
import { calculateOrderCosts } from '../domain/budgetEngine'
import { useI18n } from '../i18n/I18nContext'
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

const CURRENCIES = ['TWD', 'JPY', 'USD', 'HKD', 'KRW', 'EUR']

interface AddExpensePageProps {
  onSaved: (kind: OrderKind) => void
}

export function AddExpensePage({ onSaved }: AddExpensePageProps) {
  const { dict, baseCurrency } = useI18n()
  const t = dict.add
  const oshis = useLiveQuery(() => db.oshis.toArray(), [])
  const [oshiId, setOshiId] = useState('')

  const [kind, setKind] = useState<OrderKind>('regular')
  const [name, setName] = useState('')
  const [category, setCategory] = useState<Category>('一般周邊')
  const [currency, setCurrency] = useState<string>(baseCurrency)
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
    if (code === baseCurrency) {
      setExchangeRate('1')
      setRateHint('')
      return
    }
    setIsFetchingRate(true)
    setRateHint(t.fetchingRate)
    const result = await fetchRateToTwd(code, baseCurrency)
    setExchangeRate(String(result.rate))
    setRateHint(result.source === 'live' ? t.liveRateHint : t.offlineRateHint)
    setIsFetchingRate(false)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setError(t.errName)
      return
    }
    if ((Number(originalPrice) || 0) <= 0) {
      setError(t.errPrice)
      return
    }
    if (kind === 'preorder' && depositAmount > costs.totalCostTwd) {
      setError(t.errDeposit)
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
            {tab === 'regular' ? t.regular : t.preorder}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 px-3 py-2 text-sm">
          {error}
        </div>
      )}

      <div>
        <label className="block text-sm font-medium mb-1">{t.itemName}</label>
        <input
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={kind === 'preorder' ? t.placeholderPreorder : t.placeholderRegular}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-sm font-medium mb-1">{t.oshi}</label>
          <select
            className={inputClass}
            value={oshiId}
            onChange={(e) => setOshiId(e.target.value)}
          >
            <option value="">{t.unassigned}</option>
            {oshis?.map((o) => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">{t.category}</label>
          <select
            className={inputClass}
            value={category}
            onChange={(e) => setCategory(e.target.value as Category)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{dict.categories[c]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">{t.paymentMethod}</label>
          <select
            className={inputClass}
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
          >
            <option value="信用卡">信用卡 / Card</option>
            <option value="LINE Pay">LINE Pay</option>
            <option value="現金">現金 / Cash</option>
            <option value="銀行轉帳">銀行轉帳 / Bank</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-sm font-medium mb-1">{t.currency}</label>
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
          <label className="block text-sm font-medium mb-1">{t.originalPrice}</label>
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
          <label className="block text-sm font-medium mb-1">{t.exchangeRate}</label>
          <input
            type="number"
            min="0"
            step="any"
            disabled={currency === baseCurrency || isFetchingRate}
            className={`${inputClass} disabled:opacity-60`}
            value={exchangeRate}
            onChange={(e) => setExchangeRate(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">{t.otherFee}</label>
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

      {kind === 'preorder' && (
        <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 p-4 space-y-3">
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
            {t.preorderSection}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">{t.depositLabel}</label>
              <input
                type="number"
                min="0"
                className={inputClass}
                value={depositTwd}
                onChange={(e) => setDepositTwd(e.target.value)}
                placeholder="0"
              />
            </div>
            <div className="min-w-0">
              <label className="block text-xs font-medium mb-1">{t.expectedBalanceDate}</label>
              <input
                type="date"
                className={inputClass}
                value={expectedBalanceDate}
                onChange={(e) => setExpectedBalanceDate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t.expectedReleaseDate}</label>
              <input
                type="text"
                className={inputClass}
                value={expectedReleaseDate}
                onChange={(e) => setExpectedReleaseDate(e.target.value)}
                placeholder={t.releasePlaceholder}
              />
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="min-w-0">
          <label className="block text-sm font-medium mb-1">
            {kind === 'preorder' ? t.preorderDate : t.orderDate}
          </label>
          <input type="date" className={inputClass} value={orderDate} onChange={(e) => setOrderDate(e.target.value)} />
        </div>
        <div className="min-w-0">
          <label className="block text-sm font-medium mb-1">
            {kind === 'preorder' ? t.depositPaidDate : t.paidDate}
          </label>
          <input type="date" className={inputClass} value={paidDate} onChange={(e) => setPaidDate(e.target.value)} />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium mb-1">{t.note}</label>
        <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t.optional} />
      </div>

      <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/40 p-4 space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">
            {kind === 'preorder' ? t.totalPreorder : t.totalRegular}
          </span>
          <span className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
            {formatTwd(costs.totalCostTwd)}
          </span>
        </div>
        {kind === 'preorder' && (
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 pt-1">
            <span>{t.paidDeposit}: {formatTwd(depositAmount)}</span>
            <span className="font-semibold text-amber-600 dark:text-amber-400">
              {t.unpaidCommitment}: {formatTwd(remainingBalance)}
            </span>
          </div>
        )}
      </div>

      <button
        type="submit"
        className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition"
      >
        {kind === 'preorder' ? t.submitPreorder : t.submitRegular}
      </button>
    </form>
  )
}