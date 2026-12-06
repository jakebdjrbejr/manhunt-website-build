import type { Metadata } from 'next'
import Link from 'next/link'
import { Copy, EyeOff, Search, Shield, ArrowRight } from 'lucide-react'
import { PageHeader } from '@/components/shared/section-heading'
import { Button } from '@/components/ui/button'
import { MiniGamesArcade } from '@/components/game/mini-games-arcade'

export const metadata: Metadata = { title: 'Mini-games & Challenges' }

const abilities = [
  { icon: EyeOff, name: 'Blackout', text: 'Hide your avatar in a virtual mini-game.' },
  { icon: Copy, name: 'Clone', text: 'Create a decoy avatar in a virtual mini-game.' },
  { icon: Search, name: 'Scanner', text: 'Reveal a virtual hint.' },
  { icon: Shield, name: 'Shield', text: 'Block one virtual ability.' },
]

export default function MiniGamesPage() {
  return (
    <>
      <PageHeader eyebrow="Play something extra" title="Mini-games & challenges" description="Play quick digital challenges between MANHUNT rounds." />
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 md:px-6">
        <section>
          <div className="mb-5"><h2 className="text-xl font-semibold">Play now</h2><p className="mt-1 text-sm text-muted-foreground">Choose a game and start a practice round. These games run inside the app.</p></div>
          <MiniGamesArcade />
        </section>
        <section>
          <h2 className="mb-4 text-xl font-semibold">Abilities in development</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {abilities.map(({ icon: Icon, name, text }) => <article key={name} className="rounded-2xl border border-border bg-card p-4"><span className="mb-3 flex size-9 items-center justify-center rounded-lg bg-accent text-primary"><Icon className="size-4" /></span><h3 className="font-semibold">{name}</h3><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{text}</p></article>)}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">Abilities are being connected to the mini-game system. They affect virtual game state only, never real-world player locations.</p>
        </section>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-5"><div><h2 className="font-semibold">Ready to play MANHUNT?</h2><p className="mt-1 text-sm text-muted-foreground">Create a game and choose which mini-games are available.</p></div><Button render={<Link href="/create" />}>Create a game <ArrowRight className="size-4" /></Button></div>
      </div>
    </>
  )
}
