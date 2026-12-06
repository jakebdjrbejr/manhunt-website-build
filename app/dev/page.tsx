import type { Metadata } from 'next'
import { PageHeader } from '@/components/shared/section-heading'
import { DevFeatureConsole } from '@/components/dev/dev-feature-console'
import { getAdminEmail } from '@/lib/supabase/admin'

export const metadata: Metadata = { title: 'DEV Feature Controls' }

export default async function DevPage() {
  const admin = await getAdminEmail().catch(() => null)
  if (!admin) {
    return <><PageHeader eyebrow="Restricted area" title="DEV controls" description="This area is only available to authorised project administrators." /><div className="mx-auto max-w-3xl px-4 py-12 text-sm text-muted-foreground">You do not have permission to access DEV controls.</div></>
  }
  return <><PageHeader eyebrow="Developer tools" title="DEV feature controls" description="Manage mini-games, virtual abilities and token rewards for MANHUNT." /><DevFeatureConsole /></>
}
