import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { cn } from '@/lib/utils'

export function PlayerAvatar({
  username,
  avatarUrl,
  className,
}: {
  username: string
  avatarUrl?: string | null
  className?: string
}) {
  return (
    <Avatar className={cn('size-9 border border-border', className)}>
      {avatarUrl ? <AvatarImage src={avatarUrl} alt="" /> : null}
      <AvatarFallback className="bg-accent font-display text-xs font-semibold text-primary">
        {username.slice(0, 2).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  )
}
