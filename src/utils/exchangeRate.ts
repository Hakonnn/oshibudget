import { getBaseCurrency, type BaseCurrency } from './format'

const CACHE_KEY = 'oshibudget-rates-cache'

export interface RateResult {
  rate: number
  source: 'live' | 'cache' | 'fallback'
}

/** 取得指定幣別換算成「目前本位幣」的即時匯率 */
export async function fetchRateToTwd(
  currency: string,
  targetCurrency: BaseCurrency = getBaseCurrency(),
): Promise<RateResult> {
  if (currency === targetCurrency) return { rate: 1, source: 'live' }

  const pairKey = `${currency}_${targetCurrency}`

  try {
    const res = await fetch(`https://open.er-api.com/v6/latest/${currency}`)
    if (!res.ok) throw new Error('匯率取得失敗')
    const data = await res.json()
    const targetRate = Number(data?.rates?.[targetCurrency])

    if (targetRate > 0) {
      const rounded = Number(targetRate.toFixed(4))
      const cache = loadRateCache()
      cache[pairKey] = rounded
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache))
      return { rate: rounded, source: 'live' }
    }
  } catch {
    // 離線時退回快取
  }

  const cached = loadRateCache()[pairKey]
  if (cached) return { rate: cached, source: 'cache' }

  return { rate: 1, source: 'fallback' }
}

function loadRateCache(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}')
  } catch {
    return {}
  }
}