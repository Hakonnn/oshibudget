import { useState, type FormEvent } from 'react'
import { LogOut, Mail, ShieldCheck } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../lib/supabase'

export function AuthCard() {
  const { user, loading, isCloudEnabled } = useAuth()
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [statusMsg, setStatusMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!isCloudEnabled || !supabase) {
    return (
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 text-xs text-slate-500">
        目前為純本地離線模式（未設定雲端連線環境變數）。
      </section>
    )
  }

  if (loading) {
    return (
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 text-sm text-slate-500">
        檢查登入狀態中...
      </section>
    )
  }

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setErrorMsg('')
    setStatusMsg('')

    if (password.length < 6) {
      setErrorMsg('密碼長度至少需要 6 個字元')
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        })
        if (error) throw error
        setStatusMsg('註冊成功！若後台開啟了信箱驗證，請至信箱點擊驗證連結後登入。')
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (error) throw error
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '操作失敗，請稍後再試')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleGoogleLogin() {
    if (!supabase) return
    setErrorMsg('')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin + window.location.pathname,
      },
    })
    if (error) setErrorMsg(error.message)
  }

  async function handleLogout() {
    if (!supabase) return
    await supabase.auth.signOut()
  }

  if (user) {
    return (
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/60 p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                已登入雲端帳號
              </p>
              <p className="text-sm font-medium truncate">{user.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" /> 登出
          </button>
        </div>
      </section>
    )
  }

  const inputClass =
    'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm'

  return (
    <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-base">雲端帳號（跨裝置同步）</h2>
        <div className="flex gap-1 text-xs">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`px-2.5 py-1 rounded-lg font-medium ${
              mode === 'login'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            登入
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            className={`px-2.5 py-1 rounded-lg font-medium ${
              mode === 'signup'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            註冊
          </button>
        </div>
      </div>

      {errorMsg && (
        <p className="rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 px-3 py-2 text-xs">
          {errorMsg}
        </p>
      )}
      {statusMsg && (
        <p className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 px-3 py-2 text-xs">
          {statusMsg}
        </p>
      )}

      <form onSubmit={handleEmailSubmit} className="space-y-3">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="電子郵件（例如 name@gmail.com）"
          className={inputClass}
        />
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="密碼（至少 6 碼）"
          className={inputClass}
        />
        <button
          type="submit"
          disabled={submitting}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-60"
        >
          <Mail className="w-4 h-4" />
          {mode === 'signup' ? '使用 Email 註冊' : '使用 Email 登入'}
        </button>
      </form>

      <button
        type="button"
        onClick={handleGoogleLogin}
        className="w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
      >
        使用 Google 帳號一鍵登入
      </button>
    </section>
  )
}