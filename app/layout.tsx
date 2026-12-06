import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Chakra_Petch, Inter } from 'next/font/google'
import { SiteHeader } from '@/components/layout/site-header'
import { SiteFooter } from '@/components/layout/site-footer'
import { Toaster } from '@/components/ui/sonner'
import { getSession } from '@/lib/session'
import { getAdminEmail } from '@/lib/supabase/admin'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const chakra = Chakra_Petch({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-chakra' })

export const metadata: Metadata = {
  title: {
    default: 'MANHUNT — Team clue challenges',
    template: '%s · MANHUNT',
  },
  description:
    'Create private, stationary team clue challenges with a simple lobby code, clear rules, privacy-first design and an easy stop option.',
  generator: 'v0.app',
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#0b0d0b',
  width: 'device-width',
  initialScale: 1,
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await getSession()
  const isAdmin = session ? await getAdminEmail().catch(() => null) : null
  const headerUser = session?.profile
    ? { username: session.profile.username, avatarUrl: session.profile.avatar_url, isAdmin: Boolean(isAdmin) }
    : null

  return (
    <html lang="en" className={`dark bg-background ${inter.variable} ${chakra.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <SiteHeader user={headerUser} />
        <main className="flex-1">{children}</main>
        <SiteFooter />
        <Toaster position="top-center" richColors />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
