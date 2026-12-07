import type { Metadata } from 'next'
import { UserRound, Trophy, Target, Coins, Gamepad2 } from 'lucide-react'
import { PageHeader } from '@/components/shared/section-heading'
import { SignInRequired } from '@/components/auth/sign-in-required'
import { PlayerAvatar } from '@/components/player/player-avatar'
import { getSession } from '@/lib/session'

export const metadata: Metadata = { title: 'My Profile' }

export default async function ProfilePage() {
  const session = await getSession()
  if (!session) return <><PageHeader eyebrow="Player account" title="Your profile" description="Sign in to view your MANHUNT stats and token balance." /><SignInRequired next="/profile" action="view your profile" /></>
  const profile = session.profile
  if (!profile) return <><PageHeader eyebrow="Player account" title="Your profile" description="Your player profile is being prepared." /><div className="mx-auto max-w-3xl px-4 py-10 text-sm text-muted-foreground">We couldn't load your profile yet. Try refreshing in a moment.</div></>
  const stats = [
    { label: 'Games played', value: profile.games_played, icon: Gamepad2 },
    { label: 'Wins', value: profile.wins, icon: Trophy },
    { label: 'Confirmed catches', value: profile.catches, icon: Target },
    { label: 'Tokens', value: profile.tokens ?? 0, icon: Coins },
  ]
  return <><PageHeader eyebrow="Player account" title="Your profile" description="Your MANHUNT progress, results and rewards." /><div className="mx-auto grid max-w-5xl gap-6 px-4 py-10 md:px-6">
    <section className="flex items-center gap-4 rounded-2xl border border-border bg-card p-6"><PlayerAvatar username={profile.username} avatarUrl={profile.avatar_url} className="size-16" /><div><h2 className="text-xl font-bold">{profile.username}</h2><p className="mt-1 text-sm text-muted-foreground">MANHUNT player</p>{profile.bio && <p className="mt-2 text-sm">{profile.bio}</p>}</div></section>
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{stats.map(({label,value,icon:Icon}) => <article key={label} className="rounded-2xl border border-border bg-card p-5"><Icon className="size-5 text-primary" /><p className="mt-3 text-sm text-muted-foreground">{label}</p><p className="mt-1 text-3xl font-bold tabular-nums">{value.toLocaleString()}</p></article>)}</section>
    <section className="rounded-2xl border border-border bg-card p-5"><h2 className="font-semibold">Your record</h2><div className="mt-3 grid grid-cols-2 gap-3 text-sm"><div><p className="text-muted-foreground">Wins</p><p className="mt-1 text-lg font-semibold">{profile.wins}</p></div><div><p className="text-muted-foreground">Losses</p><p className="mt-1 text-lg font-semibold">{profile.losses}</p></div></div><p className="mt-4 text-xs text-muted-foreground">Tokens are earned through completed games, wins and confirmed digital catches. You can buy virtual abilities from the Mini-games page. Their synced multiplayer effects are still being developed.</p></section>
  </div></>
}
