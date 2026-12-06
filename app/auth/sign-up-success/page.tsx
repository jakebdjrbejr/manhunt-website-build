import Link from 'next/link'
import { MailCheck } from 'lucide-react'
import { AuthCard } from '@/components/auth/auth-card'
import { Button } from '@/components/ui/button'

export default function SignUpSuccessPage() {
  return (
    <AuthCard title="Check your inbox" description="If this email can be registered, we've sent a confirmation link.">
      <div className="flex flex-col items-center gap-4 text-center">
        <MailCheck className="size-10 text-primary" />
        <p className="text-sm leading-relaxed text-muted-foreground">
          Click the link in the email to activate your account, then log in to start playing.
        </p>
        <Button variant="outline" className="h-10 w-full" render={<Link href="/auth/login" />}>
          Go to login
        </Button>
      </div>
    </AuthCard>
  )
}
