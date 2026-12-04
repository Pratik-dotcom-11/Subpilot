import type { SubscriptionCategory } from '@/types'
import { cn } from '@/lib/utils'

interface ServiceAvatarProps {
  name: string
  category?: SubscriptionCategory
  size?: 'sm' | 'md'
  className?: string
}

const CATEGORY_TONES: Record<SubscriptionCategory, string> = {
  productivity: 'bg-[#FF641C]/12 text-[#D9480F] border-[#FF641C]/20',
  entertainment: 'bg-[#DC2626]/10 text-[#DC2626] border-[#DC2626]/20',
  cloud_infrastructure: 'bg-[#2563EB]/10 text-[#2563EB] border-[#2563EB]/20',
  developer_tools: 'bg-[#191919]/8 text-[#191919] border-[#191919]/15 dark:bg-white/10 dark:text-white dark:border-white/15',
  ai_services: 'bg-[#16A34A]/12 text-[#15803D] border-[#16A34A]/20 dark:text-[#22C55E]',
  finance: 'bg-[#16A34A]/12 text-[#15803D] border-[#16A34A]/20 dark:text-[#22C55E]',
  health_fitness: 'bg-[#D97706]/12 text-[#B45309] border-[#D97706]/20 dark:text-[#F59E0B]',
  news_media: 'bg-[#777777]/12 text-[#52525B] border-[#777777]/20 dark:text-zinc-300',
  utilities: 'bg-[#2563EB]/10 text-[#2563EB] border-[#2563EB]/20',
  other: 'bg-secondary text-foreground border-border',
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return 'SP'
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase()
  return `${words[0]![0] ?? ''}${words[1]![0] ?? ''}`.toUpperCase()
}

export function ServiceAvatar({
  name,
  category = 'other',
  size = 'md',
  className,
}: ServiceAvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'font-heading inline-flex shrink-0 items-center justify-center rounded-xl border font-bold tracking-tight select-none',
        size === 'sm' ? 'h-7 w-7 text-[11px]' : 'h-9 w-9 text-xs',
        CATEGORY_TONES[category],
        className,
      )}
    >
      {getInitials(name)}
    </span>
  )
}
