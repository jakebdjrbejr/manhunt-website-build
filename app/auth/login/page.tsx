import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthCard } from '@/components/auth/auth-card'
import { LoginForm } from '@/components/auth/login-form'

export const metadata: Metadata = { title: 'Login' }

export default function LoginPage() {
  return (
    <AuthCard title="Welcome back, hunter" description="Log in to create, join and track your games.">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthCard>
  )
}
