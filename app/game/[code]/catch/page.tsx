import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PageHeader } from '@/components/shared/section-heading'
import { CatchVerificationPanel } from '@/components/game/catch-verification-panel'

export const metadata: Metadata = { title: 'Catch verification' }

export default async function CatchPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  if (!/^[A-Z0-9]{6}$/i.test(code)) notFound()
  return <><PageHeader eyebrow="Game status" title="Catch verification" description="Confirm catches digitally with a one-time code. No physical contact is needed." /><div className="mx-auto max-w-3xl px-4 py-10 md:px-6"><CatchVerificationPanel code={code} /></div></>
}
