'use client'

import useSWR from 'swr'
import { useState } from 'react'
import { Coins, EyeOff, Copy, Search, Shield, ShoppingBag, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'
import { gameApi } from '@/lib/game-api'

const ICONS = { blackout: EyeOff, clone: Copy, scanner: Search, shield: Shield } as const

async function loadStore() {
  const supabase = createClient()
  const [{ data: profile, error: profileError }, config, { data: inventory, error: inventoryError }] = await Promise.all([
    supabase.from('profiles').select('tokens').single(),
    gameApi.getPlayerConfig(),
    supabase.from('player_abilities').select('ability_id, quantity'),
  ])
  if (profileError) throw profileError
  if (inventoryError) throw inventoryError
  return { tokens: profile?.tokens ?? 0, abilities: config.abilities, inventory: inventory ?? [] }
}

export function AbilityStore() {
  const { data, error, isLoading, mutate } = useSWR('player-ability-store', loadStore)
  const [buying, setBuying] = useState<string | null>(null)

  async function buy(id: string) {
    setBuying(id)
    try {
      await gameApi.purchaseAbility(id)
      await mutate()
      toast.success('Ability added to your inventory.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not purchase this ability.')
    } finally {
      setBuying(null)
    }
  }

  if (isLoading) return <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">Loading ability store…</div>
  if (error || !data) return <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">The ability store is unavailable. Make sure the latest Supabase migrations have been applied.</div>

  return <section className="grid gap-4">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-5">
      <div><h2 className="font-semibold">Ability store</h2><p className="mt-1 text-sm text-muted-foreground">Spend tokens to add virtual abilities to your account.</p></div>
      <div className="flex items-center gap-2 rounded-xl bg-primary/10 px-4 py-2 text-primary"><Coins className="size-5" /><span className="font-bold tabular-nums">{data.tokens.toLocaleString()}</span><span className="text-xs">tokens</span></div>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {data.abilities.map(ability => {
        const Icon = ICONS[ability.id as keyof typeof ICONS] ?? ShoppingBag
        const owned = data.inventory.find(item => item.ability_id === ability.id)?.quantity ?? 0
        return <article key={ability.id} className="flex flex-col rounded-2xl border border-border bg-card p-4">
          <span className="mb-3 flex size-10 items-center justify-center rounded-xl bg-accent text-primary"><Icon className="size-5" /></span>
          <h3 className="font-semibold">{ability.name}</h3>
          <p className="mt-1 min-h-10 text-xs leading-relaxed text-muted-foreground">{ability.description}</p>
          <p className="mt-3 text-xs text-muted-foreground">Owned: <strong className="text-foreground">{owned}</strong> · Cooldown: {ability.cooldownSeconds}s</p>
          <div className="mt-auto flex items-center justify-between gap-2 pt-4">
            <span className="text-sm font-bold">{ability.cost} tokens</span>
            <Button size="sm" disabled={!ability.enabled || data.tokens < ability.cost || buying !== null} onClick={() => void buy(ability.id)}>
              {buying === ability.id ? <Loader2 className="size-4 animate-spin" /> : null} Buy
            </Button>
          </div>
          {!ability.enabled && <p className="mt-2 text-xs text-muted-foreground">Currently disabled</p>}
        </article>
      })}
    </div>
    <p className="text-xs text-muted-foreground">Abilities are virtual-only. Your purchases are saved to your account; connecting their effects to synced multiplayer mini-games is the next gameplay step. They do not reveal or track real-world player locations.</p>
  </section>
}
