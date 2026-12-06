import Link from 'next/link'
import { Logo } from '@/components/brand/logo'

const COLUMNS = [
  {
    title: 'Play',
    links: [
      { href: '/play', label: 'Play hub' },
      { href: '/create', label: 'Create game' },
      { href: '/join', label: 'Join game' },
    ],
  },
  {
    title: 'Community',
    links: [
      { href: '/leaderboards', label: 'Leaderboards' },
      { href: '/announcements', label: 'Announcements' },
      { href: '/profile', label: 'Your profile' },
    ],
  },
  {
    title: 'Guide',
    links: [
      { href: '/how-to-play', label: 'How to play' },
      { href: '/how-to-play#safety', label: 'Safety rules' },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-card/40">
      <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-12 md:flex-row md:justify-between md:px-6">
        <div className="flex max-w-sm flex-col gap-3">
          <Logo />
          <p className="text-sm leading-relaxed text-muted-foreground">
            The real-world hunt, organised online. Draw a play area, gather your crew and play safely. MANHUNT never
            shares live player locations.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {COLUMNS.map((col) => (
            <div key={col.title} className="flex flex-col gap-3">
              <h3 className="text-xs font-semibold tracking-widest text-foreground uppercase">{col.title}</h3>
              <ul className="flex flex-col gap-2">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-sm text-muted-foreground transition-colors hover:text-primary">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-border">
        <p className="mx-auto max-w-7xl px-4 py-5 text-xs text-muted-foreground md:px-6">
          {'© 2026 MANHUNT. Play in public spaces, respect others and never use physical contact.'}
        </p>
      </div>
    </footer>
  )
}
