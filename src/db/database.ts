import Dexie, { type EntityTable } from 'dexie'
import type { MonthlyBudget, Order, Oshi, Payment } from '../types/models'

export interface SettingRow {
  key: string
  value: string | number
}

export class OshiBudgetDB extends Dexie {
  oshis!: EntityTable<Oshi, 'id'>
  orders!: EntityTable<Order, 'id'>
  payments!: EntityTable<Payment, 'id'>
  monthlyBudgets!: EntityTable<MonthlyBudget, 'monthKey'>
  settings!: EntityTable<SettingRow, 'key'>

  constructor() {
    super('OshiBudgetDB')
    this.version(1).stores({
      oshis: 'id, name',
      orders: 'id, kind, oshiId, category, orderDate, paymentStatus',
      payments: 'id, orderId, paidDate, type',
      monthlyBudgets: 'monthKey',
      settings: 'key',
    })
  }
}

export const db = new OshiBudgetDB()