import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Download, Trash2, Upload } from 'lucide-react'
import { db } from '../db/database'
import { createOshi } from '../db/repository'
import {
  clearAllData,
  exportJsonBackup,
  exportOrdersCsv,
  getLastBackupDate,
  importJsonBackup,
} from '../utils/backup'
import { AuthCard } from '../components/AuthCard'

export function SettingsPage() {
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
    setMessage('已下載 JSON 備份檔！')
  }

  async function handleImportJson(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!window.confirm('匯入備份會覆蓋目前裝置上的所有資料，確定要繼續嗎？')) {
      e.target.value = ''
      return
    }
    try {
      const text = await file.text()
      await importJsonBackup(text)
      setMessage('JSON 備份還原成功！')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '匯入失敗')
    } finally {
      e.target.value = ''
    }
  }

  async function handleClearAll() {
    if (!window.confirm('警告：這會永久刪除所有消費、預購與預算資料，確定要清除嗎？')) {
      return
    }
    const answer = window.prompt('請輸入「清除」兩個字作為二次確認：')
    if (answer !== '清除') return
    await clearAllData()
    setMessage('已清除全部本地資料。')
  }

  return (
    <div className="space-y-4">
        <AuthCard />
      {/* 定期備份提醒 */}
      <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 p-4 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
        <strong>本地資料提醒：</strong>
        OshiBudget 所有資料僅保存在你的瀏覽器中，不會自動上傳雲端。建議定期匯出 JSON 備份，避免清除瀏覽器快取或更換手機時遺失紀錄。
        <span className="block mt-1 font-semibold">
          上次備份日期：{lastBackup ?? '尚未備份過'}
        </span>
      </div>

      {message && (
        <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 px-4 py-2.5 text-sm">
          {message}
        </div>
      )}

      {/* 收藏對象（推）管理 */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
        <h2 className="font-semibold text-base">收藏對象（推）管理</h2>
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
            placeholder="輸入收藏對象名稱..."
            className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium"
          >
            新增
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

      {/* 備份、匯入與匯出 */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
        <h2 className="font-semibold text-base">資料備份與匯出</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            onClick={handleExportJson}
            className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
          >
            <Download className="w-4 h-4" /> 匯出 JSON 備份
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium"
          >
            <Upload className="w-4 h-4" /> 匯入 JSON 還原
          </button>
          <button
            onClick={exportOrdersCsv}
            className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium"
          >
            <Download className="w-4 h-4" /> 匯出 CSV 紀錄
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

      {/* 危險區域 */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/50 p-5 space-y-3">
        <h2 className="font-semibold text-base text-rose-600 dark:text-rose-400">
          清除全部資料
        </h2>
        <p className="text-xs text-slate-500">
          清空後無法復原，建議先匯出 JSON 備份再執行。
        </p>
        <button
          onClick={handleClearAll}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium"
        >
          <Trash2 className="w-4 h-4" /> 清除全部資料
        </button>
      </section>
    </div>
  )
}