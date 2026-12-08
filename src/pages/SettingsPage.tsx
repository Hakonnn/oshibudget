import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Download, Trash2, Upload } from 'lucide-react'
import { AuthCard } from '../components/AuthCard'
import { db } from '../db/database'
import { createOshi } from '../db/repository'
import { useI18n } from '../i18n/I18nContext'
import {
  clearAllData,
  exportJsonBackup,
  exportOrdersCsv,
  getLastBackupDate,
  importJsonBackup,
} from '../utils/backup'

export function SettingsPage() {
  const { dict } = useI18n()
  const t = dict.settings
  const oshis = useLiveQuery(() => db.oshis.toArray(), [])
  const [oshiName, setOshiName] = useState('')
  const [oshiColor, setOshiColor] = useState('#6366f1')
  const [message, setMessage] = useState('')
  const [lastBackup, setLastBackup] = useState(() => getLastBackupDate())
  const fileInputRef = useRef<HTMLInputElement>(null)

  async function handleAddOshi(e: FormEvent) {
    e.preventDefault()
    if (!oshiName.trim()) return
    await createOshi(oshiName, oshiColor)
    setOshiName('')
  }

  async function handleExportJson() {
    await exportJsonBackup()
    setLastBackup(getLastBackupDate())
    setMessage('JSON backup downloaded!')
  }

  async function handleImportJson(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!window.confirm('匯入備份會覆蓋目前裝置資料，確定繼續嗎？ / Overwrite current data?')) {
      e.target.value = ''
      return
    }
    try {
      const text = await file.text()
      await importJsonBackup(text)
      setMessage('JSON backup restored!')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Import failed')
    } finally {
      e.target.value = ''
    }
  }

  async function handleClearAll() {
    if (!window.confirm('確定要清除所有本地資料嗎？ / Clear all local data?')) {
      return
    }
    const answer = window.prompt('請輸入「CLEAR」或「清除」作為二次確認：')
    if (answer !== '清除' && answer?.toUpperCase() !== 'CLEAR') return
    await clearAllData()
    setMessage('All local data cleared.')
  }

  return (
    <div className="space-y-4">
      <AuthCard />

      <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 p-4 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
        <strong>{t.backupNoticeTitle}</strong>
        {t.backupNoticeBody}
        <span className="block mt-1 font-semibold">
          {t.lastBackup}: {lastBackup ?? t.neverBackup}
        </span>
      </div>

      {message && (
        <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 px-4 py-2.5 text-sm">
          {message}
        </div>
      )}

      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
        <h2 className="font-semibold text-base">{t.oshiTitle}</h2>
        <form onSubmit={handleAddOshi} className="flex gap-2">
          <input
            type="color"
            value={oshiColor}
            onChange={(e) => setOshiColor(e.target.value)}
            className="w-10 h-10 rounded-xl border border-slate-300 dark:border-slate-700 cursor-pointer"
          />
          <input
            value={oshiName}
            onChange={(e) => setOshiName(e.target.value)}
            placeholder={t.oshiPlaceholder}
            className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium"
          >
            {t.add}
          </button>
        </form>
        <div className="flex flex-wrap gap-2">
          {oshis?.map((o) => (
            <span
              key={o.id}
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800"
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: o.color }}
              />
              {o.name}
              <button
                onClick={() => db.oshis.delete(o.id)}
                className="text-slate-400 hover:text-rose-500"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      </section>

      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
        <h2 className="font-semibold text-base">{t.backupTitle}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            onClick={handleExportJson}
            className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
          >
            <Download className="w-4 h-4" /> {t.exportJson}
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium"
          >
            <Upload className="w-4 h-4" /> {t.importJson}
          </button>
          <button
            onClick={exportOrdersCsv}
            className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium"
          >
            <Download className="w-4 h-4" /> {t.exportCsv}
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleImportJson}
          className="hidden"
        />
      </section>

      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/50 p-5 space-y-3">
        <h2 className="font-semibold text-base text-rose-600 dark:text-rose-400">
          {t.dangerTitle}
        </h2>
        <p className="text-xs text-slate-500">{t.dangerDesc}</p>
        <button
          onClick={handleClearAll}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium"
        >
          <Trash2 className="w-4 h-4" /> {t.clearAll}
        </button>
      </section>
    </div>
  )
}