import type { Metadata } from 'next'
import { PageHeader } from '@/components/shared/section-heading'
import { JoinGameBrowser } from '@/components/game/join-game-browser'

export const metadata: Metadata = { title: 'Join a Game' }

export default function PlayPage() {
  return <><PageHeader eyebrow="Find your next round" title="Join a game" description="Enter an invite code or find an open public lobby." /><JoinGameBrowser /></>
}
