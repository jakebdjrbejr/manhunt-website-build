'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createClient } from '@/lib/supabase/client'

const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/

export function SignUpForm() {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [consent, setConsent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!USERNAME_RE.test(username)) return setError('Username must be 3–20 letters, numbers or underscores.')
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    if (password !== repeat) return setError('Passwords do not match.')
    if (!consent) return setError('Please agree to the safety rules to continue.')

    setLoading(true)
    const { error } = await createClient().auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ?? `${window.location.origin}/auth/callback`,
        data: { username },
      },
    })
    setLoading(false)
    if (error) {
      const code = error.code ?? ''
      if (code === 'weak_password') setError('That password is too weak. Try a longer one.')
      else if (code === 'email_address_invalid') setError('Please use a valid email address.')
      else if (error.status === 429 || code.includes('rate_limit')) setError('Too many sign-up attempts. Please wait and try again.')
      else if (code === 'user_already_exists') router.push('/auth/sign-up-success')
      else setError('Sign-up failed unexpectedly. Please try again.')
      return
    }
    router.push('/auth/sign-up-success')
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor="username">Username</Label>
        <Input id="username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} className="h-11" maxLength={20} />
        <p className="text-xs text-muted-foreground">Shown to other players. 3–20 characters.</p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">Password</Label>
          <Input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-11" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="repeat">Repeat password</Label>
          <Input id="repeat" type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} className="h-11" />
        </div>
      </div>
      <label className="flex items-start gap-3 rounded-lg border border-border bg-background/50 p-3 text-sm leading-relaxed">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 size-4 accent-primary" />
        <span className="text-muted-foreground">
          I will play in public spaces, never use physical contact, and respect the{' '}
          <Link href="/how-to-play#safety" className="text-primary hover:underline">
            safety rules
          </Link>
          .
        </span>
      </label>
      {error && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="glow-primary h-11 font-semibold" disabled={loading}>
        {loading && <Loader2 className="animate-spin" />} Create account
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link href="/auth/login" className="font-medium text-primary hover:underline">
          Log in
        </Link>
      </p>
    </form>
  )
}
