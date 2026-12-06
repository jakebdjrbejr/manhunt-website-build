'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import useSWR from 'swr'
import { useState } from 'react'
import { ArrowRight, Gamepad2, Loader2, RefreshCw, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { fetchPublicLobbies, gameApi } from '@/lib/game-api'
import type { Game } from '@/lib/types'

export function JoinGameBrowser() {
  const router = useRouter()
  const [code, setCode] = useState('')
  const [joining, setJoining] = useState(false)
  const { data: games = [], isLoading, mutate } = useSWR<Game[]>('public-game-lobbies', fetchPublicLobbies, { refreshInterval: 10000 })

  async function join(value: string) {
    const clean = value.trim().toUpperCase()
    if (!/^[A-Z0-9]{6}$/.test(clean)) {
      toast.error('Enter a valid six-character game code.')
      return
    }
    setJoining(true)
    try {
      const game = await gameApi.join(clean)
      toast.success('You joined the game lobby.')
      router.push(`/game/${game.code}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not join this game.')
    } finally {
      setJoining(false)
    }
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:px-6">
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-7">
        <div className="mb-4 flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Gamepad2 className="size-6" /></span><div><h2 className="text-lg font-semibold">Join with a game code</h2><p className="text-sm text-muted-foreground">Enter the six-character code shared by the host.</p></div></div>
        <form onSubmit={e => { e.preventDefault(); void join(code) }} className="flex flex-col gap-2 sm:flex-row">
          <Input value={code} onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0,6))} placeholder="ABC123" maxLength={6} className="h-12 font-mono text-lg tracking-[0.25em]" aria-label="Game code" />
          <Button type="submit" disabled={joining || code.length !== 6} className="h-12 sm:min-w-36">{joining ? <Loader2 className="size-4 animate-spin" /> : null} Join game <ArrowRight className="size-4" /></Button>
        </form>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">Public games</h2><p className="mt-1 text-sm text-muted-foreground">Open lobbies refresh automatically.</p></div><Button size="icon" variant="outline" onClick={() => mutate()} aria-label="Refresh public games"><RefreshCw className="size-4" /></Button></div>
        {isLoading ? <div className="py-10 text-center text-sm text-muted-foreground">Finding public games…</div> : games.length === 0 ? <div className="rounded-2xl border border-dashed border-border p-10 text-center"><Users className="mx-auto size-8 text-muted-foreground" /><h3 className="mt-3 font-semibold">No public games right now</h3><p className="mt-1 text-sm text-muted-foreground">Create a game or join one with an invite code.</p></div> : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{games.map(game => <article key={game.id} className="rounded-2xl border border-border bg-card p-4"><div className="mb-3 flex items-center justify-between gap-2"><Badge variant={game.status === 'active' ? 'default' : 'secondary'}>{game.status}</Badge><span className="text-xs text-muted-foreground">{game.player_count}/{game.max_players} players</span></div><h3 className="font-semibold">{game.name}</h3><p className="mt-1 line-clamp-2 min-h-10 text-xs text-muted-foreground">{game.description || 'No description provided.'}</p><Button className="mt-4 w-full" variant="outline" onClick={() => void join(game.code)} disabled={joining}>Join lobby <ArrowRight className="size-4" /></Button></article>)}</div>}
      </section>
      <p className="text-xs text-muted-foreground">Only join games in places where you have permission to play. Check the host's rules and agreed boundary before starting.</p>
    </div>
  )
}
