import 'server-only'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient as createServerClient } from '@/lib/supabase/server'

export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !key) {
    throw new Error('Supabase service credentials are not configured.')
  }
  return createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

/**
 * Verifies the current session belongs to an allowlisted administrator.
 * Returns the admin email, or null when the caller is not authorised.
 */
export async function getAdminEmail(): Promise<string | null> {
  const supabase = await createServerClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const email = user?.email?.toLowerCase()
  if (!user || !email || !user.email_confirmed_at) return null

  const admin = createAdminClient()
  const { data } = await admin
    .from('administrator_allowlist')
    .select('email')
    .eq('email', email)
    .maybeSingle()
  return data ? email : null
}

export async function requireAdmin(): Promise<string> {
  const email = await getAdminEmail()
  if (!email) throw new Error('Not authorised.')
  return email
}
