import type { Metadata } from 'next'
import Link from 'next/link'
import { Gamepad2, Brain, KeyRound, Search, EyeOff, Copy, Shield, ArrowRight } from 'lucide-react'
import { PageHeader } from '@/components/shared/section-heading'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = { title: 'Mini-games & Challenges' }

const games = [
  { icon: Gamepad2, name: 'Hide & Seek', text: 'A short virtual seeker round with a compact game map.' },
  { icon: Brain, name: 'Quick Quiz', text: 'Race a timer to answer general-knowledge questions.' },
  { icon: Brain, name: 'Memory Match', text: 'Remember patterns and match the sequence.' },
  { icon: KeyRound, name: 'Code Breaker', text: 'Solve clue-based code puzzles before time runs out.' },
  { icon: Search, name: 'Scavenger Clues', text: 'Complete safe, digital clue prompts inside the app.' },
]
const abilities = [
  { icon: EyeOff, name: 'Blackout', text: 'Temporarily hide your avatar in a virtual mini-game.' },
  { icon: Copy, name: 'Clone', text: 'Create a decoy avatar in a virtual mini-game.' },
  { icon: Search, name: 'Scanner', text: 'Reveal a virtual hint.' },
  { icon: Shield, name: 'Shield', text: 'Block one virtual ability.' },
]

export default function MiniGamesPage() {
  return (
    <>
      <PageHeader eyebrow="Play something extra" title="Mini-games & challenges" description="Optional digital challenges that add variety between MANHUNT rounds." />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:px-6">
        <section>
          <h2 className="mb-4 text-xl font-semibold">Mini-games</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {games.map(({ icon: Icon, name, text }) => <article key={name} className="rounded-2xl border border-border bg-card p-5"><span className="mb-4 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" /></span><h3 className="font-semibold">{name}</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p></article>)}
          </div>
        </section>
        <section>
          <h2 className="mb-4 text-xl font-semibold">Virtual abilities</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {abilities.map(({ icon: Icon, name, text }) => <article key={name} className="rounded-2xl border border-border bg-card p-4"><span className="mb-3 flex size-9 items-center justify-center rounded-lg bg-accent text-primary"><Icon className="size-4" /></span><h3 className="font-semibold">{name}</h3><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{text}</p></article>)}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">These abilities affect only virtual avatars and mini-game state. MANHUNT does not reveal, conceal or falsify anyone's real-world position.</p>
        </section>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-5"><div><h2 className="font-semibold">Ready to play?</h2><p className="mt-1 text-sm text-muted-foreground">Create a game and choose which mini-games and abilities are available.</p></div><Button render={<Link href="/create" />}>Create a game <ArrowRight className="size-4" /></Button></div>
      </div>
    </>
  )
}
