import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { PageHeader } from '@/components/shared/section-heading'
import { Button } from '@/components/ui/button'
import { MiniGamesArcade } from '@/components/game/mini-games-arcade'
import { AbilityStore } from '@/components/game/ability-store'

export const metadata: Metadata = { title: 'Mini-games & Challenges' }

export default function MiniGamesPage() {
  return (
    <>
      <PageHeader eyebrow="Play something extra" title="Mini-games & challenges" description="Play quick digital challenges and build your virtual ability inventory." />
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 md:px-6">
        <section>
          <div className="mb-5"><h2 className="text-xl font-semibold">Play now</h2><p className="mt-1 text-sm text-muted-foreground">Choose a game and start a practice round. These games run inside the app and do not affect live game results yet.</p></div>
          <MiniGamesArcade />
        </section>
        <AbilityStore />
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-5"><div><h2 className="font-semibold">Ready to play MANHUNT?</h2><p className="mt-1 text-sm text-muted-foreground">Create a game and choose which mini-games are available.</p></div><Button render={<Link href="/create" />}>Create a game <ArrowRight className="size-4" /></Button></div>
      </div>
    </>
  )
}
