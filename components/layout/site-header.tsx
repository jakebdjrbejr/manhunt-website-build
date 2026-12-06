'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'
import { LogOut, Menu, Shield, User } from 'lucide-react'
import { toast } from 'sonner'
import { Logo } from '@/components/brand/logo'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { PlayerAvatar } from '@/components/player/player-avatar'
import { NotificationsBell } from '@/components/layout/notifications-bell'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'

export const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/play', label: 'Play' },
  { href: '/mini-games', label: 'Mini-games' },
  { href: '/create', label: 'Create Game' },
  { href: '/join', label: 'Join Game' },
  { href: '/leaderboards', label: 'Leaderboards' },
  { href: '/how-to-play', label: 'How to Play' },
  { href: '/announcements', label: 'Announcements' },
  { href: '/profile', label: 'Profile' },
]

interface HeaderUser {
  username: string
  avatarUrl: string | null
  isAdmin: boolean
}

function isActive(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)
}

export function SiteHeader({ user }: { user: HeaderUser | null }) {
  const pathname = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState(false)

  async function signOut() {
    await createClient().auth.signOut()
    toast.success('Signed out')
    router.push('/')
    router.refresh()
  }

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 md:px-6">
        <Link href="/" aria-label="MANHUNT home" className="shrink-0">
          <Logo />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 xl:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(pathname, link.href) ? 'page' : undefined}
              className={cn(
                'rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground',
                isActive(pathname, link.href) && 'text-primary hover:text-primary',
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <NotificationsBell />
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button variant="ghost" className="h-9 gap-2 px-1.5" aria-label="Account menu">
                      <PlayerAvatar username={user.username} avatarUrl={user.avatarUrl} className="size-7" />
                      <span className="hidden max-w-28 truncate text-sm sm:inline">{user.username}</span>
                    </Button>
                  }
                />
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem render={<Link href="/profile" />}>
                    <User /> Profile
                  </DropdownMenuItem>
                  {user.isAdmin && (
                    <DropdownMenuItem render={<Link href="/dev" />}>
                      <Shield /> DEV controls
                    </DropdownMenuItem>
                  )}
                  {user.isAdmin && (
                    <DropdownMenuItem render={<Link href="/admin" />}>
                      <Shield /> Admin dashboard
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={signOut}>
                    <LogOut /> Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Button variant="ghost" size="lg" render={<Link href="/auth/login" />}>
                Login
              </Button>
              <Button size="lg" className="glow-primary font-semibold" render={<Link href="/auth/sign-up" />}>
                Register
              </Button>
            </div>
          )}

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              render={
                <Button variant="ghost" size="icon-lg" className="xl:hidden" aria-label="Open menu">
                  <Menu className="size-5" />
                </Button>
              }
            />
            <SheetContent side="right" className="w-72 border-border bg-background">
              <SheetHeader>
                <SheetTitle>
                  <Logo />
                </SheetTitle>
              </SheetHeader>
              <nav aria-label="Mobile" className="flex flex-col gap-1 px-4">
                {NAV_LINKS.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    aria-current={isActive(pathname, link.href) ? 'page' : undefined}
                    className={cn(
                      'rounded-lg px-3 py-3 text-base text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
                      isActive(pathname, link.href) && 'bg-accent text-primary',
                    )}
                  >
                    {link.label}
                  </Link>
                ))}
                {user?.isAdmin && (
                  <Link href="/dev" onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-base text-primary hover:bg-muted">DEV controls</Link>
                )}
                {user?.isAdmin && (
                  <Link
                    href="/admin"
                    onClick={() => setOpen(false)}
                    className="rounded-lg px-3 py-3 text-base text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    Admin
                  </Link>
                )}
                {!user && (
                  <div className="mt-4 flex flex-col gap-2">
                    <Button variant="outline" size="lg" className="h-11" render={<Link href="/auth/login" onClick={() => setOpen(false)} />}>
                      Login
                    </Button>
                    <Button size="lg" className="h-11 font-semibold" render={<Link href="/auth/sign-up" onClick={() => setOpen(false)} />}>
                      Register
                    </Button>
                  </div>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}
