import { BarChart3 } from 'lucide-react'
import type { ReactNode } from 'react'
import { MotionReveal } from '@/animations'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

interface ChartCardProps {
  title: string
  description?: string
  actions?: ReactNode
  isLoading?: boolean
  isEmpty?: boolean
  emptyTitle?: string
  emptyDescription?: string
  errorMessage?: string | null
  onRetry?: () => void
  heightClassName?: string
  className?: string
  children: ReactNode
}

export function ChartCard({
  title,
  description,
  actions,
  isLoading = false,
  isEmpty = false,
  emptyTitle = 'No telemetry available yet',
  emptyDescription = 'Add subscriptions or connect data to populate this chart.',
  errorMessage,
  onRetry,
  heightClassName = 'h-64',
  className,
  children,
}: ChartCardProps) {
  return (
    <MotionReveal variant="fadeScale">
      <Card className={cn('flex flex-col', className)}>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="space-y-1">
            <CardTitle>{title}</CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </CardHeader>
        <CardContent className="flex-1">
          {isLoading ? (
            <div className={cn('flex flex-col justify-end gap-2', heightClassName)}>
              <Skeleton className="h-full w-full rounded-lg" />
            </div>
          ) : errorMessage ? (
            <ErrorState message={errorMessage} onRetry={onRetry} className="min-h-56" />
          ) : isEmpty ? (
            <EmptyState
              icon={BarChart3}
              title={emptyTitle}
              description={emptyDescription}
              className="min-h-56 border-border/70 py-8"
            />
          ) : (
            <div className={cn('w-full', heightClassName)}>{children}</div>
          )}
        </CardContent>
      </Card>
    </MotionReveal>
  )
}
