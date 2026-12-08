import { useEffect, useState, type FormEvent } from 'react'
import { KeyRound, LogOut, Mail, RefreshCw, ShieldCheck, UserX } from 'lucide-react'
import { syncCloudWithLocal } from '../db/cloudSync'
import { useAuth } from '../hooks/useAuth'
import { useI18n } from '../i18n/I18nContext'
import type { Language } from '../i18n/translations'
import { supabase } from '../lib/supabase'
import { clearAllData } from '../utils/backup'
import { GoogleSignInButton } from './GoogleSignInButton'

const AUTH_TEXT: Record<
  Language,
  {
    offline: string
    checking: string
    title: string
    login: string
    signup: string
    emailPlaceholder: string
    passwordPlaceholder: string
    emailLoginBtn: string
    emailSignupBtn: string
    forgotPwd: string
    loggedIn: string
    logout: string
    autoSyncHint: string
    syncing: string
    syncNow: string
    changePwd: string
    deleteAcc: string
    newPwdPlaceholder: string
    confirmChange: string
    pwdTooShort: string
    signupSuccess: string
    needEmailForReset: string
    resetSent: string
    pwdUpdated: string
    recoveryHint: string
    pushedMsg: string
    pulledMsg: string
    deletedMsg: string
  }
> = {
  'zh-TW': {
    offline: '目前為純本地離線模式（未設定雲端連線環境變數）。',
    checking: '檢查登入狀態中...',
    title: '雲端帳號（跨裝置同步）',
    login: '登入',
    signup: '註冊',
    emailPlaceholder: '電子郵件（例如 name@gmail.com）',
    passwordPlaceholder: '密碼（至少 6 碼）',
    emailLoginBtn: '使用 Email 登入',
    emailSignupBtn: '使用 Email 註冊',
    forgotPwd: '忘記密碼？寄送重設連結',
    loggedIn: '已登入雲端帳號',
    logout: '登出',
    autoSyncHint: '新增或修改消費時將自動同步至雲端',
    syncing: '同步中...',
    syncNow: '立即同步',
    changePwd: '更改密碼',
    deleteAcc: '刪除帳號',
    newPwdPlaceholder: '輸入新密碼（至少 6 碼）',
    confirmChange: '確認修改',
    pwdTooShort: '密碼長度至少需要 6 個字元',
    signupSuccess: '註冊成功！請至信箱點擊驗證連結後登入。',
    needEmailForReset: '請先在上方輸入電子郵件，再點擊「忘記密碼」',
    resetSent: '重設密碼信已寄出！請至信箱點擊連結。',
    pwdUpdated: '密碼已成功更新！',
    recoveryHint: '請在下方輸入你的新密碼完成重設。',
    pushedMsg: '已將本地資料備份至雲端！',
    pulledMsg: '已與雲端帳本同步完成！',
    deletedMsg: '帳號與雲端資料已永久刪除。',
  },
  en: {
    offline: 'Local-only offline mode (cloud sync not configured).',
    checking: 'Checking sign-in status...',
    title: 'Cloud Account (Cross-Device Sync)',
    login: 'Sign In',
    signup: 'Sign Up',
    emailPlaceholder: 'Email (e.g., name@gmail.com)',
    passwordPlaceholder: 'Password (min 6 characters)',
    emailLoginBtn: 'Sign In with Email',
    emailSignupBtn: 'Sign Up with Email',
    forgotPwd: 'Forgot password? Send reset link',
    loggedIn: 'Signed in to Cloud',
    logout: 'Sign Out',
    autoSyncHint: 'Changes sync automatically to the cloud',
    syncing: 'Syncing...',
    syncNow: 'Sync Now',
    changePwd: 'Change Password',
    deleteAcc: 'Delete Account',
    newPwdPlaceholder: 'New password (min 6 characters)',
    confirmChange: 'Update',
    pwdTooShort: 'Password must be at least 6 characters',
    signupSuccess: 'Signed up! Check your email to verify before signing in.',
    needEmailForReset: 'Enter your email above before clicking Forgot Password',
    resetSent: 'Password reset email sent! Check your inbox.',
    pwdUpdated: 'Password updated successfully!',
    recoveryHint: 'Enter your new password below to finish resetting.',
    pushedMsg: 'Local data backed up to cloud!',
    pulledMsg: 'Synced with cloud successfully!',
    deletedMsg: 'Account and cloud data permanently deleted.',
  },
  ja: {
    offline: 'ローカル専用モード（クラウド同期未設定）。',
    checking: 'ログイン状態を確認中...',
    title: 'クラウドアカウント（端末間同期）',
    login: 'ログイン',
    signup: '新規登録',
    emailPlaceholder: 'メールアドレス（例：name@gmail.com）',
    passwordPlaceholder: 'パスワード（6文字以上）',
    emailLoginBtn: 'メールでログイン',
    emailSignupBtn: 'メールで新規登録',
    forgotPwd: 'パスワードを忘れた方はこちら',
    loggedIn: 'クラウドにログイン中',
    logout: 'ログアウト',
    autoSyncHint: '追加・編集したデータは自動でクラウド同期されます',
    syncing: '同期中...',
    syncNow: '今すぐ同期',
    changePwd: 'パスワード変更',
    deleteAcc: 'アカウント削除',
    newPwdPlaceholder: '新しいパスワード（6文字以上）',
    confirmChange: '変更する',
    pwdTooShort: 'パスワードは6文字以上にしてください',
    signupSuccess: '登録完了！届いた確認メールのリンクをクリックしてください。',
    needEmailForReset: '先に上の欄へメールアドレスを入力してください',
    resetSent: 'パスワード再設定メールを送信しました。',
    pwdUpdated: 'パスワードを更新しました！',
    recoveryHint: '下に新しいパスワードを入力して再設定を完了してください。',
    pushedMsg: 'ローカルデータをクラウドに保存しました！',
    pulledMsg: 'クラウドと同期しました！',
    deletedMsg: 'アカウントとクラウドデータを完全に削除しました。',
  },
}

export function AuthCard() {
  const { lang } = useI18n()
  const t = AUTH_TEXT[lang]
  const { user, loading, isCloudEnabled } = useAuth()
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [statusMsg, setStatusMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncMsg, setSyncMsg] = useState('')
  const [showChangePwd, setShowChangePwd] = useState(false)
  const [newPassword, setNewPassword] = useState('')

  useEffect(() => {
    if (!supabase) return
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setShowChangePwd(true)
        setStatusMsg(t.recoveryHint)
      }
    })
    return () => listener.subscription.unsubscribe()
  }, [t.recoveryHint])

  useEffect(() => {
    if (!user) return
    void handleManualSync(user.id)
  }, [user?.id])

  async function handleManualSync(userId: string) {
    setSyncing(true)
    setSyncMsg(t.syncing)
    try {
      const action = await syncCloudWithLocal(userId)
      setSyncMsg(action === 'pushed' ? t.pushedMsg : t.pulledMsg)
    } catch (err) {
      const detail =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : String(err)
      setSyncMsg(`Sync error: ${detail}`)
    } finally {
      setSyncing(false)
    }
  }

  if (!isCloudEnabled || !supabase) {
    return (
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 text-xs text-slate-500">
        {t.offline}
      </section>
    )
  }

  if (loading) {
    return (
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 text-sm text-slate-500">
        {t.checking}
      </section>
    )
  }

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setErrorMsg('')
    setStatusMsg('')

    if (password.length < 6) {
      setErrorMsg(t.pwdTooShort)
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
        setStatusMsg(t.signupSuccess)
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (error) throw error
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleForgotPassword() {
    if (!supabase) return
    setErrorMsg('')
    setStatusMsg('')
    if (!email.trim()) {
      setErrorMsg(t.needEmailForReset)
      return
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin + window.location.pathname,
    })
    if (error) setErrorMsg(error.message)
    else setStatusMsg(t.resetSent)
  }

  async function handleUpdatePassword(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setErrorMsg('')
    setStatusMsg('')
    if (newPassword.length < 6) {
      setErrorMsg(t.pwdTooShort)
      return
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) {
      setErrorMsg(error.message)
    } else {
      setNewPassword('')
      setShowChangePwd(false)
      setStatusMsg(t.pwdUpdated)
    }
  }

  async function handleDeleteAccount() {
    if (!supabase) return
    if (
      !window.confirm(
        '確定永久刪除帳號與所有雲端資料嗎？ / Permanently delete your account and cloud data?',
      )
    ) {
      return
    }
    const check = window.prompt('請輸入「DELETE」或「刪除帳號」確認：')
    if (check !== '刪除帳號' && check?.toUpperCase() !== 'DELETE') return

    const { error } = await supabase.rpc('delete_own_account')
    if (error) {
      setErrorMsg(error.message)
      return
    }
    await clearAllData()
    await supabase.auth.signOut()
    setStatusMsg(t.deletedMsg)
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
                {t.loggedIn}
              </p>
              <p className="text-sm font-medium truncate">{user.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" /> {t.logout}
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
            {syncMsg || t.autoSyncHint}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => handleManualSync(user.id)}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? t.syncing : t.syncNow}
            </button>
            <button
              onClick={() => setShowChangePwd((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium"
            >
              <KeyRound className="w-3.5 h-3.5" /> {t.changePwd}
            </button>
            <button
              onClick={handleDeleteAccount}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-medium"
            >
              <UserX className="w-3.5 h-3.5" /> {t.deleteAcc}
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
              placeholder={t.newPwdPlaceholder}
              className={inputClass}
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold shrink-0"
            >
              {t.confirmChange}
            </button>
          </form>
        )}
      </section>
    )
  }

  return (
    <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-base">{t.title}</h2>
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
            {t.login}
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
            {t.signup}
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
          placeholder={t.emailPlaceholder}
          className={inputClass}
        />
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={t.passwordPlaceholder}
          className={inputClass}
        />
        <button
          type="submit"
          disabled={submitting}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-60"
        >
          <Mail className="w-4 h-4" />
          {mode === 'signup' ? t.emailSignupBtn : t.emailLoginBtn}
        </button>
      </form>

      {mode === 'login' && (
        <div className="text-right">
          <button
            type="button"
            onClick={handleForgotPassword}
            className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            {t.forgotPwd}
          </button>
        </div>
      )}

      <GoogleSignInButton onError={setErrorMsg} />
    </section>
  )
}