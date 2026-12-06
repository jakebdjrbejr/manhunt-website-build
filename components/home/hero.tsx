'use client'

import Image from 'next/image'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { ArrowRight, KeyRound, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: 0.1 + i * 0.1, duration: 0.5, ease: 'easeOut' as const } }),
}

export function Hero() {
  return (
    <section className="relative isolate overflow-hidden border-b border-border">
      <Image
        src="/images/hero-night-city.png"
        alt=""
        fill
        priority
        sizes="100vw"
        className="-z-20 object-cover opacity-40"
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-background/40 via-background/75 to-background" />
      <div className="grid-bg absolute inset-0 -z-10 opacity-40" />

      <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-7xl flex-col items-center justify-center gap-10 px-4 py-20 md:flex-row md:justify-between md:px-6">
        <div className="flex max-w-2xl flex-col items-center gap-6 text-center md:items-start md:text-left">
          <motion.span
            custom={0}
            variants={fadeUp}
            initial="hidden"
            animate="show"
            className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium tracking-widest text-primary uppercase"
          >
            <span className="size-1.5 animate-pulse rounded-full bg-primary" />
            Team up. Solve clues. Play safely.
          </motion.span>
          <motion.h1
            custom={1}
            variants={fadeUp}
            initial="hidden"
            animate="show"
            className="font-display text-6xl leading-none font-bold tracking-tight sm:text-7xl lg:text-8xl"
          >
            MAN<span className="text-glow text-primary">HUNT</span>
          </motion.h1>
          <motion.p
            custom={2}
            variants={fadeUp}
            initial="hidden"
            animate="show"
            className="max-w-xl text-lg leading-relaxed text-pretty text-muted-foreground"
          >
            Create a private clue challenge, share a six-character code and split your group into{' '}
            <span className="font-semibold text-hunter">Checkpoint teams</span> and{' '}
            <span className="font-semibold text-primary">Clue teams</span>. Everyone stays with their own team in one agreed,
            supervised public venue. No chasing, hiding, live location sharing or physical contact.
          </motion.p>
          <motion.div
            custom={3}
            variants={fadeUp}
            initial="hidden"
            animate="show"
            className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row"
          >
            <Button size="lg" className="glow-primary h-14 px-8 font-display text-lg font-bold tracking-wider" render={<Link href="/play" />}>
              PLAY NOW <ArrowRight className="size-5" />
            </Button>
            <Button size="lg" variant="outline" className="h-14 px-6 font-semibold" render={<Link href="/create" />}>
              <Plus /> Create game
            </Button>
            <Button size="lg" variant="outline" className="h-14 px-6 font-semibold" render={<Link href="/join" />}>
              <KeyRound /> Join game
            </Button>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3, duration: 0.7, ease: 'easeOut' }}
          className="relative hidden aspect-square w-full max-w-sm md:block lg:max-w-md"
          aria-hidden="true"
        >
          <RadarDisplay />
        </motion.div>
      </div>
    </section>
  )
}

function RadarDisplay() {
  return (
    <div className="relative size-full rounded-full border border-primary/30 bg-card/40 backdrop-blur-sm">
      {[0.75, 0.5, 0.25].map((s) => (
        <div
          key={s}
          className="absolute rounded-full border border-primary/20"
          style={{ inset: `${((1 - s) / 2) * 100}%` }}
        />
      ))}
      <div className="absolute inset-y-0 left-1/2 w-px bg-primary/15" />
      <div className="absolute inset-x-0 top-1/2 h-px bg-primary/15" />
      <div
        className="absolute inset-0 animate-sweep rounded-full"
        style={{ background: 'conic-gradient(from 0deg, transparent 0deg, transparent 300deg, var(--primary) 360deg)', opacity: 0.35 }}
      />
      <span className="absolute top-[28%] left-[62%] size-2.5 rounded-full bg-hunter shadow-[0_0_12px_var(--hunter)]" />
      <span className="absolute top-[64%] left-[30%] size-2 rounded-full bg-primary shadow-[0_0_12px_var(--primary)]" />
      <span className="absolute top-[42%] left-[22%] size-2 rounded-full bg-primary shadow-[0_0_12px_var(--primary)]" />
      <div className="absolute inset-[46%] rounded-full bg-primary" />
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full border border-border bg-background/80 px-3 py-1 font-mono text-xs text-muted-foreground">
        TEAM CLUE MODE
      </div>
    </div>
  )
}
