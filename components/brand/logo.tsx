import { cn } from '@/lib/utils'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={cn('size-7', className)}>
      <path d="M16 3 28 10v12L16 29 4 22V10L16 3Z" className="stroke-primary" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="16" cy="16" r="5" className="stroke-primary" strokeWidth="2" />
      <path d="M16 8v4M16 20v4M8 16h4M20 16h4" className="stroke-foreground" strokeWidth="2" strokeLinecap="round" />
      <circle cx="16" cy="16" r="1.5" className="fill-hunter" />
    </svg>
  )
}

export function Logo({ className, size = 'md' }: { className?: string; size?: 'md' | 'lg' }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark className={size === 'lg' ? 'size-10' : 'size-7'} />
      <span
        className={cn(
          'font-display font-bold tracking-[0.18em] text-foreground',
          size === 'lg' ? 'text-3xl' : 'text-lg',
        )}
      >
        MAN<span className="text-primary">HUNT</span>
      </span>
    </span>
  )
}
