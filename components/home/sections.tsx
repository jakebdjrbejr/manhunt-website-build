import Link from 'next/link'
import {
  AlarmClock,
  ArrowRight,
  BellRing,
  Map,
  OctagonX,
  Radio,
  ShieldCheck,
  Trophy,
  UserCheck,
  Users,
  EyeOff,
  Handshake,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Reveal } from '@/components/shared/reveal'
import { SectionHeading } from '@/components/shared/section-heading'
import { timeAgo } from '@/lib/format'
import type { Announcement } from '@/lib/types'

const STEPS = [
  { title: 'Draw the zone', body: 'The host searches a park or neighbourhood and sets a circular boundary on the live map.', icon: Map },
  { title: 'Share the code', body: 'Friends join with a six-character code or find your public lobby in the browser.', icon: Users },
  { title: 'Get your role', body: 'Hunters are picked at random or by the host. Everyone else hides when the timer starts.', icon: UserCheck },
  { title: 'Hunt and report', body: 'Hunters report catches digitally. Hiders confirm or dispute. The host settles disputes.', icon: Radio },
]

const FEATURES = [
  { title: 'Live play-area map', body: 'Real streets via MapLibre and OpenFreeMap. Pan, zoom and resize your boundary.', icon: Map },
  { title: 'Realtime lobbies', body: 'Ready-ups, joins and kicks sync instantly for every player in the lobby.', icon: BellRing },
  { title: 'Server-side timer', body: 'The countdown is anchored to the server so every device ends the round together.', icon: AlarmClock },
  { title: 'Digital catches', body: 'Report, confirm, dispute and resolve. No tagging or contact is ever needed.', icon: Handshake },
  { title: 'Ranked leaderboards', body: 'Wins, games played, win rate and catches roll up into global rankings.', icon: Trophy },
  { title: 'Emergency stop', body: 'Any player can end the game instantly if something feels unsafe.', icon: OctagonX },
]

export function HowItWorks() {
  return (
    <section className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-20 md:px-6">
      <SectionHeading eyebrow="How it works" title="From zero to hunt in under a minute" />
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s, i) => (
          <Reveal key={s.title} delay={i * 0.08} as="li">
            <div className="group flex h-full flex-col gap-4 rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/40">
              <div className="flex items-center justify-between">
                <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-primary">
                  <s.icon className="size-5" />
                </span>
                <span className="font-mono text-sm text-muted-foreground">Step {i + 1}</span>
              </div>
              <h3 className="text-lg font-semibold">{s.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{s.body}</p>
            </div>
          </Reveal>
        ))}
      </ol>
    </section>
  )
}

export function Features() {
  return (
    <section className="border-y border-border bg-card/30">
      <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-20 md:px-6">
        <SectionHeading eyebrow="Platform" title="Built like a real game, played in the real world" />
        <div className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={i * 0.05}>
              <div className="flex h-full flex-col gap-3 bg-background p-6 transition-colors hover:bg-card">
                <f.icon className="size-6 text-primary" />
                <h3 className="font-semibold">{f.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{f.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

const CATEGORY_LABEL: Record<Announcement['category'], string> = {
  update: 'Update',
  feature: 'New feature',
  news: 'News',
  notice: 'Notice',
}

export function LatestAnnouncements({ items }: { items: Announcement[] }) {
  return (
    <section className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-20 md:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <SectionHeading eyebrow="Announcements" title="Latest from MANHUNT" />
        <Button variant="ghost" className="self-start sm:self-auto" render={<Link href="/announcements" />}>
          View all <ArrowRight />
        </Button>
      </div>
      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground">
          No announcements yet.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {items.map((a, i) => (
            <Reveal key={a.id} delay={i * 0.08}>
              <Link
                href={`/announcements#${a.id}`}
                className="flex h-full flex-col gap-3 rounded-2xl border border-border bg-card p-6 transition-all hover:-translate-y-0.5 hover:border-primary/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={a.category === 'notice' ? 'destructive' : 'secondary'}>{CATEGORY_LABEL[a.category]}</Badge>
                  <span className="text-xs text-muted-foreground">{timeAgo(a.created_at)}</span>
                </div>
                <h3 className="text-lg font-semibold">{a.title}</h3>
                <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{a.body}</p>
              </Link>
            </Reveal>
          ))}
        </div>
      )}
    </section>
  )
}

const SAFETY = [
  { icon: EyeOff, text: 'No live tracking. Only the agreed boundary is ever shown.' },
  { icon: Handshake, text: 'Catches are digital. Never grab, tackle, block or touch anyone.' },
  { icon: OctagonX, text: 'Any player can trigger an emergency stop at any time.' },
  { icon: ShieldCheck, text: 'Play in public spaces, stay off roads and respect private property.' },
]

export function SafetyBlock() {
  return (
    <section className="mx-auto max-w-7xl px-4 pb-20 md:px-6">
      <div className="flex flex-col gap-8 rounded-3xl border border-primary/25 bg-accent/40 p-8 md:flex-row md:items-center md:gap-12 md:p-12">
        <div className="flex max-w-md flex-col gap-3">
          <span className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <ShieldCheck className="size-6" />
          </span>
          <h2 className="text-3xl font-bold">Safety is the first rule</h2>
          <p className="leading-relaxed text-muted-foreground">
            MANHUNT organises the game. You stay in control of your own safety and privacy.
          </p>
          <Link href="/how-to-play#safety" className="text-sm font-medium text-primary hover:underline">
            Read the full safety guide
          </Link>
        </div>
        <ul className="grid flex-1 gap-4 sm:grid-cols-2">
          {SAFETY.map((s) => (
            <li key={s.text} className="flex gap-3 rounded-xl border border-border bg-background/60 p-4">
              <s.icon className="mt-0.5 size-5 shrink-0 text-primary" />
              <span className="text-sm leading-relaxed">{s.text}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
