import 'react-native-url-polyfill/auto'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient } from '@supabase/supabase-js'

// These are public client credentials (never place a service-role key in a mobile app).
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://ukpmwvophozzcmkerchm.supabase.co'
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? 'sb_publishable_1l5O00A-iWVhw3ymFQykJQ_Z6nfypD5'

export const supabase = createClient(url, publishableKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
})
