import logoUrl from '@/assets/subpilot-logo.svg'
import { PRODUCT_IDENTITY } from '@/lib/constants'
import { cn } from '@/lib/utils'

interface BrandLogoProps {
  collapsed?: boolean
  showTagline?: boolean
  className?: string
}

export function BrandLogo({
  collapsed = false,
  showTagline = false,
  className,
}: BrandLogoProps) {
  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      <img
        src={logoUrl}
        alt={`${PRODUCT_IDENTITY.name} logo`}
        className="h-8 w-8 shrink-0 rounded-lg"
      />
      {!collapsed && (
        <div className="flex flex-col">
          <span className="font-heading text-sm font-bold tracking-tight text-foreground">
            {PRODUCT_IDENTITY.name}
          </span>
          {showTagline && (
            <span className="text-[11px] leading-tight text-muted-foreground">
              {PRODUCT_IDENTITY.tagline}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
