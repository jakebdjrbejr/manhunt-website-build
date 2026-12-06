import type { Metadata } from 'next'
import { SignInRequired } from '@/components/auth/sign-in-required'
import { CreateGameForm } from '@/components/game/create-game-form'
import { PageHeader } from '@/components/shared/section-heading'
import { getSession } from '@/lib/session'

export const metadata: Metadata = { title: 'Create Game' }

export default async function CreatePage() {
  const session = await getSession()
  return (
    <>
      <PageHeader
        eyebrow="Host a game"
        title="Create a game"
        description="Set the rules, draw the play area and get a code to share with your players."
      />
      {session ? <CreateGameForm /> : <SignInRequired next="/create" action="host a game" />}
    </>
  )
}
