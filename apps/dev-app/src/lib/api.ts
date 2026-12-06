import { supabase } from './supabase'

export async function devApi<T = unknown>(action: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke('manhunt_api', { body: { action, args } })
  if (error) throw new Error(error.message || 'MANHUNT DEV request failed.')
  if (data?.error) throw new Error(data.error)
  return data?.data as T
}
