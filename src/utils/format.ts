/** 將數字格式化成台幣顯示，例如 5000 -> "NT$5,000" */
export function formatTwd(amount: number): string {
  const sign = amount < 0 ? '-' : ''
  return `${sign}NT$${Math.abs(Math.round(amount)).toLocaleString('zh-TW')}`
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