import { cn } from '@/lib/utils'

export function SectionHeading({ eyebrow, title, className }: { eyebrow: string; title: string; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <span className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">{eyebrow}</span>
      <h2 className="text-3xl font-bold sm:text-4xl">{title}</h2>
    </div>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string
  title: string
  description?: string
  children?: React.ReactNode
}) {
  return (
    <div className="border-b border-border bg-card/30">
      <div className="grid-bg">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-10 md:flex-row md:items-end md:justify-between md:px-6 md:py-14">
          <div className="flex max-w-2xl flex-col gap-3">
            <span className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">{eyebrow}</span>
            <h1 className="text-4xl font-bold sm:text-5xl">{title}</h1>
            {description && <p className="leading-relaxed text-pretty text-muted-foreground">{description}</p>}
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  body: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border px-6 py-14 text-center">
      <span className="flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
        <Icon className="size-6" />
      </span>
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{body}</p>
      {action}
    </div>
  )
}

export function DemoBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-hunter/40 bg-hunter/10 px-2.5 py-0.5 text-xs font-semibold tracking-wide text-hunter uppercase',
        className,
      )}
    >
      Demo data
    </span>
  )
}
