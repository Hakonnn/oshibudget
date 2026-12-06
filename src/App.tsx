import { useEffect, useState } from 'react'
import { Layout, type PageKey } from './components/Layout'
import { AddExpensePage } from './pages/AddExpensePage'
import { BudgetPage } from './pages/BudgetPage'
import { DashboardPage } from './pages/DashboardPage'
import { ExpensesPage } from './pages/ExpensesPage'
import { PreordersPage } from './pages/PreordersPage'

function App() {
  const [page, setPage] = useState<PageKey>('dashboard')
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
      {page === 'dashboard' && <DashboardPage onNavigate={setPage} />}
      {page === 'add' && (
        <AddExpensePage
          onSaved={(kind) => setPage(kind === 'preorder' ? 'preorders' : 'expenses')}
        />
      )}
      {page === 'expenses' && <ExpensesPage onGoAdd={() => setPage('add')} />}
      {page === 'preorders' && <PreordersPage onGoAdd={() => setPage('add')} />}
      {page === 'budget' && <BudgetPage />}
      {(page === 'analytics' || page === 'settings') && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-sm text-slate-500">
          此頁面將在階段 7 完成！
        </div>
      )}
    </Layout>
  )
}

export default App