import {
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { DataTable, type DataTableColumn, DropdownSelect, FormField } from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { SubscriptionFormModal, useSubscriptions } from '@/features/subscriptions'
import { useDebounce } from '@/hooks/useDebounce'
import { useNotifications } from '@/hooks/useNotifications'
import { AppLayout } from '@/layouts/AppLayout'
import {
  BILLING_CYCLE_LABELS,
  SUBSCRIPTION_CATEGORY_LABELS,
  SUBSCRIPTION_STATUS_LABELS,
} from '@/lib/constants'
import type {
  CreateSubscriptionInput,
  SelectOption,
  Subscription,
  SubscriptionCategory,
  SubscriptionStatus,
} from '@/types'
import { formatCurrencyFromCents } from '@/utils/currency'
import { formatShortDate } from '@/utils/date'

const PAGE_SIZE = 8

const STATUS_FILTER_OPTIONS: readonly SelectOption<'all' | SubscriptionStatus>[] = [
  { label: 'All statuses', value: 'all' },
  { label: 'Active', value: 'active' },
  { label: 'Trial', value: 'trial' },
  { label: 'Paused', value: 'paused' },
  { label: 'Canceled', value: 'canceled' },
]

const CATEGORY_FILTER_OPTIONS: readonly SelectOption<'all' | SubscriptionCategory>[] = [
  { label: 'All categories', value: 'all' },
  ...(Object.entries(SUBSCRIPTION_CATEGORY_LABELS) as [SubscriptionCategory, string][]).map(
    ([value, label]) => ({ value, label }),
  ),
]

export function SubscriptionsPage() {
  const {
    subscriptions,
    isLoading,
    error,
    isLocalMode,
    refresh,
    createSubscription,
    updateSubscription,
    deleteSubscription,
  } = useSubscriptions()
  const { notify } = useNotifications()

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | SubscriptionStatus>('all')
  const [categoryFilter, setCategoryFilter] = useState<'all' | SubscriptionCategory>('all')
  const [page, setPage] = useState(1)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingSub, setEditingSub] = useState<Subscription | null>(null)

  const debouncedQuery = useDebounce(searchQuery, 200).trim().toLowerCase()

  const filteredSubscriptions = useMemo(() => {
    return subscriptions.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false
      if (!debouncedQuery) return true
      return (
        item.name.toLowerCase().includes(debouncedQuery) ||
        (item.vendor?.toLowerCase().includes(debouncedQuery) ?? false)
      )
    })
  }, [subscriptions, statusFilter, categoryFilter, debouncedQuery])

  const totalPages = Math.max(1, Math.ceil(filteredSubscriptions.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredSubscriptions.slice(start, start + PAGE_SIZE)
  }, [filteredSubscriptions, safePage])

  const handleSave = async (input: CreateSubscriptionInput) => {
    if (editingSub) {
      const result = await updateSubscription(editingSub.id, input)
      if (result.error) {
        notify({ title: 'Update failed', description: result.error.message, variant: 'error' })
        return
      }
      notify({ title: 'Subscription updated', description: `${input.name} saved.`, variant: 'success' })
    } else {
      const result = await createSubscription(input)
      if (result.error) {
        notify({ title: 'Creation failed', description: result.error.message, variant: 'error' })
        return
      }
      notify({ title: 'Subscription added', description: `${input.name} is now tracked.`, variant: 'success' })
    }
  }

  const handleTogglePause = async (sub: Subscription) => {
    const nextStatus: SubscriptionStatus = sub.status === 'paused' ? 'active' : 'paused'
    const result = await updateSubscription(sub.id, { status: nextStatus })
    if (result.error) {
      notify({ title: 'Action failed', description: result.error.message, variant: 'error' })
      return
    }
    notify({
      title: nextStatus === 'paused' ? 'Subscription paused' : 'Subscription resumed',
      description: `${sub.name} marked as ${SUBSCRIPTION_STATUS_LABELS[nextStatus]}.`,
      variant: 'info',
    })
  }

  const handleDelete = async (sub: Subscription) => {
    const result = await deleteSubscription(sub.id)
    if (result.error) {
      notify({ title: 'Delete failed', description: result.error.message, variant: 'error' })
      return
    }
    notify({ title: 'Subscription removed', description: `${sub.name} deleted.`, variant: 'info' })
  }

  const columns: readonly DataTableColumn<Subscription>[] = [
    {
      id: 'name',
      header: 'Subscription',
      sortAccessor: (row) => row.name.toLowerCase(),
      cell: (row) => (
        <div>
          <p className="font-medium text-foreground">{row.name}</p>
          <p className="text-xs text-muted-foreground">
            {SUBSCRIPTION_CATEGORY_LABELS[row.category]}
            {row.vendor ? ` · ${row.vendor}` : ''}
          </p>
        </div>
      ),
    },
    {
      id: 'cycle',
      header: 'Billing',
      cell: (row) => BILLING_CYCLE_LABELS[row.billingCycle],
    },
    {
      id: 'status',
      header: 'Status',
      cell: (row) => (
        <Badge
          variant={
            row.status === 'active'
              ? 'success'
              : row.status === 'trial'
                ? 'warning'
                : row.status === 'canceled'
                  ? 'destructive'
                  : 'secondary'
          }
        >
          {SUBSCRIPTION_STATUS_LABELS[row.status]}
        </Badge>
      ),
    },
    {
      id: 'nextBillingDate',
      header: 'Next Charge',
      sortAccessor: (row) => row.nextBillingDate,
      cell: (row) => formatShortDate(row.nextBillingDate),
    },
    {
      id: 'amountCents',
      header: 'Price',
      align: 'right',
      sortAccessor: (row) => row.amountCents,
      cell: (row) => (
        <span className="font-mono font-medium tabular-nums">
          {formatCurrencyFromCents(row.amountCents, row.currency)}
        </span>
      ),
    },
    {
      id: 'actions',
      header: '',
      align: 'right',
      cell: (row) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={`Actions for ${row.name}`}>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={() => {
                setEditingSub(row)
                setModalOpen(true)
              }}
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Edit details</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => void handleTogglePause(row)}>
              {row.status === 'paused' ? (
                <>
                  <PlayCircle className="h-3.5 w-3.5" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <PauseCircle className="h-3.5 w-3.5" />
                  <span>Pause</span>
                </>
              )}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => void handleDelete(row)}
              className="text-destructive focus:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]

  return (
    <AppLayout
      title="Subscriptions"
      subtitle={isLocalMode ? 'Local workspace storage active' : 'Synced with Supabase'}
    >
      <div className="space-y-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 gap-3 sm:grid-cols-3 lg:max-w-3xl">
            <FormField
              label="Search"
              placeholder="Filter by service or vendor..."
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value)
                setPage(1)
              }}
              leadingAddon={<Search className="h-4 w-4" aria-hidden="true" />}
            />
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-foreground">Status</span>
              <DropdownSelect
                value={statusFilter}
                onValueChange={(val) => {
                  setStatusFilter(val)
                  setPage(1)
                }}
                options={STATUS_FILTER_OPTIONS}
                ariaLabel="Filter subscriptions by status"
              />
            </div>
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-foreground">Category</span>
              <DropdownSelect
                value={categoryFilter}
                onValueChange={(val) => {
                  setCategoryFilter(val)
                  setPage(1)
                }}
                options={CATEGORY_FILTER_OPTIONS}
                ariaLabel="Filter subscriptions by category"
              />
            </div>
          </div>

          <Button
            onClick={() => {
              setEditingSub(null)
              setModalOpen(true)
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add subscription
          </Button>
        </div>

        <DataTable
          data={paginatedRows}
          columns={columns}
          getRowKey={(row) => row.id}
          isLoading={isLoading}
          errorMessage={error?.message}
          onRetry={() => void refresh()}
          emptyTitle="No subscriptions found"
          emptyDescription="Add your recurring subscriptions to track renewal dates, normalized monthly cost, and savings potential."
          emptyAction={
            <Button
              onClick={() => {
                setEditingSub(null)
                setModalOpen(true)
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add your first subscription
            </Button>
          }
        />

        {filteredSubscriptions.length > PAGE_SIZE && (
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Page {safePage} of {totalPages} ({filteredSubscriptions.length} items)
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}

        {modalOpen && (
          <SubscriptionFormModal
            key={editingSub?.id ?? 'new'}
            open={modalOpen}
            onOpenChange={setModalOpen}
            initialValue={editingSub}
            onSubmit={handleSave}
          />
        )}
      </div>
    </AppLayout>
  )
}
