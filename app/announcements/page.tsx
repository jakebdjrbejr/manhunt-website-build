import type { Metadata } from 'next'
import { Megaphone } from 'lucide-react'
import { PageHeader } from '@/components/shared/section-heading'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Announcements' }

export default async function AnnouncementsPage() {
  const supabase = await createClient()
  const { data } = await supabase.from('announcements').select('id, title, body, category, is_pinned, created_at').eq('is_published', true).order('is_pinned', { ascending: false }).order('created_at', { ascending: false }).limit(30)
  const announcements = data ?? []
  return <><PageHeader eyebrow="What's happening" title="Announcements" description="Updates and notices from the MANHUNT team." /><div className="mx-auto max-w-4xl px-4 py-10 md:px-6"><div className="grid gap-3">{announcements.map(item => <article key={item.id} className="rounded-2xl border border-border bg-card p-5"><div className="flex items-center gap-2 text-xs text-muted-foreground"><Megaphone className="size-4 text-primary" /><span className="uppercase tracking-wider">{item.category}</span>{item.is_pinned && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-primary">Pinned</span>}<span className="ml-auto">{new Date(item.created_at).toLocaleDateString('en-GB')}</span></div><h2 className="mt-3 text-lg font-semibold">{item.title}</h2><p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{item.body}</p></article>)}{!announcements.length && <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No announcements yet.</p>}</div></div></>
}
