import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PageHeader } from '@/components/shared/section-heading'
import { GameLobby } from '@/components/game/game-lobby'

export const metadata: Metadata = { title: 'Game Lobby' }

export default async function GamePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  if (!/^[A-Z0-9]{6}$/i.test(code)) notFound()
  return <><PageHeader eyebrow="MANHUNT game" title="Game lobby" description="See the agreed play area, game details and confirmed catch updates." /><GameLobby code={code} /></>
}
