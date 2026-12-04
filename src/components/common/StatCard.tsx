import type { LucideIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { CardSkeleton } from './LoadingState'

interface StatCardProps {
  label: string
  value: string
  description?: string
  icon: LucideIcon
  trend?: {
    label: string
    tone: 'positive' | 'negative' | 'neutral'
  }
  isLoading?: boolean
  className?: string
}

const trendVariantMap = {
  positive: 'success',
  negative: 'destructive',
  neutral: 'secondary',
} as const

export function StatCard({
  label,
  value,
  description,
  icon: Icon,
  trend,
  isLoading = false,
  className,
}: StatCardProps) {
  if (isLoading) {
    return <CardSkeleton className={className} />
  }

  return (
    <Card
      className={cn(
        'group hover:border-border-strong',
        className,
      )}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <span className="text-xs font-medium text-muted-foreground">
          {label}
        </span>
        <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface-elevated text-muted-foreground transition-colors group-hover:border-primary/30 group-hover:text-primary">
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-mono text-2xl font-semibold tracking-tight tabular-nums text-foreground">
            {value}
          </span>
          {trend && <Badge variant={trendVariantMap[trend.tone]}>{trend.label}</Badge>}
        </div>
        {description && <p className="mt-1.5 text-xs text-muted-foreground">{description}</p>}
      </CardContent>
    </Card>
  )
}
