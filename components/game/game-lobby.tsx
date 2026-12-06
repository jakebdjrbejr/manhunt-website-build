'use client'

import Link from 'next/link'
import useSWR from 'swr'
import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Clock3, Copy, MapPinned, RefreshCw, Users } from 'lucide-react'
import { toast } from 'sonner'
import { CatchVerificationPanel } from '@/components/game/catch-verification-panel'
import { PlayAreaMap } from '@/components/map/play-area-map'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { createClient } from '@/lib/supabase/client'
import { fetchGameByCode, fetchMembers } from '@/lib/game-api'
import type { Game, GameMember } from '@/lib/types'

export function GameLobby({ code }: { code: string }) {
  const { data: game, error, isLoading, mutate } = useSWR<Game | null>(['game-by-code', code], () => fetchGameByCode(code), { refreshInterval: 5000 })
  const { data: members = [], mutate: refreshMembers } = useSWR<GameMember[]>(game ? ['game-members', game.id] : null, () => fetchMembers(game!.id), { refreshInterval: 5000 })
  const [userId, setUserId] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    createClient().auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null))
  }, [])

  async function copyCode() {
    await navigator.clipboard.writeText(code.toUpperCase()).catch(() => null)
    setCopied(true)
    toast.success('Game code copied')
    window.setTimeout(() => setCopied(false), 1500)
  }

  if (isLoading) return <div className="mx-auto max-w-5xl px-4 py-16 text-sm text-muted-foreground">Loading game…</div>
  if (error || !game) return <div className="mx-auto max-w-3xl px-4 py-16"><div className="rounded-2xl border border-border p-6"><h2 className="text-xl font-semibold">Game not found</h2><p className="mt-2 text-sm text-muted-foreground">Check the six-character code or make sure you have joined this game.</p><Button className="mt-4" render={<Link href="/play" />}>Find a game</Button></div></div>

  const me = members.find(member => member.user_id === userId)
  const active = members.filter(member => member.status === 'active')
  const caught = members.filter(member => member.status === 'caught')
  const roleLabel = (member: GameMember) => member.role === 'hunter' ? 'Hunter' : member.role === 'hider' ? 'Hider' : 'Unassigned'

  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 md:px-6">
      <section className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-border bg-card p-5">
        <div><div className="mb-2 flex flex-wrap items-center gap-2"><Badge variant={game.status === 'active' ? 'default' : 'secondary'}>{game.status.toUpperCase()}</Badge><span className="text-xs text-muted-foreground">Hosted by {game.host?.username ?? 'Player'}</span></div><h1 className="text-2xl font-bold">{game.name}</h1>{game.description && <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{game.description}</p>}</div>
        <div className="rounded-xl border border-border bg-background p-3"><p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Game code</p><div className="mt-1 flex items-center gap-2"><span className="font-mono text-xl font-bold tracking-[0.2em]">{game.code}</span><Button size="icon" variant="ghost" aria-label="Copy game code" onClick={copyCode}>{copied ? <CheckCircle2 /> : <Copy />}</Button></div></div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
        <section className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center gap-2"><MapPinned className="size-5 text-primary" /><h2 className="font-semibold">Agreed play area</h2></div>
          <PlayAreaMap area={{ lat: game.center_lat, lng: game.center_lng, radiusM: game.radius_m }} className="h-[340px] sm:h-[420px]" />
          <p className="mt-3 text-xs text-muted-foreground">This map shows the shared game boundary only. It does not show players' live positions.</p>
        </section>

        <section className="grid content-start gap-4">
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 font-semibold"><Users className="size-4" /> Players</h2><span className="text-xs text-muted-foreground">{active.length} active · {caught.length} caught</span></div>
            <div className="grid gap-2">{members.map(member => <div key={member.user_id} className="flex items-center justify-between gap-3 rounded-xl bg-muted/50 px-3 py-2"><span className="truncate text-sm font-medium">{member.profile?.username ?? 'Player'}{member.user_id === game.host_id ? ' · Host' : ''}</span><span className="shrink-0 text-xs text-muted-foreground">{member.status === 'caught' ? 'Caught' : roleLabel(member)}</span></div>)}</div>
            <Button variant="outline" className="mt-3 w-full" onClick={() => { mutate(); refreshMembers() }}><RefreshCw className="size-4" /> Refresh players</Button>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <h2 className="mb-3 flex items-center gap-2 font-semibold"><Clock3 className="size-4" /> Game details</h2>
            <dl className="grid grid-cols-2 gap-3 text-sm"><div><dt className="text-xs text-muted-foreground">Duration</dt><dd className="mt-1 font-medium">{game.duration_minutes} minutes</dd></div><div><dt className="text-xs text-muted-foreground">Players</dt><dd className="mt-1 font-medium">{members.length}/{game.max_players}</dd></div><div><dt className="text-xs text-muted-foreground">Minimum</dt><dd className="mt-1 font-medium">{game.min_players}</dd></div><div><dt className="text-xs text-muted-foreground">Hunters</dt><dd className="mt-1 font-medium">{game.hunter_count}</dd></div></dl>
          </div>
        </section>
      </div>

      {me && game.status === 'active' && <section className="rounded-2xl border border-border bg-card p-5"><h2 className="mb-4 text-lg font-semibold">Catch confirmation</h2><CatchVerificationPanel code={game.code} /></section>}
      {!me && <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm"><AlertTriangle className="mt-0.5 size-5 text-amber-600" /><p>You're viewing the shared game details. Join the game to see your player controls and catch-confirmation tools.</p></div>}
      {game.rules && <section className="rounded-2xl border border-border bg-card p-5"><h2 className="mb-2 font-semibold">Game rules</h2><p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{game.rules}</p></section>}
    </div>
  )
}
