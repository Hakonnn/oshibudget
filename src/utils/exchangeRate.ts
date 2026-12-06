const FALLBACK_RATES: Record<string, number> = {
  TWD: 1,
  JPY: 0.215,
  USD: 32,
  KRW: 0.023,
}

const CACHE_KEY = 'oshibudget-rates-cache'

export interface RateResult {
  rate: number
  source: 'live' | 'cache' | 'fallback'
}

/** 取得指定幣別換算成台幣 (TWD) 的即時匯率，離線時自動改用快取或預設值 */
export async function fetchRateToTwd(currency: string): Promise<RateResult> {
  if (currency === 'TWD') return { rate: 1, source: 'live' }

  try {
    const res = await fetch(`https://open.er-api.com/v6/latest/${currency}`)
    if (!res.ok) throw new Error('匯率取得失敗')
    const data = await res.json()
    const twdRate = Number(data?.rates?.TWD)

    if (twdRate > 0) {
      const rounded = Number(twdRate.toFixed(4))
      const cache = loadRateCache()
      cache[currency] = rounded
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache))
      return { rate: rounded, source: 'live' }
    }
  } catch {
    // 離線或連線逾時時自動退回快取，不讓頁面報錯
  }

  const cached = loadRateCache()[currency]
  if (cached) return { rate: cached, source: 'cache' }

  return { rate: FALLBACK_RATES[currency] ?? 1, source: 'fallback' }
}

function loadRateCache(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}')
  } catch {
    return {}
  }
}