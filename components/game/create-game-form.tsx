'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Copy, Globe, Loader2, Lock, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { AreaPicker } from '@/components/map/area-picker'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { gameApi } from '@/lib/game-api'
import { errorMessage } from '@/lib/format'
import { DEFAULT_AREA, type PlayArea } from '@/lib/types'

const DEFAULT_RULES = `1. Stay inside the play-area boundary at all times.
2. No physical contact — catches are reported digitally.
3. Hiders get a 2-minute head start before Hunters move.
4. Stay off roads, private property and unsafe areas.
5. Anyone can use Emergency Stop if something feels wrong.`

const DURATIONS = [10, 15, 20, 30, 45, 60, 90, 120]

type Errors = Partial<Record<'name' | 'description' | 'minPlayers' | 'maxPlayers' | 'hunterCount' | 'rules', string>>

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  )
}

export function CreateGameForm() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [minPlayers, setMinPlayers] = useState(3)
  const [maxPlayers, setMaxPlayers] = useState(10)
  const [hunterCount, setHunterCount] = useState(1)
  const [duration, setDuration] = useState(30)
  const [selection, setSelection] = useState<'random' | 'host_pick'>('random')
  const [isPublic, setIsPublic] = useState(true)
  const [rules, setRules] = useState(DEFAULT_RULES)
  const [area, setArea] = useState<PlayArea>(DEFAULT_AREA)
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)
  const [created, setCreated] = useState<{ id: string; code: string } | null>(null)
  const [copied, setCopied] = useState(false)

  function validate(): Errors {
    const e: Errors = {}
    const n = name.trim()
    if (n.length < 3 || n.length > 60) e.name = 'Name must be 3–60 characters.'
    if (description.length > 500) e.description = 'Description must be 500 characters or fewer.'
    if (!Number.isInteger(minPlayers) || minPlayers < 2 || minPlayers > 50) e.minPlayers = 'Between 2 and 50.'
    if (!Number.isInteger(maxPlayers) || maxPlayers < 2 || maxPlayers > 50) e.maxPlayers = 'Between 2 and 50.'
    else if (maxPlayers < minPlayers) e.maxPlayers = 'Must be at least the minimum.'
    if (!Number.isInteger(hunterCount) || hunterCount < 1) e.hunterCount = 'At least 1 hunter.'
    else if (hunterCount >= minPlayers) e.hunterCount = 'Must be fewer than the minimum players.'
    if (rules.length > 2000) e.rules = 'Rules must be 2000 characters or fewer.'
    return e
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const v = validate()
    setErrors(v)
    if (Object.keys(v).length) {
      toast.error('Please fix the highlighted fields.')
      return
    }
    setSubmitting(true)
    try {
      const result = await gameApi.create({
        name: name.trim(),
        description: description.trim(),
        minPlayers,
        maxPlayers,
        hunterCount,
        durationMinutes: duration,
        hunterSelection: selection,
        isPublic,
        rules: rules.trim(),
        lat: area.lat,
        lng: area.lng,
        radiusM: area.radiusM,
      })
      setCreated(result)
      toast.success('Game created and saved')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function copyCode() {
    if (!created) return
    await navigator.clipboard.writeText(created.code).catch(() => null)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const num = (setter: (n: number) => void) => (e: React.ChangeEvent<HTMLInputElement>) => setter(Number.parseInt(e.target.value, 10) || 0)

  return (
    <>
      <form onSubmit={onSubmit} noValidate className="mx-auto grid max-w-7xl gap-8 px-4 py-10 md:px-6 lg:grid-cols-[1fr_1.15fr]">
        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 className="text-lg font-semibold">Game details</h2>
            <Field id="name" label="Game name" error={errors.name}>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Friday Night Hunt" maxLength={60} className="h-10" aria-invalid={Boolean(errors.name)} />
            </Field>
            <Field id="description" label="Description" error={errors.description} hint="Optional. Meeting point, vibe, what to bring.">
              <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={500} aria-invalid={Boolean(errors.description)} />
            </Field>
          </section>

          <section className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 className="text-lg font-semibold">Players and teams</h2>
            <div className="grid grid-cols-3 gap-3">
              <Field id="min" label="Min players" error={errors.minPlayers}>
                <Input id="min" type="number" inputMode="numeric" min={2} max={50} value={minPlayers} onChange={num(setMinPlayers)} className="h-10" aria-invalid={Boolean(errors.minPlayers)} />
              </Field>
              <Field id="max" label="Max players" error={errors.maxPlayers}>
                <Input id="max" type="number" inputMode="numeric" min={2} max={50} value={maxPlayers} onChange={num(setMaxPlayers)} className="h-10" aria-invalid={Boolean(errors.maxPlayers)} />
              </Field>
              <Field id="hunters" label="Hunters" error={errors.hunterCount}>
                <Input id="hunters" type="number" inputMode="numeric" min={1} value={hunterCount} onChange={num(setHunterCount)} className="h-10" aria-invalid={Boolean(errors.hunterCount)} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="duration" label="Game duration">
                <Select value={String(duration)} onValueChange={(v) => setDuration(Number(v))}>
                  <SelectTrigger id="duration" className="h-10 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DURATIONS.map((d) => (
                      <SelectItem key={d} value={String(d)}>
                        {d} minutes
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field id="selection" label="Hunter selection">
                <Select value={selection} onValueChange={(v) => setSelection(v as 'random' | 'host_pick')}>
                  <SelectTrigger id="selection" className="h-10 w-full">
                    <SelectValue>{selection === 'random' ? 'Random at start' : 'Host picks'}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="random">Random at start</SelectItem>
                    <SelectItem value="host_pick">Host picks</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-background/50 p-4">
              <div className="flex items-start gap-3">
                {isPublic ? <Globe className="mt-0.5 size-5 text-primary" /> : <Lock className="mt-0.5 size-5 text-muted-foreground" />}
                <div className="flex flex-col gap-0.5">
                  <Label htmlFor="public">{isPublic ? 'Public game' : 'Private game'}</Label>
                  <p className="text-xs text-muted-foreground">
                    {isPublic ? 'Listed in the Join Game browser.' : 'Only players with the code can join.'}
                  </p>
                </div>
              </div>
              <Switch id="public" checked={isPublic} onCheckedChange={setIsPublic} />
            </div>
          </section>

          <section className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 className="text-lg font-semibold">Game rules</h2>
            <Field id="rules" label="Rules shown to every player" error={errors.rules}>
              <Textarea id="rules" value={rules} onChange={(e) => setRules(e.target.value)} rows={7} maxLength={2000} className="font-mono text-xs leading-relaxed" />
            </Field>
          </section>
        </div>

        <div className="flex flex-col gap-6 lg:sticky lg:top-24 lg:self-start">
          <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 className="text-lg font-semibold">Play area</h2>
            <AreaPicker value={area} onChange={setArea} />
          </section>
          <Button type="submit" size="lg" disabled={submitting} className="glow-primary h-14 font-display text-lg font-bold tracking-wider">
            {submitting ? <Loader2 className="size-5 animate-spin" /> : <Plus className="size-5" />}
            CREATE GAME
          </Button>
        </div>
      </form>

      <Dialog open={Boolean(created)} onOpenChange={(o) => !o && created && router.push(`/game/${created.code}`)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Your game is live</DialogTitle>
            <DialogDescription>Share this code with players. They can enter it on the Join Game page.</DialogDescription>
          </DialogHeader>
          <motion.button
            type="button"
            onClick={copyCode}
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="glow-primary flex items-center justify-center gap-3 rounded-xl border border-primary/50 bg-accent py-6 font-mono text-4xl font-bold tracking-[0.3em] text-primary"
            aria-label={`Game code ${created?.code}. Click to copy.`}
          >
            {created?.code}
            {copied ? <Check className="size-5" /> : <Copy className="size-5 opacity-60" />}
          </motion.button>
          <DialogFooter>
            <Button className="h-10 w-full font-semibold" onClick={() => created && router.push(`/game/${created.code}`)}>
              Go to lobby
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
