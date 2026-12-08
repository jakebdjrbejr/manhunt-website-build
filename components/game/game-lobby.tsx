'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Clock3, Copy, LogOut, MapPinned, RefreshCw, ShieldAlert, Users } from 'lucide-react'
import { toast } from 'sonner'
import { CatchVerificationPanel } from '@/components/game/catch-verification-panel'
import { ChallengePanel } from '@/components/game/challenge-panel'
import { PlayAreaMap } from '@/components/map/play-area-map'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { createClient } from '@/lib/supabase/client'
import { fetchGameByCode, fetchMembers, gameApi } from '@/lib/game-api'
import { ABILITY_LABELS, MINI_GAME_LABELS, featureLabel } from '@/lib/features'
import type { Game, GameMember, MemberRole } from '@/lib/types'

const MINI_GAME_NAMES: Record<string, string> = {
  hide_seek: 'Hide & Seek',
  quick_quiz: 'Quick Quiz',
  memory_match: 'Memory Sequence',
  code_breaker: 'Code Breaker',
  scavenger_clues: 'Scavenger Clues',
}

const ABILITY_NAMES: Record<string, string> = {
  blackout: 'Blackout',
  clone: 'Clone',
  scanner: 'Scanner',
  shield: 'Shield',
}

export function GameLobby({ code }: { code: string }) {
  const router = useRouter()
  const { data: game, error, isLoading, mutate } = useSWR<Game | null>(['game-by-code', code], () => fetchGameByCode(code), { refreshInterval: 5000 })
  const { data: members = [], mutate: refreshMembers } = useSWR<GameMember[]>(game ? ['game-members', game.id] : null, () => fetchMembers(game!.id), { refreshInterval: 5000 })
  const [userId, setUserId] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    createClient().auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null))
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!game || game.status !== 'active') return
    const timer = window.setInterval(() => {
      gameApi.checkTimer(game.id).then(() => mutate()).catch(() => undefined)
    }, 15000)
    return () => window.clearInterval(timer)
  }, [game?.id, game?.status, mutate])

  async function runAction(action: () => Promise<unknown>, success: string, after?: () => void) {
    setBusy(true)
    try {
      await action()
      toast.success(success)
      await Promise.all([mutate(), refreshMembers()])
      after?.()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'That action could not be completed.')
    } finally {
      setBusy(false)
    }
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code.toUpperCase())
      setCopied(true)
      toast.success('Game code copied')
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Could not copy the game code.')
    }
  }

  const me = members.find(member => member.user_id === userId)
  const isHost = Boolean(userId && game?.host_id === userId)
  const active = members.filter(member => member.status === 'active')
  const caught = members.filter(member => member.status === 'caught')
  const allReady = active.length > 0 && active.every(member => member.is_ready)
  const assignedHunters = active.filter(member => member.role === 'hunter').length
  const canStart = Boolean(game && isHost && game.status === 'lobby' && active.length >= game.min_players && allReady &&
    (game.hunter_selection === 'random' || assignedHunters === game.hunter_count))
  const remaining = useMemo(() => {
    if (!game?.ends_at) return null
    return Math.max(0, Math.ceil((new Date(game.ends_at).getTime() - now) / 1000))
  }, [game?.ends_at, now])
  const roleLabel = (member: GameMember) => member.role === 'hunter' ? 'Hunter' : member.role === 'hider' ? 'Hider' : 'Unassigned'
  const timeLabel = remaining === null ? null : `${Math.floor(remaining / 60).toString().padStart(2, '0')}:${(remaining % 60).toString().padStart(2, '0')}`
  const miniGames = game?.feature_settings?.miniGames ?? []
  const abilities = game?.feature_settings?.abilities ?? []

  if (isLoading) return <div className="mx-auto max-w-5xl px-4 py-16 text-sm text-muted-foreground">Loading game…</div>
  if (error || !game) return <div className="mx-auto max-w-3xl px-4 py-16"><div className="rounded-2xl border border-border p-6"><h2 className="text-xl font-semibold">Game not found</h2><p className="mt-2 text-sm text-muted-foreground">Check the six-character code or make sure you have joined this game.</p><Button className="mt-4" render={<Link href="/play" />}>Find a game</Button></div></div>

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
            <div className="grid gap-2">{members.map(member => <div key={member.user_id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/50 px-3 py-2">
              <div className="min-w-0"><span className="block truncate text-sm font-medium">{member.profile?.username ?? 'Player'}{member.user_id === game.host_id ? ' · Host' : ''}</span><span className="text-xs text-muted-foreground">{member.status === 'caught' ? 'Caught' : member.status === 'left' ? 'Left' : roleLabel(member)} · {member.is_ready ? 'Ready' : 'Not ready'}</span></div>
              {isHost && game.status === 'lobby' && game.hunter_selection === 'host_pick' && member.status === 'active' && <div className="flex gap-1">
                {(['hunter', 'hider', 'unassigned'] as MemberRole[]).map(role => <Button key={role} size="sm" variant={member.role === role ? 'default' : 'outline'} disabled={busy} onClick={() => void runAction(() => gameApi.assignRole(game.id, member.user_id, role), `${member.profile?.username ?? 'Player'} set to ${role}`)}>{role === 'unassigned' ? 'Clear' : role}</Button>)}
              </div>}
              {isHost && game.status === 'lobby' && member.user_id !== userId && <Button size="sm" variant="ghost" disabled={busy} onClick={() => { if (window.confirm(`Remove ${member.profile?.username ?? 'this player'} from the lobby?`)) void runAction(() => gameApi.kick(game.id, member.user_id), 'Player removed.') }}>Remove</Button>}
            </div>)}</div>
            <Button variant="outline" className="mt-3 w-full" onClick={() => { mutate(); refreshMembers() }}><RefreshCw className="size-4" /> Refresh players</Button>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <h2 className="mb-3 flex items-center gap-2 font-semibold"><Clock3 className="size-4" /> Game details</h2>
            <dl className="grid grid-cols-2 gap-3 text-sm"><div><dt className="text-xs text-muted-foreground">Duration</dt><dd className="mt-1 font-medium">{game.duration_minutes} minutes</dd></div><div><dt className="text-xs text-muted-foreground">Players</dt><dd className="mt-1 font-medium">{active.length}/{game.max_players}</dd></div><div><dt className="text-xs text-muted-foreground">Minimum</dt><dd className="mt-1 font-medium">{game.min_players}</dd></div><div><dt className="text-xs text-muted-foreground">Hunters</dt><dd className="mt-1 font-medium">{game.hunter_count}</dd></div>{timeLabel && <div className="col-span-2"><dt className="text-xs text-muted-foreground">Time remaining</dt><dd className="mt-1 font-mono text-2xl font-bold tabular-nums">{timeLabel}</dd></div>}</dl>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="font-semibold">Enabled for this game</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Mini-games</p>
            <p className="mt-1 text-sm">{miniGames.length ? miniGames.map((id) => featureLabel(MINI_GAME_LABELS, id)).join(', ') : 'None selected'}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Virtual abilities</p>
            <p className="mt-1 text-sm">{abilities.length ? abilities.map((id) => featureLabel(ABILITY_LABELS, id)).join(', ') : 'None selected'}</p>
          </div>
        </div>
      </section>

      {me && (game.status === 'lobby' || game.status === 'active') && (
        <ChallengePanel gameId={game.id} isHost={isHost} miniGames={miniGames} abilities={abilities} />
      )}

      <section className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:grid-cols-2">
        <div>
          <h2 className="font-semibold">Mini-games selected</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {(game.feature_settings?.miniGames ?? []).map(id => (
              <Badge key={id} variant="secondary">{MINI_GAME_NAMES[id] ?? id.replaceAll('_', ' ')}</Badge>
            ))}
            {(game.feature_settings?.miniGames ?? []).length === 0 && <p className="text-sm text-muted-foreground">No mini-games selected for this game.</p>}
          </div>
        </div>
        <div>
          <h2 className="font-semibold">Abilities enabled</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {(game.feature_settings?.abilities ?? []).map(id => (
              <Badge key={id} variant="outline">{ABILITY_NAMES[id] ?? id.replaceAll('_', ' ')}</Badge>
            ))}
            {(game.feature_settings?.abilities ?? []).length === 0 && <p className="text-sm text-muted-foreground">No abilities enabled for this game.</p>}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Notifications {game.feature_settings?.notifications === false ? 'are off' : 'are on'} for this game.
          </p>
        </div>
        <p className="text-xs text-muted-foreground sm:col-span-2">
          These are the options chosen by the host. The mini-games arcade is currently practice-only; shared multiplayer scores and challenge progress are still to be implemented.
        </p>
      </section>

      {me && game.status === 'lobby' && <section className="grid gap-3 rounded-2xl border border-border bg-card p-5 sm:grid-cols-[1fr_auto] sm:items-center">
        <div><h2 className="font-semibold">Ready check</h2><p className="mt-1 text-sm text-muted-foreground">{allReady ? 'Everyone is ready.' : `${active.filter(member => member.is_ready).length} of ${active.length} players ready.`} {isHost ? 'Start when the lobby meets the player and role requirements.' : 'Mark yourself ready when you are set.'}</p></div>
        <div className="flex flex-wrap gap-2">
          <Button variant={me.is_ready ? 'secondary' : 'default'} disabled={busy} onClick={() => void runAction(() => gameApi.setReady(game.id, !me.is_ready), me.is_ready ? 'You are not ready.' : 'You are ready.')}>{me.is_ready ? 'Not ready' : 'I’m ready'}</Button>
          {isHost && <Button disabled={!canStart || busy} onClick={() => void runAction(() => gameApi.start(game.id), 'Game started!')}>Start game</Button>}
        </div>
      </section>}

      {me && game.status === 'active' && <section className="rounded-2xl border border-border bg-card p-5"><h2 className="mb-4 text-lg font-semibold">Catch confirmation</h2><CatchVerificationPanel code={game.code} /></section>}
      {!me && <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm"><AlertTriangle className="mt-0.5 size-5 text-amber-600" /><p>You're viewing the shared game details. Join the game from the Join Game page to access player controls.</p><Button size="sm" variant="outline" render={<Link href="/play" />}>Join game</Button></div>}

      {me && game.status === 'active' && <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
        <div><h2 className="font-semibold">Game controls</h2><p className="text-xs text-muted-foreground">Your role: {roleLabel(me)}. Use Emergency Stop if anyone feels unsafe.</p></div>
        <div className="flex flex-wrap gap-2">
          {isHost && <><Button size="sm" variant="outline" disabled={busy} onClick={() => { const winner = window.prompt('Enter the winning team: hunters or hiders'); if (winner === 'hunters' || winner === 'hiders') void runAction(() => gameApi.end(game.id, winner), `${winner} win. Game ended.`) }}>End game</Button></>}
          <Button size="sm" variant="destructive" disabled={busy} onClick={() => { const reason = window.prompt('Why is the game being stopped?'); if (reason !== null) void runAction(() => gameApi.emergencyStop(game.id, reason), 'Emergency stop activated.') }}><ShieldAlert className="size-4" /> Emergency stop</Button>
          {!isHost && <Button size="sm" variant="outline" disabled={busy} onClick={() => void runAction(() => gameApi.leave(game.id), 'You left the game.', () => router.push('/play'))}><LogOut className="size-4" /> Leave game</Button>}
        </div>
      </section>}

      {me && game.status === 'lobby' && <div className="flex justify-end"><Button variant="outline" disabled={busy} onClick={() => void runAction(() => gameApi.leave(game.id), isHost ? 'Lobby closed.' : 'You left the lobby.', () => router.push('/play'))}><LogOut className="size-4" /> {isHost ? 'Close lobby' : 'Leave lobby'}</Button></div>}
      {game.status === 'ended' || game.status === 'cancelled' ? <section className="rounded-2xl border border-border bg-card p-5"><h2 className="font-semibold">Game finished</h2><p className="mt-1 text-sm text-muted-foreground">{game.end_reason ?? 'This game has ended.'}</p><Button className="mt-3" render={<Link href="/play" />}>Find another game</Button></section> : null}
      {game.rules && <section className="rounded-2xl border border-border bg-card p-5"><h2 className="mb-2 font-semibold">Game rules</h2><p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{game.rules}</p></section>}
    </div>
  )
}
