import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import {
  getBaseCurrency,
  saveBaseCurrency,
  type BaseCurrency,
} from '../utils/format'
import { translations, type Language } from './translations'

const STORAGE_KEY = 'oshibudget-lang'

function detectInitialLang(): Language {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved === 'zh-TW' || saved === 'en' || saved === 'ja') return saved
  const browser = navigator.language.toLowerCase()
  if (browser.startsWith('ja')) return 'ja'
  if (browser.startsWith('zh')) return 'zh-TW'
  return 'en'
}

interface I18nContextValue {
  lang: Language
  setLang: (lang: Language) => void
  baseCurrency: BaseCurrency
  setBaseCurrency: (currency: BaseCurrency) => void
  dict: (typeof translations)[Language]
}

const I18nContext = createContext<I18nContextValue | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Language>(detectInitialLang)
  const [baseCurrency, setBaseCurrencyState] = useState<BaseCurrency>(getBaseCurrency)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, lang)
    document.documentElement.lang = lang
  }, [lang])

  function setBaseCurrency(currency: BaseCurrency) {
    saveBaseCurrency(currency)
    setBaseCurrencyState(currency)
  }

  return (
    <I18nContext.Provider
      value={{
        lang,
        setLang,
        baseCurrency,
        setBaseCurrency,
        dict: translations[lang],
      }}
    >
      {children}
    </I18nContext.Provider>
  )
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n 必須在 I18nProvider 內使用')
  return ctx
}