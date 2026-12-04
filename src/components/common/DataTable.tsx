import { ArrowDown, ArrowUp, ArrowUpDown, Inbox } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'
import type { SortConfig } from '@/types'
import { EmptyState } from './EmptyState'
import { ErrorState } from './ErrorState'
import { TableSkeleton } from './LoadingState'

export interface DataTableColumn<TItem> {
  id: string
  header: string
  cell: (item: TItem) => ReactNode
  sortAccessor?: (item: TItem) => string | number
  align?: 'left' | 'right'
  className?: string
}

interface DataTableProps<TItem> {
  data: readonly TItem[]
  columns: readonly DataTableColumn<TItem>[]
  getRowKey: (item: TItem) => string
  isLoading?: boolean
  errorMessage?: string | null
  onRetry?: () => void
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: ReactNode
  onRowClick?: (item: TItem) => void
  className?: string
}

export function DataTable<TItem>({
  data,
  columns,
  getRowKey,
  isLoading = false,
  errorMessage,
  onRetry,
  emptyTitle = 'No records yet',
  emptyDescription = 'Items will appear here once added.',
  emptyAction,
  onRowClick,
  className,
}: DataTableProps<TItem>) {
  const [sort, setSort] = useState<SortConfig | null>(null)

  const sortedData = useMemo(() => {
    if (!sort) return data
    const column = columns.find((col) => col.id === sort.key)
    if (!column?.sortAccessor) return data

    const accessor = column.sortAccessor
    return [...data].sort((a, b) => {
      const aVal = accessor(a)
      const bVal = accessor(b)
      if (aVal === bVal) return 0
      const comparison = aVal < bVal ? -1 : 1
      return sort.direction === 'asc' ? comparison : -comparison
    })
  }, [columns, data, sort])

  const handleSort = (columnId: string) => {
    setSort((prev) => {
      if (!prev || prev.key !== columnId) {
        return { key: columnId, direction: 'asc' }
      }
      if (prev.direction === 'asc') {
        return { key: columnId, direction: 'desc' }
      }
      return null
    })
  }

  if (isLoading) {
    return (
      <div className={cn('rounded-xl border border-border bg-card', className)}>
        <TableSkeleton columns={Math.max(columns.length, 3)} />
      </div>
    )
  }

  if (errorMessage) {
    return <ErrorState message={errorMessage} onRetry={onRetry} className={className} />
  }

  if (sortedData.length === 0) {
    return (
      <EmptyState
        icon={Inbox}
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
        className={className}
      />
    )
  }

  return (
    <div className={cn('overflow-hidden rounded-xl border border-border bg-card', className)}>
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((column) => {
              const isSorted = sort?.key === column.id
              return (
                <TableHead
                  key={column.id}
                  className={cn(column.align === 'right' && 'text-right', column.className)}
                >
                  {column.sortAccessor ? (
                    <button
                      type="button"
                      onClick={() => handleSort(column.id)}
                      className={cn(
                        'inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider hover:text-foreground',
                        column.align === 'right' && 'ml-auto flex-row-reverse',
                      )}
                    >
                      <span>{column.header}</span>
                      {!isSorted && <ArrowUpDown className="h-3.5 w-3.5 opacity-60" />}
                      {isSorted && sort.direction === 'asc' && (
                        <ArrowUp className="h-3.5 w-3.5 text-primary" />
                      )}
                      {isSorted && sort.direction === 'desc' && (
                        <ArrowDown className="h-3.5 w-3.5 text-primary" />
                      )}
                    </button>
                  ) : (
                    column.header
                  )}
                </TableHead>
              )
            })}
          </TableRow>
        </TableHeader>
        <TableBody>
          {sortedData.map((item) => (
            <TableRow
              key={getRowKey(item)}
              onClick={onRowClick ? () => onRowClick(item) : undefined}
              className={onRowClick ? 'cursor-pointer' : undefined}
            >
              {columns.map((column) => (
                <TableCell
                  key={column.id}
                  className={cn(column.align === 'right' && 'text-right', column.className)}
                >
                  {column.cell(item)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
