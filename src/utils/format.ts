export type BaseCurrency = 'TWD' | 'JPY' | 'USD' | 'HKD' | 'KRW' | 'EUR'

export const CURRENCY_SYMBOLS: Record<BaseCurrency, string> = {
  TWD: 'NT$',
  JPY: '¥',
  USD: '$',
  HKD: 'HK$',
  KRW: '₩',
  EUR: '€',
}

const CURRENCY_STORAGE_KEY = 'oshibudget-base-currency'

export function getBaseCurrency(): BaseCurrency {
  const saved = localStorage.getItem(CURRENCY_STORAGE_KEY)
  if (saved && saved in CURRENCY_SYMBOLS) {
    return saved as BaseCurrency
  }
  return 'TWD'
}

export function saveBaseCurrency(currency: BaseCurrency): void {
  localStorage.setItem(CURRENCY_STORAGE_KEY, currency)
}

/** 依目前設定的本位幣格式化金額（例如 NT$5,000、¥15,000、$120） */
export function formatTwd(amount: number, currency?: BaseCurrency): string {
  const code = currency ?? getBaseCurrency()
  const symbol = CURRENCY_SYMBOLS[code]
  const sign = amount < 0 ? '-' : ''
  return `${sign}${symbol}${Math.abs(Math.round(amount)).toLocaleString('en-US')}`
}

/** 取得使用者電腦本地的今天日期（YYYY-MM-DD），避免 UTC 時區偏移 */
export function todayString(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** 取得本地當月字串（YYYY-MM），例如 "2026-12" */
export function currentMonthString(): string {
  return todayString().slice(0, 7)
}