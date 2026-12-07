import type { Metadata } from 'next'
import Link from 'next/link'
import { MapPinned, Users, ShieldCheck, Flag, Gamepad2 } from 'lucide-react'
import { PageHeader } from '@/components/shared/section-heading'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = { title: 'How to Play' }

const steps = [
  { icon: Users, title: 'Create or join a lobby', text: 'Host a game and share its six-character code, or join a public lobby from the Play page.' },
  { icon: MapPinned, title: 'Agree the play area', text: 'Check the boundary and rules with everyone before starting. The map shows the agreed area only, not live player positions.' },
  { icon: ShieldCheck, title: 'Get ready and choose roles', text: 'Everyone marks themselves ready. The host can assign hunters when host selection is enabled; otherwise hunters are selected automatically.' },
  { icon: Flag, title: 'Play fairly and confirm catches', text: 'Follow the host’s rules. Catches are confirmed digitally by the hider using a one-time code. No physical contact is needed.' },
  { icon: Gamepad2, title: 'Earn rewards', text: 'Completed games, wins and confirmed catches can award tokens. Optional mini-games are currently practice rounds.' },
]
export default function HowToPlayPage() {
  return <><PageHeader eyebrow="New to MANHUNT?" title="How to play" description="A quick guide to setting up a fair, safe game." /><div className="mx-auto max-w-4xl px-4 py-10 md:px-6"><div className="grid gap-4">{steps.map(({icon:Icon,title,text},i) => <article key={title} className="flex gap-4 rounded-2xl border border-border bg-card p-5"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" /></span><div><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Step {i+1}</p><h2 className="mt-1 font-semibold">{title}</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p></div></article>)}</div><div className="mt-6 flex flex-wrap gap-3"><Button render={<Link href="/create" />}>Create a game</Button><Button variant="outline" render={<Link href="/play" />}>Join a game</Button></div></div></>
}
