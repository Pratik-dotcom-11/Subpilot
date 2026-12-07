import { useState } from 'react'
import type { SubscriptionCategory } from '@/types'
import { cn } from '@/lib/utils'

interface ServiceAvatarProps {
  name: string
  category?: SubscriptionCategory | string
  websiteUrl?: string | null
  logoUrl?: string | null
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const CATEGORY_TONES: Record<string, string> = {
  entertainment: 'bg-[#DC2626]/10 text-[#DC2626] border-[#DC2626]/20',
  video_streaming: 'bg-[#DC2626]/10 text-[#DC2626] border-[#DC2626]/20',
  music: 'bg-[#16A34A]/12 text-[#15803D] border-[#16A34A]/20 dark:text-[#22C55E]',
  productivity: 'bg-[#7C3AED]/12 text-[#7C3AED] border-[#7C3AED]/20 dark:text-[#A78BFA]',
  ai_tools: 'bg-[#7C3AED]/15 text-[#A78BFA] border-[#7C3AED]/25',
  education: 'bg-[#2563EB]/10 text-[#2563EB] border-[#2563EB]/20',
  cloud_storage: 'bg-[#0891B2]/10 text-[#0E7490] border-[#0891B2]/20 dark:text-[#22D3EE]',
  software: 'bg-[#191919]/8 text-[#191919] border-[#191919]/15 dark:bg-white/10 dark:text-white dark:border-white/15',
  gaming: 'bg-[#7C3AED]/10 text-[#6D28D9] border-[#7C3AED]/20 dark:text-[#A78BFA]',
  fitness: 'bg-[#D97706]/12 text-[#B45309] border-[#D97706]/20 dark:text-[#F59E0B]',
  shopping: 'bg-[#EC4899]/10 text-[#DB2777] border-[#EC4899]/20 dark:text-[#F472B6]',
  other_memberships: 'bg-[#EC4899]/10 text-[#DB2777] border-[#EC4899]/20 dark:text-[#F472B6]',
  other: 'bg-secondary text-foreground border-border',
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return 'SP'
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase()
  return `${words[0]![0] ?? ''}${words[1]![0] ?? ''}`.toUpperCase()
}

function extractDomain(websiteUrl?: string | null): string | null {
  if (!websiteUrl?.trim()) return null
  try {
    const withProtocol = /^https?:\/\//i.test(websiteUrl.trim())
      ? websiteUrl.trim()
      : `https://${websiteUrl.trim()}`
    const parsed = new URL(withProtocol)
    return parsed.hostname.includes('.') ? parsed.hostname : null
  } catch {
    return null
  }
}

export function ServiceAvatar({
  name,
  category = 'other',
  websiteUrl,
  logoUrl,
  size = 'md',
  className,
}: ServiceAvatarProps) {
  const domain = extractDomain(websiteUrl)
  const resolvedLogoSrc =
    logoUrl && /^https?:\/\//i.test(logoUrl.trim())
      ? logoUrl.trim()
      : domain
        ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`
        : null
  const [logoFailed, setLogoFailed] = useState(false)

  const sizeClass =
    size === 'sm'
      ? 'h-7 w-7 text-[11px] rounded-lg'
      : size === 'lg'
        ? 'h-11 w-11 text-sm rounded-xl'
        : 'h-9 w-9 text-xs rounded-xl'

  const toneClass = CATEGORY_TONES[category] ?? CATEGORY_TONES.other

  if (resolvedLogoSrc && !logoFailed) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex shrink-0 items-center justify-center overflow-hidden border border-border bg-card p-1 shadow-2xs select-none',
          sizeClass,
          className,
        )}
      >
        <img
          src={resolvedLogoSrc}
          alt=""
          loading="lazy"
          onError={() => setLogoFailed(true)}
          className="h-full w-full rounded-[4px] object-contain"
        />
      </span>
    )
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        'font-heading inline-flex shrink-0 items-center justify-center border font-bold tracking-tight select-none',
        sizeClass,
        toneClass,
        className,
      )}
    >
      {getInitials(name)}
    </span>
  )
}
