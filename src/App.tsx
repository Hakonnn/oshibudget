import { useEffect, useState } from 'react'
import { Layout, type PageKey } from './components/Layout'
import { AddExpensePage } from './pages/AddExpensePage'
import { BudgetPage } from './pages/BudgetPage'
import { DashboardPage } from './pages/DashboardPage'
import { ExpensesPage } from './pages/ExpensesPage'
import { PreordersPage } from './pages/PreordersPage'
import { AnalyticsPage } from './pages/AnalyticsPage'
import { SettingsPage } from './pages/SettingsPage'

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
      {page === 'analytics' && <AnalyticsPage />}
      {page === 'settings' && <SettingsPage />}
    </Layout>
  )
}

export default App