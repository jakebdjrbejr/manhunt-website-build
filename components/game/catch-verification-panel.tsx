'use client'

import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Copy, Loader2, TicketCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { createClient } from '@/lib/supabase/client'
import { fetchMembers, gameApi } from '@/lib/game-api'
import type { GameMember } from '@/lib/types'

export function CatchVerificationPanel({ code }: { code: string }) {
  const [gameId, setGameId] = useState<string | null>(null)
  const [members, setMembers] = useState<GameMember[]>([])
  const [userId, setUserId] = useState<string | null>(null)
  const [entry, setEntry] = useState('')
  const [issuedCode, setIssuedCode] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(async () => {
    const supabase = createClient()
    const [{ data: auth }, { data: game, error }] = await Promise.all([
      supabase.auth.getUser(),
      supabase.from('games').select('id').eq('code', code.toUpperCase()).maybeSingle(),
    ])
    if (error) throw error
    if (!game) throw new Error('Game not found. Check the game code.')
    setUserId(auth.user?.id ?? null)
    setGameId(game.id)
    setMembers(await fetchMembers(game.id))
  }, [code])

  useEffect(() => {
    let active = true
    refresh().catch((error) => { if (active) toast.error(error instanceof Error ? error.message : 'Could not load catch details.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [refresh])

  const me = members.find((m) => m.user_id === userId)
  const activeHiders = members.filter((m) => m.role === 'hider' && m.status === 'active')

  async function issue(hiderId: string) {
    if (!gameId) return
    setBusy(true)
    try {
      const next = await gameApi.issueCatchCode(gameId, hiderId)
      setIssuedCode(next)
      toast.success('One-time catch code generated. Give it to the hider to enter.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not generate catch code.')
    } finally { setBusy(false) }
  }

  async function confirm() {
    if (!gameId || entry.trim().length !== 8) {
      toast.error('Enter the 8-character code from the hunter.')
      return
    }
    setBusy(true)
    try {
      await gameApi.confirmCatchCode(gameId, entry.trim())
      setEntry('')
      toast.success('Catch confirmed. Everyone in the game has been notified.')
      await refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not confirm this catch.')
    } finally { setBusy(false) }
  }

  if (loading) return <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading game…</div>
  if (!me) return <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">Join this game before using catch verification.</p>

  return (
    <div className="grid gap-5">
      {me.role === 'hunter' && (
        <section className="rounded-xl border border-border p-4">
          <h2 className="font-semibold">Report a catch</h2>
          <p className="mt-1 text-sm text-muted-foreground">Select the hider who has agreed they were caught. Give them the one-time code to enter on their own device.</p>
          {activeHiders.length ? <div className="mt-4 grid gap-2 sm:grid-cols-2">{activeHiders.map((hider) => <Button key={hider.user_id} variant="outline" className="justify-start" disabled={busy} onClick={() => issue(hider.user_id)}>{hider.profile?.username ?? 'Hider'} · Generate code</Button>)}</div> : <p className="mt-3 text-sm text-muted-foreground">No active hiders remain.</p>}
          {issuedCode && <div className="mt-4 rounded-xl border border-primary/30 bg-primary/5 p-4"><p className="text-xs font-semibold uppercase tracking-wider text-primary">One-time code · share privately</p><div className="mt-2 flex items-center justify-between gap-3"><span className="font-mono text-2xl font-bold tracking-[0.2em]">{issuedCode}</span><Button size="icon" variant="outline" aria-label="Copy catch code" onClick={() => { navigator.clipboard.writeText(issuedCode); toast.success('Code copied.') }}><Copy className="size-4" /></Button></div><p className="mt-2 text-xs text-muted-foreground">Expires after 10 minutes and can only be used once.</p></div>}
        </section>
      )}
      {me.role === 'hider' && me.status === 'active' && (
        <section className="rounded-xl border border-border p-4">
          <h2 className="font-semibold">Confirm a catch</h2>
          <p className="mt-1 text-sm text-muted-foreground">If a hunter has reported that you were caught, enter the one-time code they gave you. A successful confirmation notifies everyone.</p>
          <div className="mt-4 flex gap-2"><Input value={entry} onChange={(e) => setEntry(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))} placeholder="8-character code" maxLength={8} className="font-mono tracking-widest" /><Button onClick={confirm} disabled={busy || entry.length !== 8}>{busy ? <Loader2 className="size-4 animate-spin" /> : <TicketCheck className="size-4" />} Confirm</Button></div>
        </section>
      )}
      {me.status === 'caught' && <div className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm"><CheckCircle2 className="size-5 text-primary" /> Your catch has been confirmed.</div>}
    </div>
  )
}
