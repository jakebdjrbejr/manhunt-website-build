import Link from 'next/link'
import { AuthCard } from '@/components/auth/auth-card'
import { Button } from '@/components/ui/button'

export default function AuthErrorPage() {
  return (
    <AuthCard title="That link didn't work" description="The confirmation link may have expired or already been used.">
      <Button className="h-10" render={<Link href="/auth/login" />}>
        Back to login
      </Button>
    </AuthCard>
  )
}
