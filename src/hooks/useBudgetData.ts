import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/database'
import { getBudgetSettings } from '../db/repository'
import { calculateBudgetSummary } from '../domain/budgetEngine'
import { currentMonthString } from '../utils/format'

export function useBudgetData(targetMonth: string = currentMonthString()) {
  return useLiveQuery(async () => {
    const [orders, payments, monthlyBudgets, settings] = await Promise.all([
      db.orders.orderBy('orderDate').reverse().toArray(),
      db.payments.toArray(),
      db.monthlyBudgets.toArray(),
      getBudgetSettings(),
    ])

    const summary = calculateBudgetSummary({
      targetMonth,
      startMonth: settings.budgetStartMonth,
      defaultMonthlyBudgetTwd: settings.defaultMonthlyBudgetTwd,
      monthlyBudgets,
      orders,
      payments,
    })

    return { orders, payments, monthlyBudgets, settings, summary }
  }, [targetMonth])
}