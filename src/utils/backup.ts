import { db } from '../db/database'
import { todayString } from './format'

const LAST_BACKUP_KEY = 'oshibudget-last-backup'

export function getLastBackupDate(): string | null {
  return localStorage.getItem(LAST_BACKUP_KEY)
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

/** 1. 匯出完整 JSON 備份 */
export async function exportJsonBackup(): Promise<void> {
  const [oshis, orders, payments, monthlyBudgets, settings] = await Promise.all([
    db.oshis.toArray(),
    db.orders.toArray(),
    db.payments.toArray(),
    db.monthlyBudgets.toArray(),
    db.settings.toArray(),
  ])

  const payload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    oshis,
    orders,
    payments,
    monthlyBudgets,
    settings,
  }

  triggerDownload(
    `oshibudget-backup-${todayString()}.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8',
  )
  localStorage.setItem(LAST_BACKUP_KEY, todayString())
}

/** 2. 匯入 JSON 備份並覆寫還原 */
export async function importJsonBackup(jsonText: string): Promise<void> {
  const data = JSON.parse(jsonText)
  if (
    !data ||
    !Array.isArray(data.orders) ||
    !Array.isArray(data.payments) ||
    !Array.isArray(data.monthlyBudgets)
  ) {
    throw new Error('備份檔案格式不正確，請確認是否為 OshiBudget 匯出的 JSON 檔。')
  }

  await db.transaction(
    'rw',
    [db.oshis, db.orders, db.payments, db.monthlyBudgets, db.settings],
    async () => {
      await Promise.all([
        db.oshis.clear(),
        db.orders.clear(),
        db.payments.clear(),
        db.monthlyBudgets.clear(),
        db.settings.clear(),
      ])
      if (Array.isArray(data.oshis) && data.oshis.length) await db.oshis.bulkAdd(data.oshis)
      if (data.orders.length) await db.orders.bulkAdd(data.orders)
      if (data.payments.length) await db.payments.bulkAdd(data.payments)
      if (data.monthlyBudgets.length) await db.monthlyBudgets.bulkAdd(data.monthlyBudgets)
      if (Array.isArray(data.settings) && data.settings.length) await db.settings.bulkAdd(data.settings)
    },
  )
}

/** 3. 匯出 CSV 消費紀錄（含 UTF-8 BOM 確保 Excel 中文正常） */
export async function exportOrdersCsv(): Promise<void> {
  const orders = await db.orders.orderBy('orderDate').reverse().toArray()
  const headers = [
    '日期',
    '類型',
    '商品名稱',
    '分類',
    '原價',
    '幣別',
    '匯率',
    '其他費用(TWD)',
    '總金額(TWD)',
    '付款狀態',
    '備註',
  ]
  const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`

  const rows = orders.map((o) =>
    [
      o.orderDate,
      o.kind === 'preorder' ? '預購' : '一般',
      o.name,
      o.category,
      o.originalPrice,
      o.currency,
      o.exchangeRate,
      o.otherFeeTwd,
      o.totalCostTwd,
      o.paymentStatus,
      o.note,
    ]
      .map(escape)
      .join(','),
  )

  const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n')
  triggerDownload(
    `oshibudget-expenses-${todayString()}.csv`,
    csv,
    'text/csv;charset=utf-8',
  )
}

/** 4. 清除全部本地資料 */
export async function clearAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.oshis, db.orders, db.payments, db.monthlyBudgets, db.settings],
    async () => {
      await Promise.all([
        db.oshis.clear(),
        db.orders.clear(),
        db.payments.clear(),
        db.monthlyBudgets.clear(),
        db.settings.clear(),
      ])
    },
  )
}