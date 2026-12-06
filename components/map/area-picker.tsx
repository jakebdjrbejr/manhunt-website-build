'use client'

import { useState } from 'react'
import { Crosshair, Loader2, LocateFixed, Search } from 'lucide-react'
import { toast } from 'sonner'
import { PlayAreaMap } from '@/components/map/play-area-map'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { formatArea, formatDistance } from '@/lib/format'
import type { PlayArea } from '@/lib/types'

const MIN_RADIUS = 50
const MAX_RADIUS = 5000

export function AreaPicker({ value, onChange }: { value: PlayArea; onChange: (area: PlayArea) => void }) {
  const [focusKey, setFocusKey] = useState(0)
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [locating, setLocating] = useState(false)

  function moveTo(lat: number, lng: number) {
    onChange({ ...value, lat, lng })
    setFocusKey((k) => k + 1)
  }

  async function search(e: React.FormEvent) {
    e.preventDefault()
    const q = query.trim()
    if (q.length < 2) return
    setSearching(true)
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`,
        { headers: { Accept: 'application/json' } },
      )
      const results = (await res.json()) as { lat: string; lon: string; display_name: string }[]
      if (!results.length) {
        toast.error('No place found. Try a different search.')
        return
      }
      moveTo(Number(results[0].lat), Number(results[0].lon))
      toast.success(`Moved to ${results[0].display_name.split(',').slice(0, 2).join(',')}`)
    } catch {
      toast.error('Place search is unavailable right now. Pan the map instead.')
    } finally {
      setSearching(false)
    }
  }

  function useMyLocation() {
    if (!('geolocation' in navigator)) {
      toast.error('Location is not supported on this device.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        moveTo(pos.coords.latitude, pos.coords.longitude)
        toast.success('Map centred near you. Adjust the area before creating the game.')
      },
      () => {
        setLocating(false)
        toast.error('Location permission was not granted. You can still pan the map or search.')
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <form onSubmit={search} className="flex flex-1 gap-2" role="search">
          <Label htmlFor="place-search" className="sr-only">
            Search for a place
          </Label>
          <Input
            id="place-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a park, town or street"
            className="h-10"
          />
          <Button type="submit" variant="secondary" className="h-10 px-3" disabled={searching} aria-label="Search">
            {searching ? <Loader2 className="animate-spin" /> : <Search />}
          </Button>
        </form>
        <Button type="button" variant="outline" className="h-10" onClick={useMyLocation} disabled={locating}>
          {locating ? <Loader2 className="animate-spin" /> : <LocateFixed />}
          Near me
        </Button>
      </div>

      <div className="relative">
        <PlayAreaMap area={value} onChange={onChange} editable focusKey={focusKey} className="h-80 sm:h-[26rem]" />
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="absolute top-3 left-3 z-10 shadow-lg"
          onClick={() => setFocusKey((k) => k + 1)}
        >
          <Crosshair /> Fit area
        </Button>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Click the map or drag the green marker to place the centre of your play area. Only this boundary is shared with
        players — never anyone&apos;s live location.
      </p>

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
        <div className="flex items-center justify-between">
          <Label htmlFor="radius">Boundary radius</Label>
          <span className="font-mono text-sm text-primary">
            {formatDistance(value.radiusM)} · {formatArea(value.radiusM)}
          </span>
        </div>
        <Slider
          id="radius"
          min={MIN_RADIUS}
          max={MAX_RADIUS}
          step={25}
          value={[value.radiusM]}
          onValueChange={(v) => {
            const next = Array.isArray(v) ? v[0] : v
            onChange({ ...value, radiusM: next })
          }}
          aria-label="Boundary radius in metres"
        />
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>{formatDistance(MIN_RADIUS)}</span>
          <span>{formatDistance(MAX_RADIUS)}</span>
        </div>
      </div>
    </div>
  )
}
