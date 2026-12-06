import type { Metadata } from 'next'
import { AuthCard } from '@/components/auth/auth-card'
import { SignUpForm } from '@/components/auth/sign-up-form'

export const metadata: Metadata = { title: 'Register' }

export default function SignUpPage() {
  return (
    <AuthCard title="Join the hunt" description="Create your player account to host and join games.">
      <SignUpForm />
    </AuthCard>
  )
}
