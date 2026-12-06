import 'server-only'
import { createClient } from '@/lib/supabase/server'
import type { Profile } from '@/lib/types'

export const supabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
)

export async function getSession(): Promise<{ userId: string; email: string | null; profile: Profile | null } | null> {
  if (!supabaseConfigured) return null
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, username, avatar_url, bio, games_played, wins, losses, catches, tokens, is_banned, created_at')
    .eq('id', user.id)
    .maybeSingle()
  return { userId: user.id, email: user.email ?? null, profile: (profile as Profile) ?? null }
}
