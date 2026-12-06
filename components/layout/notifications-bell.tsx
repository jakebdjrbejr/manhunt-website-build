'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import useSWR from 'swr'
import { Bell } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { createClient } from '@/lib/supabase/client'
import { timeAgo } from '@/lib/format'

interface Notification {
  id: string
  title: string
  body: string
  link: string | null
  is_read: boolean
  created_at: string
}

async function fetchNotifications() {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('notifications')
    .select('id, title, body, link, is_read, created_at')
    .order('created_at', { ascending: false })
    .limit(12)
  if (error) throw error
  return (data ?? []) as Notification[]
}

export function NotificationsBell() {
  const { data, mutate } = useSWR('notifications', fetchNotifications, { refreshInterval: 5000, revalidateOnFocus: true })
  const unread = data?.filter((n) => !n.is_read).length ?? 0

  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel('notifications-feed')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => mutate())
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [mutate])

  async function markAllRead() {
    const ids = data?.filter((n) => !n.is_read).map((n) => n.id) ?? []
    if (ids.length === 0) return
    await createClient().from('notifications').update({ is_read: true }).in('id', ids)
    mutate()
  }

  return (
    <DropdownMenu onOpenChange={(open) => open && markAllRead()}>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size="icon-lg" className="relative" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
            <Bell className="size-5" />
            {unread > 0 && (
              <span className="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-hunter text-[10px] font-bold text-hunter-foreground">
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel>Notifications</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {!data || data.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-muted-foreground">No notifications yet.</p>
        ) : (
          data.map((n) => (
            <DropdownMenuItem key={n.id} render={<Link href={n.link ?? '/play'} />} className="flex-col items-start gap-0.5 py-2">
              <span className="text-sm font-medium">{n.title}</span>
              <span className="line-clamp-2 text-xs text-muted-foreground">{n.body}</span>
              <span className="text-[11px] text-muted-foreground">{timeAgo(n.created_at)}</span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
