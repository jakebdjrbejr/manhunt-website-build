import Link from 'next/link'
import { Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function SignInRequired({ next, action }: { next: string; action: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-20 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-accent text-primary">
        <Lock className="size-6" />
      </span>
      <h2 className="text-2xl font-bold">Log in to {action}</h2>
      <p className="text-sm leading-relaxed text-muted-foreground">
        A free player account keeps lobbies fair, lets you confirm catches and records your stats.
      </p>
      <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
        <Button size="lg" className="h-11 font-semibold" render={<Link href={`/auth/login?next=${encodeURIComponent(next)}`} />}>
          Log in
        </Button>
        <Button size="lg" variant="outline" className="h-11" render={<Link href="/auth/sign-up" />}>
          Create account
        </Button>
      </div>
    </div>
  )
}
