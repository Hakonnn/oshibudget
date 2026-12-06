import { useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string
            nonce: string
            callback: (response: { credential: string }) => void
          }) => void
          renderButton: (
            parent: HTMLElement,
            options: { theme?: string; size?: string; width?: number; text?: string },
          ) => void
        }
      }
    }
  }
}

/** 產生隨機 nonce 與其 SHA-256 雜湊值，防止登入憑證遭重放攻擊 */
async function generateNonce(): Promise<[string, string]> {
  const nonce = btoa(
    String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))),
  )
  const encoded = new TextEncoder().encode(nonce)
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoded)
  const hashedNonce = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  return [nonce, hashedNonce]
}

interface GoogleSignInButtonProps {
  onError: (msg: string) => void
}

export function GoogleSignInButton({ onError }: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined

  useEffect(() => {
    if (!clientId || !supabase) return
    let cancelled = false

    async function initButton() {
      // 等待 index.html 的 Google 腳本載入完成
      let tries = 0
      while (!window.google?.accounts?.id && tries < 20) {
        await new Promise((r) => setTimeout(r, 150))
        tries += 1
      }
      if (cancelled || !window.google?.accounts?.id || !containerRef.current) return

      const [nonce, hashedNonce] = await generateNonce()
      if (cancelled) return

      window.google.accounts.id.initialize({
        client_id: clientId!,
        nonce: hashedNonce,
        callback: async (response) => {
          if (!supabase) return
          const { error } = await supabase.auth.signInWithIdToken({
            provider: 'google',
            token: response.credential,
            nonce,
          })
          if (error) onError(error.message)
        },
      })

      containerRef.current.innerHTML = ''
      window.google.accounts.id.renderButton(containerRef.current, {
        theme: 'outline',
        size: 'large',
        width: 320,
        text: 'signin_with',
      })
    }

    void initButton()
    return () => {
      cancelled = true
    }
  }, [clientId, onError])

  if (!clientId) return null

  return <div ref={containerRef} className="flex justify-center pt-1" />
}