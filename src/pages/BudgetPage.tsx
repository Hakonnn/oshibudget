import { useEffect, useState, type FormEvent } from 'react'
import {
  deleteMonthlyBudget,
  saveBudgetSettings,
  upsertMonthlyBudget,
} from '../db/repository'
import { getMonthBudgetTwd } from '../domain/budgetEngine'
import { useBudgetData } from '../hooks/useBudgetData'
import { useI18n } from '../i18n/I18nContext'
import {
  currentMonthString,
  formatTwd,
  type BaseCurrency,
} from '../utils/format'

export function BudgetPage() {
  const { dict, baseCurrency, setBaseCurrency } = useI18n()
  const t = dict.budget
  const [selectedYear, setSelectedYear] = useState(() =>
    Number(currentMonthString().slice(0, 4)),
  )
  const data = useBudgetData(`${selectedYear}-12`)
  const [defaultBudget, setDefaultBudget] = useState('')
  const [startMonth, setStartMonth] = useState(currentMonthString())
  const [savedMsg, setSavedMsg] = useState('')
  const [editingMonth, setEditingMonth] = useState<string | null>(null)
  const [editingAmount, setEditingAmount] = useState('')

  useEffect(() => {
    if (data?.settings) {
      setDefaultBudget(String(data.settings.defaultMonthlyBudgetTwd))
      setStartMonth(data.settings.budgetStartMonth)
    }
  }, [data?.settings])

  if (!data) return <p className="text-sm text-slate-500">{dict.loading}</p>

  const { summary, monthlyBudgets, settings } = data

  async function handleSaveGlobal(e: FormEvent) {
    e.preventDefault()
    await saveBudgetSettings({
      defaultMonthlyBudgetTwd: Number(defaultBudget) || 0,
      budgetStartMonth: startMonth,
    })
    setSavedMsg(t.savedMsg)
    setTimeout(() => setSavedMsg(''), 2000)
  }

  async function handleSaveMonth(monthKey: string) {
    if (editingAmount.trim() === '') return
    await upsertMonthlyBudget({
      monthKey,
      amountTwd: Math.max(0, Math.round(Number(editingAmount) || 0)),
    })
    setEditingMonth(null)
    setEditingAmount('')
  }

  const monthsOfYear = Array.from(
    { length: 12 },
    (_, i) => `${selectedYear}-${String(i + 1).padStart(2, '0')}`,
  )

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSaveGlobal}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
      >
        <h2 className="font-semibold text-base">{t.globalTitle}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {t.defaultMonthly}
            </label>
            <input
              type="number"
              min="0"
              value={defaultBudget}
              onChange={(e) => setDefaultBudget(e.target.value)}
              placeholder="0"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>
          <div className="min-w-0">
            <label className="block text-xs text-slate-500 mb-1">
              {t.startMonth}
            </label>
            <input
              type="month"
              value={startMonth}
              onChange={(e) => setStartMonth(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              預算幣別 / Currency
            </label>
            <select
              value={baseCurrency}
              onChange={(e) => setBaseCurrency(e.target.value as BaseCurrency)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
            >
              <option value="TWD">TWD (NT$)</option>
              <option value="JPY">JPY (¥)</option>
              <option value="USD">USD ($)</option>
              <option value="HKD">HKD (HK$)</option>
              <option value="KRW">KRW (₩)</option>
              <option value="EUR">EUR (€)</option>
            </select>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
          >
            {t.saveSettings}
          </button>
          {savedMsg && (
            <span className="text-xs text-emerald-600 dark:text-emerald-400">
              {savedMsg}
            </span>
          )}
        </div>
      </form>

      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-base">
            {selectedYear} {t.yearOverview}
          </h2>
          <div className="flex items-center gap-2 text-sm">
            <button
              onClick={() => setSelectedYear((y) => y - 1)}
              className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700"
            >
              ←
            </button>
            <span className="font-semibold tabular-nums">{selectedYear}</span>
            <button
              onClick={() => setSelectedYear((y) => y + 1)}
              className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700"
            >
              →
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3 text-center">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5 sm:p-3">
            <p className="text-[11px] sm:text-xs text-slate-500">{t.yearBudget}</p>
            <p className="text-sm sm:text-base font-bold mt-1 tabular-nums">
              {formatTwd(summary.yearBudgetTwd)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5 sm:p-3">
            <p className="text-[11px] sm:text-xs text-slate-500">{t.yearPaid}</p>
            <p className="text-sm sm:text-base font-bold mt-1 tabular-nums">
              {formatTwd(summary.yearPaidTwd)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5 sm:p-3">
            <p className="text-[11px] sm:text-xs text-slate-500">{t.yearRemaining}</p>
            <p
              className={`text-sm sm:text-base font-bold mt-1 tabular-nums ${
                summary.yearRemainingTwd < 0
                  ? 'text-rose-500'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {formatTwd(summary.yearRemainingTwd)}
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {monthsOfYear.map((m) => {
            const isCustom = monthlyBudgets.some((b) => b.monthKey === m)
            const amount = getMonthBudgetTwd(
              m,
              settings.defaultMonthlyBudgetTwd,
              monthlyBudgets,
            )
            const isEditing = editingMonth === m

            return (
              <div key={m} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-medium tabular-nums">{m}</span>
                  {isCustom && (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
                      {t.customBadge}
                    </span>
                  )}
                </div>

                {isEditing ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      value={editingAmount}
                      onChange={(e) => setEditingAmount(e.target.value)}
                      placeholder={String(amount)}
                      className="w-28 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1 text-sm text-right"
                    />
                    <button
                      onClick={() => handleSaveMonth(m)}
                      className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs"
                    >
                      {t.save}
                    </button>
                    <button
                      onClick={() => setEditingMonth(null)}
                      className="text-xs text-slate-400"
                    >
                      {t.cancel}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <span className="font-semibold tabular-nums">{formatTwd(amount)}</span>
                    <button
                      onClick={() => {
                        setEditingMonth(m)
                        setEditingAmount('')
                      }}
                      className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      {t.edit}
                    </button>
                    {isCustom && (
                      <button
                        onClick={() => deleteMonthlyBudget(m)}
                        className="text-xs text-slate-400 hover:text-rose-500"
                      >
                        {t.reset}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}