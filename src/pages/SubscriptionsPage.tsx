import {
  Archive,
  ArchiveRestore,
  ChevronLeft,
  ChevronRight,
  Eye,
  MoreHorizontal,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  DataTable,
  DropdownSelect,
  EmptyState,
  FormField,
  Modal,
  ServiceAvatar,
  type DataTableColumn,
} from '@/components/common'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  SubscriptionDetailModal,
  SubscriptionFormModal,
  useSubscriptions,
} from '@/features/subscriptions'
import { useNotifications } from '@/hooks/useNotifications'
import { AppLayout } from '@/layouts/AppLayout'
import {
  BILLING_CYCLE_LABELS,
  SUBSCRIPTION_CATEGORY_LABELS,
  SUBSCRIPTION_STATUS_LABELS,
} from '@/lib/constants'
import type {
  BillingCycle,
  CreateSubscriptionInput,
  SelectOption,
  Subscription,
  SubscriptionCategory,
  SubscriptionStatus,
} from '@/types'
import { formatCurrencyFromCents } from '@/utils/currency'
import { formatShortDate } from '@/utils/date'

const PAGE_SIZE = 10

const STATUS_FILTER_OPTIONS: readonly SelectOption<string>[] = [
  { value: 'all', label: 'All statuses' },
  ...(Object.entries(SUBSCRIPTION_STATUS_LABELS) as [SubscriptionStatus, string][]).map(
    ([value, label]) => ({ value, label }),
  ),
]

const CATEGORY_FILTER_OPTIONS: readonly SelectOption<string>[] = [
  { value: 'all', label: 'All categories' },
  ...(Object.entries(SUBSCRIPTION_CATEGORY_LABELS) as [SubscriptionCategory, string][]).map(
    ([value, label]) => ({ value, label }),
  ),
]

const CYCLE_FILTER_OPTIONS: readonly SelectOption<string>[] = [
  { value: 'all', label: 'All frequencies' },
  ...(Object.entries(BILLING_CYCLE_LABELS) as [BillingCycle, string][]).map(
    ([value, label]) => ({ value, label }),
  ),
]

function getStatusBadgeVariant(
  status: SubscriptionStatus,
): 'success' | 'warning' | 'secondary' | 'outline' {
  switch (status) {
    case 'active':
      return 'success'
    case 'trial':
      return 'warning'
    case 'paused':
      return 'secondary'
    case 'canceled':
      return 'outline'
  }
}

export function SubscriptionsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const {
    subscriptions,
    archivedSubscriptions,
    isLoading,
    error,
    isLocalMode,
    refresh,
    createSubscription,
    updateSubscription,
    deleteSubscription,
  } = useSubscriptions()
  const { notify } = useNotifications()

  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('q') ?? '')
  const [statusFilter, setStatusFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [cycleFilter, setCycleFilter] = useState('all')
  const [showArchived, setShowArchived] = useState(false)
  const [page, setPage] = useState(1)

  const [modalOpen, setModalOpen] = useState(() => searchParams.get('new') === '1')
  const [editingSub, setEditingSub] = useState<Subscription | null>(null)
  const [detailSub, setDetailSub] = useState<Subscription | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Subscription | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const sourceList = showArchived ? archivedSubscriptions : subscriptions

  const filteredSubscriptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return sourceList.filter((sub) => {
      const matchesQuery =
        !q ||
        sub.name.toLowerCase().includes(q) ||
        (sub.vendor?.toLowerCase().includes(q) ?? false) ||
        (sub.paymentMethod?.toLowerCase().includes(q) ?? false)
      const matchesStatus = statusFilter === 'all' || sub.status === statusFilter
      const matchesCategory = categoryFilter === 'all' || sub.category === categoryFilter
      const matchesCycle = cycleFilter === 'all' || sub.billingCycle === cycleFilter
      return matchesQuery && matchesStatus && matchesCategory && matchesCycle
    })
  }, [categoryFilter, cycleFilter, searchQuery, sourceList, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filteredSubscriptions.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredSubscriptions.slice(start, start + PAGE_SIZE)
  }, [filteredSubscriptions, safePage])

  const handleSave = async (input: CreateSubscriptionInput) => {
    if (editingSub) {
      const res = await updateSubscription(editingSub.id, input)
      if (res.error) {
        notify({ title: 'Update failed', description: res.error.message, variant: 'error' })
        return
      }
      notify({
        title: 'Subscription updated',
        description: `${input.name} changes saved.`,
        variant: 'success',
      })
    } else {
      const res = await createSubscription(input)
      if (res.error) {
        notify({ title: 'Creation failed', description: res.error.message, variant: 'error' })
        return
      }
      notify({
        title: 'Subscription added',
        description: `${input.name} is now tracked.`,
        variant: 'success',
      })
    }
    if (searchParams.get('new') === '1') {
      searchParams.delete('new')
      setSearchParams(searchParams, { replace: true })
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setIsDeleting(true)
    const res = await deleteSubscription(deleteTarget.id)
    setIsDeleting(false)
    if (res.error) {
      notify({ title: 'Delete failed', description: res.error.message, variant: 'error' })
      return
    }
    notify({ title: `${deleteTarget.name} deleted`, variant: 'info' })
    setDeleteTarget(null)
  }

  const handleTogglePause = async (sub: Subscription) => {
    const nextStatus: SubscriptionStatus = sub.status === 'paused' ? 'active' : 'paused'
    const res = await updateSubscription(sub.id, { status: nextStatus })
    if (res.error) {
      notify({ title: 'Status update failed', description: res.error.message, variant: 'error' })
      return
    }
    notify({
      title: `${sub.name} marked ${nextStatus}`,
      variant: 'success',
    })
  }

  const handleMarkCanceled = async (sub: Subscription) => {
    const res = await updateSubscription(sub.id, {
      status: 'canceled',
      canceledAt: new Date().toISOString(),
    })
    if (res.error) {
      notify({ title: 'Update failed', description: res.error.message, variant: 'error' })
      return
    }
    notify({ title: `${sub.name} marked canceled`, variant: 'info' })
  }

  const handleToggleArchive = async (sub: Subscription) => {
    const nextArchivedAt = sub.archivedAt ? null : new Date().toISOString()
    const res = await updateSubscription(sub.id, { archivedAt: nextArchivedAt })
    if (res.error) {
      notify({ title: 'Archive failed', description: res.error.message, variant: 'error' })
      return
    }
    notify({
      title: nextArchivedAt ? `${sub.name} archived` : `${sub.name} restored`,
      variant: 'info',
    })
  }

  const columns: readonly DataTableColumn<Subscription>[] = [
    {
      id: 'name',
      header: 'Service',
      sortAccessor: (row) => row.name,
      cell: (row) => (
        <button
          type="button"
          onClick={() => setDetailSub(row)}
          className="flex items-center gap-2.5 text-left hover:underline"
        >
          <ServiceAvatar name={row.name} category={row.category} size="sm" />
          <div>
            <p className="font-heading font-semibold text-foreground">{row.name}</p>
            <p className="font-ui text-xs text-muted-foreground">
              {row.vendor ?? SUBSCRIPTION_CATEGORY_LABELS[row.category]}
            </p>
          </div>
        </button>
      ),
    },
    {
      id: 'category',
      header: 'Category',
      sortAccessor: (row) => row.category,
      cell: (row) => (
        <span className="font-ui text-xs text-muted-foreground">
          {SUBSCRIPTION_CATEGORY_LABELS[row.category]}
        </span>
      ),
    },
    {
      id: 'billingCycle',
      header: 'Frequency',
      sortAccessor: (row) => row.billingCycle,
      cell: (row) => (
        <span className="font-ui text-xs text-muted-foreground">
          {BILLING_CYCLE_LABELS[row.billingCycle]}
        </span>
      ),
    },
    {
      id: 'nextBillingDate',
      header: 'Next Renewal',
      sortAccessor: (row) => row.nextBillingDate,
      cell: (row) => (
        <span className="font-numeric text-xs text-foreground">
          {formatShortDate(row.nextBillingDate)}
        </span>
      ),
    },
    {
      id: 'paymentMethod',
      header: 'Payment',
      cell: (row) => (
        <span className="font-ui text-xs text-muted-foreground">
          {row.paymentMethod || '—'}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      sortAccessor: (row) => row.status,
      cell: (row) => (
        <Badge variant={getStatusBadgeVariant(row.status)}>
          {SUBSCRIPTION_STATUS_LABELS[row.status]}
        </Badge>
      ),
    },
    {
      id: 'health',
      header: 'Health',
      sortAccessor: (row) => row.evaluation?.score ?? -1,
      cell: (row) =>
        row.evaluation ? (
          <Badge
            variant={
              row.evaluation.score >= 75 || row.evaluation.score >= 55
                ? 'success'
                : row.evaluation.score >= 35
                  ? 'warning'
                  : 'destructive'
            }
          >
            <span className="font-numeric">{row.evaluation.score}/100</span>
          </Badge>
        ) : (
          <button
            type="button"
            onClick={() => {
              setEditingSub(row)
              setModalOpen(true)
            }}
            className="text-xs font-medium text-primary hover:underline"
          >
            Score
          </button>
        ),
    },
    {
      id: 'amountCents',
      header: 'Price',
      align: 'right',
      sortAccessor: (row) => row.amountCents,
      cell: (row) => (
        <span className="font-numeric font-semibold text-foreground">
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
            <DropdownMenuItem onClick={() => setDetailSub(row)}>
              <Eye className="h-3.5 w-3.5" />
              <span>View details</span>
            </DropdownMenuItem>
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
            {row.status !== 'canceled' && (
              <DropdownMenuItem onClick={() => void handleMarkCanceled(row)}>
                <XCircle className="h-3.5 w-3.5" />
                <span>Mark as canceled</span>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => void handleToggleArchive(row)}>
              {row.archivedAt ? (
                <>
                  <ArchiveRestore className="h-3.5 w-3.5" />
                  <span>Restore to active list</span>
                </>
              ) : (
                <>
                  <Archive className="h-3.5 w-3.5" />
                  <span>Archive subscription</span>
                </>
              )}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => setDeleteTarget(row)}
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

  const isEmptyLedger = subscriptions.length === 0 && archivedSubscriptions.length === 0

  return (
    <AppLayout
      title="Subscriptions"
      subtitle={
        isLocalMode
          ? 'Manage every recurring payment from one place · Local workspace'
          : 'Manage every recurring payment from one place.'
      }
      backgroundVariant="subscriptions"
    >
      <div className="space-y-5">
        {/* Header + Primary Action */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="type-h3 text-foreground">Subscriptions</h2>
            <p className="font-ui mt-0.5 text-sm text-muted-foreground">
              Manage every recurring payment from one place.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {archivedSubscriptions.length > 0 && (
              <Button
                variant={showArchived ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => {
                  setShowArchived((prev) => !prev)
                  setPage(1)
                }}
              >
                <Archive className="h-3.5 w-3.5" />
                {showArchived
                  ? `Showing Archived (${archivedSubscriptions.length})`
                  : `Archived (${archivedSubscriptions.length})`}
              </Button>
            )}
            <Button
              onClick={() => {
                setEditingSub(null)
                setModalOpen(true)
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Subscription
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-foreground">Billing Frequency</span>
            <DropdownSelect
              value={cycleFilter}
              onValueChange={(val) => {
                setCycleFilter(val)
                setPage(1)
              }}
              options={CYCLE_FILTER_OPTIONS}
              ariaLabel="Filter subscriptions by billing frequency"
            />
          </div>
        </div>

        {/* Empty state or Responsive DataTable / Cards */}
        {isEmptyLedger && !isLoading && !error ? (
          <EmptyState
            icon={Plus}
            scriptAccent="a fresh start"
            title="No subscriptions yet."
            description="Bring your recurring payments together and start understanding where your money goes."
            action={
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
        ) : (
          <DataTable
            data={paginatedRows}
            columns={columns}
            getRowKey={(row) => row.id}
            isLoading={isLoading}
            errorMessage={error?.message}
            onRetry={() => void refresh()}
            emptyTitle="No matching subscriptions"
            emptyDescription="Try clearing your search or adjusting the status, category, or frequency filters."
          />
        )}

        {filteredSubscriptions.length > PAGE_SIZE && (
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-numeric">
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

        <SubscriptionDetailModal
          subscription={detailSub}
          open={Boolean(detailSub)}
          onOpenChange={(open) => {
            if (!open) setDetailSub(null)
          }}
          onEdit={(sub) => {
            setDetailSub(null)
            setEditingSub(sub)
            setModalOpen(true)
          }}
          onDelete={(sub) => setDeleteTarget(sub)}
        />

        {/* Delete Confirmation Modal */}
        <Modal
          open={Boolean(deleteTarget)}
          onOpenChange={(open) => {
            if (!open) setDeleteTarget(null)
          }}
          title="Delete subscription?"
          description={
            deleteTarget
              ? `Permanently remove "${deleteTarget.name}" from your workspace. This action cannot be undone.`
              : undefined
          }
          size="sm"
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                size="sm"
                isLoading={isDeleting}
                onClick={() => void handleConfirmDelete()}
              >
                Delete subscription
              </Button>
            </div>
          }
        >
          <p className="font-ui text-xs text-muted-foreground">
            Tip: If you only want to stop counting it without losing your history, cancel or archive
            it instead.
          </p>
        </Modal>
      </div>
    </AppLayout>
  )
}
