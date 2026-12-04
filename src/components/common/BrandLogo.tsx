import { motion, useReducedMotion } from 'framer-motion'
import { startupLogo } from '@/animations'
import logoUrl from '@/assets/subpilot-logo.svg'
import { PRODUCT_IDENTITY } from '@/lib/constants'
import { cn } from '@/lib/utils'

interface BrandLogoProps {
  collapsed?: boolean
  showTagline?: boolean
  animateOnMount?: boolean
  className?: string
}

export function BrandLogo({
  collapsed = false,
  showTagline = false,
  animateOnMount = false,
  className,
}: BrandLogoProps) {
  const prefersReduced = useReducedMotion()

  return (
    <motion.div
      initial={animateOnMount && !prefersReduced ? 'hidden' : false}
      animate={animateOnMount ? 'visible' : undefined}
      variants={startupLogo}
      className={cn('flex items-center gap-2.5 select-none', className)}
    >
      <img
        src={logoUrl}
        alt={`${PRODUCT_IDENTITY.name} logo`}
        className="h-8 w-8 shrink-0 rounded-lg transition-transform duration-200 hover:scale-105"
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
    </motion.div>
  )
}
