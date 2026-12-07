import type { Metadata } from 'next'
import { Trophy } from 'lucide-react'
import { PageHeader } from '@/components/shared/section-heading'
import { PlayerAvatar } from '@/components/player/player-avatar'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Leaderboards' }

export default async function LeaderboardsPage() {
  const supabase = await createClient()
  const { data } = await supabase.from('profiles').select('id, username, avatar_url, games_played, wins, catches').order('wins', { ascending: false }).order('games_played', { ascending: false }).limit(50)
  const players = data ?? []
  return <><PageHeader eyebrow="Hall of fame" title="Leaderboards" description="See the players making their mark in MANHUNT." /><div className="mx-auto max-w-4xl px-4 py-10 md:px-6"><section className="overflow-hidden rounded-2xl border border-border bg-card"><div className="flex items-center gap-3 border-b border-border p-5"><Trophy className="size-5 text-primary" /><div><h2 className="font-semibold">Top players</h2><p className="text-xs text-muted-foreground">Ranked by wins, then games played.</p></div></div>{players.length ? <div className="divide-y divide-border">{players.map((player,index) => <div key={player.id} className="flex items-center gap-3 px-4 py-3"><span className="w-7 text-center font-mono text-sm text-muted-foreground">{index+1}</span><PlayerAvatar username={player.username} avatarUrl={player.avatar_url} className="size-9" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{player.username}</p><p className="text-xs text-muted-foreground">{player.games_played} games · {player.catches} catches</p></div><div className="text-right"><p className="font-bold tabular-nums">{player.wins}</p><p className="text-[11px] text-muted-foreground">wins</p></div></div>)}</div> : <p className="p-8 text-center text-sm text-muted-foreground">No leaderboard results yet. Play a game to get started.</p>}</section></div></>
}
