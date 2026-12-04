import { Wallet } from 'lucide-react'

function App() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
        <div className="flex items-center gap-3 mb-3">
          <div className="p-2.5 rounded-xl bg-sky-50 text-sky-600">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">OshiBudget</h1>
            <p className="text-sm text-slate-500">興趣收藏與預算管理</p>
          </div>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">
          開發環境建置完成！接下來我們會先打造精準的累積制預算與預購計算引擎。
        </p>
        <p className="text">
          目前預設月預算：NT$5,000
        </p>
      </div>
    </main>
  )
}

export default App