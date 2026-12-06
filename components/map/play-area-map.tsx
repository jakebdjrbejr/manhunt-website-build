'use client'

import dynamic from 'next/dynamic'
import { cn } from '@/lib/utils'
import type { PlayAreaMapProps } from '@/components/map/play-area-map-inner'

const Inner = dynamic(() => import('@/components/map/play-area-map-inner'), {
  ssr: false,
  loading: () => (
    <div className="flex size-full items-center justify-center bg-card">
      <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
        <span className="relative flex size-10 items-center justify-center">
          <span className="absolute inset-0 animate-pulse-ring rounded-full border-2 border-primary" />
          <span className="size-2.5 rounded-full bg-primary" />
        </span>
        Loading map
      </div>
    </div>
  ),
})

export function PlayAreaMap({ className, ...props }: PlayAreaMapProps) {
  return (
    <div className={cn('relative overflow-hidden rounded-xl border border-border bg-card', className)}>
      <Inner {...props} className="absolute inset-0" />
    </div>
  )
}
