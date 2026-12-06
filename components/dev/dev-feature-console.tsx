'use client'

import { useEffect, useState } from 'react'
import { Loader2, Save, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { gameApi } from '@/lib/game-api'

const DEFAULT_CONFIG = {
  miniGames: [
    { id: 'hide_seek', name: 'Hide & Seek', description: 'A short virtual seeker round', enabled: true, durationSeconds: 180 },
    { id: 'quick_quiz', name: 'Quick Quiz', description: 'Answer timed trivia questions', enabled: true, durationSeconds: 90 },
    { id: 'memory_match', name: 'Memory Match', description: 'Remember and match a pattern', enabled: true, durationSeconds: 90 },
    { id: 'code_breaker', name: 'Code Breaker', description: 'Solve a sequence of clues', enabled: true, durationSeconds: 120 },
    { id: 'scavenger_clues', name: 'Scavenger Clues', description: 'Complete safe, in-app clue prompts', enabled: true, durationSeconds: 180 },
  ],
  abilities: [
    { id: 'blackout', name: 'Blackout', description: 'Hide your avatar in a virtual mini-game', enabled: true, cost: 40, cooldownSeconds: 60 },
    { id: 'clone', name: 'Clone', description: 'Create a decoy avatar in a virtual mini-game', enabled: true, cost: 60, cooldownSeconds: 90 },
    { id: 'scanner', name: 'Scanner', description: 'Reveal a virtual hint', enabled: true, cost: 35, cooldownSeconds: 45 },
    { id: 'shield', name: 'Shield', description: 'Block one virtual ability', enabled: true, cost: 50, cooldownSeconds: 90 },
  ],
  rewards: { gameCompleted: 15, gameWon: 50, confirmedCatch: 25 },
}

export function DevFeatureConsole() {
  const [value, setValue] = useState(JSON.stringify(DEFAULT_CONFIG, null, 2))
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    let alive = true
    gameApi.getDevConfig()
      .then((config) => { if (alive) setValue(JSON.stringify(config, null, 2)) })
      .catch((error) => { if (alive) toast.error(error instanceof Error ? error.message : 'Could not load DEV settings.') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  async function save() {
    let parsed: Record<string, unknown>
    try {
      parsed = JSON.parse(value) as Record<string, unknown>
      if (!Array.isArray(parsed.miniGames) || !Array.isArray(parsed.abilities) || !parsed.rewards || typeof parsed.rewards !== 'object') {
        throw new Error('Keep miniGames, abilities and rewards in the configuration.')
      }
      for (const item of [...parsed.miniGames, ...parsed.abilities]) {
        if (!item || typeof item !== 'object' || !('id' in item) || !('enabled' in item)) {
          throw new Error('Every mini-game and ability needs an id and enabled setting.')
        }
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Invalid JSON.')
      return
    }
    setSaving(true)
    try {
      const saved = await gameApi.saveDevConfig(parsed)
      setValue(JSON.stringify(saved, null, 2))
      setDirty(false)
      toast.success('DEV game settings saved.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save settings.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-6 px-4 py-10 md:px-6">
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-lg font-semibold">Game feature configuration</h2><p className="mt-1 text-sm text-muted-foreground">Edit the JSON to enable or disable modes, tune durations, ability prices and reward amounts.</p></div>
          <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">DEV ONLY</span>
        </div>
        {loading ? <div className="flex items-center gap-2 py-12 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading saved settings…</div> : (
          <>
            <Textarea value={value} onChange={(e) => { setValue(e.target.value); setDirty(true) }} spellCheck={false} className="min-h-[32rem] font-mono text-xs leading-relaxed" aria-label="DEV feature configuration JSON" />
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={save} disabled={saving || !dirty}><Save className="size-4" />{saving ? 'Saving…' : 'Save DEV settings'}</Button>
              <Button variant="outline" onClick={() => { setValue(JSON.stringify(DEFAULT_CONFIG, null, 2)); setDirty(true) }}><RotateCcw className="size-4" /> Restore defaults in editor</Button>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Reward defaults: 15 tokens per completed game, 50 for a win and 25 for each confirmed catch. Restoring defaults only changes this editor until you save.</p>
          </>
        )}
      </section>
    </div>
  )
}
