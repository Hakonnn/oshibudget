import { useEffect, useState, type FormEvent } from 'react'
import { KeyRound, LogOut, Mail, RefreshCw, ShieldCheck, UserX } from 'lucide-react'
import { syncCloudWithLocal } from '../db/cloudSync'
import { useAuth } from '../hooks/useAuth'
import { supabase } from '../lib/supabase'
import { clearAllData } from '../utils/backup'

export function AuthCard() {
  const { user, loading, isCloudEnabled } = useAuth()
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [statusMsg, setStatusMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncMsg, setSyncMsg] = useState('')

  // 更改密碼狀態
  const [showChangePwd, setShowChangePwd] = useState(false)
  const [newPassword, setNewPassword] = useState('')

  // 監聽「點重設密碼信回來」的事件，自動展開改密碼框
  useEffect(() => {
    if (!supabase) return
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setShowChangePwd(true)
        setStatusMsg('請在下方輸入你的新密碼完成重設。')
      }
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!user) return
    void handleManualSync(user.id)
  }, [user?.id])

  async function handleManualSync(userId: string) {
    setSyncing(true)
    setSyncMsg('同步中...')
    try {
      const action = await syncCloudWithLocal(userId)
      setSyncMsg(
        action === 'pushed'
          ? '已將本地資料備份至雲端！'
          : '已與雲端帳本同步完成！',
      )
    } catch (err) {
      const detail =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : String(err)
      setSyncMsg(`同步失敗：${detail}`)
    } finally {
      setSyncing(false)
    }
  }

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
        setStatusMsg('註冊成功！請至信箱點擊驗證連結後登入。')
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

  async function handleForgotPassword() {
    if (!supabase) return
    setErrorMsg('')
    setStatusMsg('')
    if (!email.trim()) {
      setErrorMsg('請先在上方輸入你的電子郵件，再點擊「忘記密碼」')
      return
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin + window.location.pathname,
    })
    if (error) {
      setErrorMsg(error.message)
    } else {
      setStatusMsg('重設密碼信已寄出！請至信箱點擊連結，回到頁面後即可設定新密碼。')
    }
  }

  async function handleUpdatePassword(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setErrorMsg('')
    setStatusMsg('')
    if (newPassword.length < 6) {
      setErrorMsg('新密碼至少需要 6 個字元')
      return
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) {
      setErrorMsg(error.message)
    } else {
      setNewPassword('')
      setShowChangePwd(false)
      setStatusMsg('密碼已成功更新！')
    }
  }

  async function handleDeleteAccount() {
    if (!supabase) return
    if (
      !window.confirm(
        '警告：刪除帳號將永久移除你的會員資格與雲端所有記帳資料，無法復原！確定要繼續嗎？',
      )
    ) {
      return
    }
    const check = window.prompt('請輸入「刪除帳號」四個字作為二次確認：')
    if (check !== '刪除帳號') return

    const { error } = await supabase.rpc('delete_own_account')
    if (error) {
      setErrorMsg(`刪除失敗：${error.message}`)
      return
    }
    await clearAllData()
    await supabase.auth.signOut()
    setStatusMsg('帳號與雲端資料已永久刪除。')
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
    setSyncMsg('')
  }

  const inputClass =
    'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm'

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

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {syncMsg || '新增或修改消費時將自動同步至雲端'}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => handleManualSync(user.id)}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? '同步中...' : '立即同步'}
            </button>
            <button
              onClick={() => setShowChangePwd((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium"
            >
              <KeyRound className="w-3.5 h-3.5" /> 更改密碼
            </button>
            <button
              onClick={handleDeleteAccount}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-medium"
            >
              <UserX className="w-3.5 h-3.5" /> 刪除帳號
            </button>
          </div>
        </div>

        {showChangePwd && (
          <form onSubmit={handleUpdatePassword} className="flex gap-2 pt-2">
            <input
              type="password"
              minLength={6}
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="輸入新密碼（至少 6 碼）"
              className={inputClass}
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold shrink-0"
            >
              確認修改
            </button>
          </form>
        )}
      </section>
    )
  }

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

      {mode === 'login' && (
        <div className="text-right">
          <button
            type="button"
            onClick={handleForgotPassword}
            className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            忘記密碼？寄送重設連結
          </button>
        </div>
      )}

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