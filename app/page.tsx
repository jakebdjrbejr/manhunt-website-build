import { Hero } from '@/components/home/hero'
import { Features, HowItWorks, LatestAnnouncements, SafetyBlock } from '@/components/home/sections'
import { createClient } from '@/lib/supabase/server'
import { supabaseConfigured } from '@/lib/session'
import type { Announcement } from '@/lib/types'

async function getLatestAnnouncements(): Promise<Announcement[]> {
  if (!supabaseConfigured) return []
  const supabase = await createClient()
  const { data } = await supabase
    .from('announcements')
    .select('id, title, body, category, is_pinned, is_published, created_at, updated_at')
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(3)
  return (data ?? []) as Announcement[]
}

export default async function HomePage() {
  const announcements = await getLatestAnnouncements()
  return (
    <>
      <Hero />
      <HowItWorks />
      <Features />
      <LatestAnnouncements items={announcements} />
      <SafetyBlock />
    </>
  )
}
