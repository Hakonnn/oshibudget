import { useEffect, useState } from 'react'
import { Layout, type PageKey } from './components/Layout'
import { AddExpensePage } from './pages/AddExpensePage'
import { ExpensesPage } from './pages/ExpensesPage'

function App() {
  const [page, setPage] = useState<PageKey>('expenses')
  const [isDark, setIsDark] = useState<boolean>(() => {
    return localStorage.getItem('oshibudget-theme') === 'dark'
  })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
    localStorage.setItem('oshibudget-theme', isDark ? 'dark' : 'light')
  }, [isDark])

  return (
    <Layout
      currentPage={page}
      onNavigate={setPage}
      isDark={isDark}
      onToggleDark={() => setIsDark((prev) => !prev)}
    >
      {page === 'add' && <AddExpensePage onSaved={() => setPage('expenses')} />}
      {page === 'expenses' && <ExpensesPage onGoAdd={() => setPage('add')} />}
      {page !== 'add' && page !== 'expenses' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-sm text-slate-500">
          此頁面將在接下來的階段陸續完成！目前可先體驗「新增消費」與「消費紀錄」。
        </div>
      )}
    </Layout>
  )
}

export default App