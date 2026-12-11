import {
  Archive,
  ArchiveRestore,
  ChevronLeft,
  ChevronRight,
  Eye,
  LayoutGrid,
  List,
  MoreHorizontal,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { MotionStaggerGroup, MotionStaggerItem } from '@/animations'
import {
  CardSkeleton,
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
import { Card, CardContent } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { getEvidenceStatusBadge } from '@/features/import/providerAdapters'
import {
  SubscriptionDetailModal,
  SubscriptionFormModal,
  useSubscriptions,
} from '@/features/subscriptions'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { AppLayout } from '@/layouts/AppLayout'
import {
  BILLING_CYCLE_LABELS,
  DEFAULT_CURRENCY,
  ROUTES,
  STATUS_SOURCE_LABELS,
  SUBSCRIPTION_CATEGORY_LABELS,
  SUBSCRIPTION_STATUS_LABELS,
  getCategoryLabel,
} from '@/lib/constants'
import { cn } from '@/lib/utils'
import { intelligenceService } from '@/services'
import type {
  CreateSubscriptionInput,
  SelectOption,
  Subscription,
  SubscriptionCategory,
  SubscriptionStatus,
} from '@/types'
import { formatCurrencyFromCents, normalizeToMonthlyCents } from '@/utils/currency'
import { formatShortDate } from '@/utils/date'

const PAGE_SIZE = 12

type SortOption =
  | 'renewal_asc'
  | 'renewal_desc'
  | 'price_desc'
  | 'price_asc'
  | 'name_asc'

const STATUS_FILTER_OPTIONS: readonly SelectOption<string>[] = [
  { value: 'all', label: 'All statuses' },
  { value: 'active', label: SUBSCRIPTION_STATUS_LABELS.active },
  { value: 'trial', label: SUBSCRIPTION_STATUS_LABELS.trial },
  { value: 'paused', label: SUBSCRIPTION_STATUS_LABELS.paused },
  { value: 'canceled', label: SUBSCRIPTION_STATUS_LABELS.canceled },
  { value: 'expired', label: SUBSCRIPTION_STATUS_LABELS.expired },
  { value: 'payment_failed', label: SUBSCRIPTION_STATUS_LABELS.payment_failed },
  { value: 'unknown', label: SUBSCRIPTION_STATUS_LABELS.unknown },
]

const CATEGORY_FILTER_OPTIONS: readonly SelectOption<string>[] = [
  { value: 'all', label: 'All categories' },
  ...(Object.entries(SUBSCRIPTION_CATEGORY_LABELS) as [SubscriptionCategory, string][]).map(
    ([value, label]) => ({ value, label }),
  ),
]

const CYCLE_FILTER_OPTIONS: readonly SelectOption<string>[] = [
  { value: 'all', label: 'All frequencies' },
  { value: 'weekly', label: BILLING_CYCLE_LABELS.weekly },
  { value: 'monthly', label: BILLING_CYCLE_LABELS.monthly },
  { value: 'quarterly', label: BILLING_CYCLE_LABELS.quarterly },
  { value: 'half_yearly', label: BILLING_CYCLE_LABELS.half_yearly },
  { value: 'annual', label: BILLING_CYCLE_LABELS.annual },
]

const SORT_OPTIONS: readonly SelectOption<SortOption>[] = [
  { value: 'renewal_asc', label: 'Renewal: Soonest first' },
  { value: 'renewal_desc', label: 'Renewal: Latest first' },
  { value: 'price_desc', label: 'Price: High to low' },
  { value: 'price_asc', label: 'Price: Low to high' },
  { value: 'name_asc', label: 'Name: A → Z' },
]

function getStatusBadgeVariant(
  status: SubscriptionStatus,
): 'success' | 'warning' | 'secondary' | 'outline' | 'destructive' {
  switch (status) {
    case 'active':
      return 'success'
    case 'trial':
      return 'warning'
    case 'paused':
    case 'unknown':
      return 'secondary'
    case 'payment_failed':
      return 'destructive'
    case 'canceled':
    case 'expired':
      return 'outline'
  }
}

export function SubscriptionsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { user } = useAuth()
  const {
    subscriptions,
    archivedSubscriptions,
    monthlyBudgetCents,
    isLoading,
    error,
    isLocalMode,
    refresh,
    createSubscription,
    updateSubscription,
    deleteSubscription,
  } = useSubscriptions()
  const { notify } = useNotifications()

  const [preferredCurrency, setPreferredCurrency] = useState<string>(DEFAULT_CURRENCY)
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid')
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('q') ?? '')
  const [statusFilter, setStatusFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [cycleFilter, setCycleFilter] = useState('all')
  const [sortBy, setSortBy] = useState<SortOption>('renewal_asc')
  const [showArchived, setShowArchived] = useState(false)
  const [page, setPage] = useState(1)

  const [modalOpen, setModalOpen] = useState(() => searchParams.get('new') === '1')
  const [editingSub, setEditingSub] = useState<Subscription | null>(null)
  const [detailSub, setDetailSub] = useState<Subscription | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Subscription | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    let active = true
    const loadPrefs = () => {
      void intelligenceService
        .getPreferences(user?.id ?? null, user?.email ?? '')
        .then((res) => {
          if (active && !res.error && res.data?.defaultCurrency) {
            setPreferredCurrency(res.data.defaultCurrency)
          }
        })
    }
    loadPrefs()
    window.addEventListener('subpilot:subscriptions-changed', loadPrefs)
    return () => {
      active = false
      window.removeEventListener('subpilot:subscriptions-changed', loadPrefs)
    }
  }, [user?.email, user?.id])

  const sourceList = showArchived ? archivedSubscriptions : subscriptions

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const filtered = sourceList.filter((sub) => {
      const matchesQuery =
        !q ||
        sub.name.toLowerCase().includes(q) ||
        (sub.vendor?.toLowerCase().includes(q) ?? false) ||
        (sub.paymentMethod?.toLowerCase().includes(q) ?? false) ||
        (sub.notes?.toLowerCase().includes(q) ?? false)
      const matchesStatus = statusFilter === 'all' || sub.status === statusFilter
      const matchesCategory = categoryFilter === 'all' || sub.category === categoryFilter
      const matchesCycle = cycleFilter === 'all' || sub.billingCycle === cycleFilter
      return matchesQuery && matchesStatus && matchesCategory && matchesCycle
    })

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'renewal_desc':
          return b.nextBillingDate.localeCompare(a.nextBillingDate)
        case 'price_desc':
          return (
            normalizeToMonthlyCents(b.amountCents, b.billingCycle) -
            normalizeToMonthlyCents(a.amountCents, a.billingCycle)
          )
        case 'price_asc':
          return (
            normalizeToMonthlyCents(a.amountCents, a.billingCycle) -
            normalizeToMonthlyCents(b.amountCents, b.billingCycle)
          )
        case 'name_asc':
          return a.name.localeCompare(b.name)
        case 'renewal_asc':
        default:
          return a.nextBillingDate.localeCompare(b.nextBillingDate)
      }
    })
  }, [categoryFilter, cycleFilter, searchQuery, sortBy, sourceList, statusFilter])

  const filteredMonthlyTotalCents = useMemo(
    () =>
      filteredAndSorted
        .filter((s) => s.status === 'active' || s.status === 'trial')
        .reduce((sum, s) => sum + normalizeToMonthlyCents(s.amountCents, s.billingCycle), 0),
    [filteredAndSorted],
  )

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredAndSorted.slice(start, start + PAGE_SIZE)
  }, [filteredAndSorted, safePage])

  const handleSave = async (input: CreateSubscriptionInput): Promise<boolean> => {
    if (editingSub) {
      const res = await updateSubscription(editingSub.id, input)
      if (res.error) {
        notify({ title: 'Update failed', description: res.error.message, variant: 'error' })
        return false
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
        return false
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
    return true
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
    notify({ title: `${sub.name} marked ${nextStatus}`, variant: 'success' })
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
    notify({ title: `${sub.name} marked cancelled`, variant: 'info' })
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

  const renderActionsMenu = (row: Subscription) => (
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
            <span>Mark as cancelled</span>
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
  )

  const columns: readonly DataTableColumn<Subscription>[] = [
    {
      id: 'name',
      header: 'Service',
      sortAccessor: (row) => row.name,
      cell: (row) => (
        <Link
          to={ROUTES.subscriptionDetail(row.id)}
          className="flex items-center gap-2.5 text-left hover:underline"
        >
          <ServiceAvatar
            name={row.name}
            category={row.category}
            websiteUrl={row.websiteUrl}
            logoUrl={row.logoUrl}
            size="sm"
          />
          <div>
            <p className="font-heading font-semibold text-foreground">{row.name}</p>
            <p className="font-ui text-xs text-muted-foreground">
              {row.planName ?? row.vendor ?? getCategoryLabel(row.category)} ·{' '}
              {STATUS_SOURCE_LABELS[row.statusSource ?? 'manually_entered']}
            </p>
          </div>
        </Link>
      ),
    },
    {
      id: 'category',
      header: 'Category',
      sortAccessor: (row) => row.category,
      cell: (row) => (
        <span className="font-ui text-xs text-muted-foreground">
          {getCategoryLabel(row.category)}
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
      id: 'monthlyEquiv',
      header: 'Monthly Equiv.',
      align: 'right',
      sortAccessor: (row) => normalizeToMonthlyCents(row.amountCents, row.billingCycle),
      cell: (row) => (
        <span className="font-numeric text-xs text-muted-foreground">
          {formatCurrencyFromCents(
            normalizeToMonthlyCents(row.amountCents, row.billingCycle),
            row.currency,
          )}
          /mo
        </span>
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
      cell: renderActionsMenu,
    },
  ]

  const isEmptyLedger = subscriptions.length === 0 && archivedSubscriptions.length === 0

  return (
    <AppLayout
      title="My Applications"
      subtitle={
        isLocalMode
          ? 'Manage all imported applications, plans, and verification sources · Local workspace'
          : 'Manage all imported applications, plans, renewals, and verification sources.'
      }
      backgroundVariant="subscriptions"
    >
      <div className="space-y-5">
        {/* Header + Primary Actions */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="type-h3 text-foreground">My Applications</h2>
            <p className="font-ui mt-0.5 text-sm text-muted-foreground">
              Inspect imported services, current plans, renewal dates, and evidence sources.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Grid / List View Toggle */}
            <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="List view"
                aria-pressed={viewMode === 'list'}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                  viewMode === 'list'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                <span>List</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                aria-pressed={viewMode === 'grid'}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                  viewMode === 'grid'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Grid</span>
              </button>
            </div>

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
                  ? `Archived (${archivedSubscriptions.length})`
                  : `Archived (${archivedSubscriptions.length})`}
              </Button>
            )}

            <Button asChild variant="outline" size="sm">
              <Link to={ROUTES.import}>Discover Applications</Link>
            </Button>

            <Button
              onClick={() => {
                setEditingSub(null)
                setModalOpen(true)
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Custom App
            </Button>
          </div>
        </div>

        {/* Search, Category, Billing Cycle, Status, Sort Controls */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <FormField
            label="Search"
            placeholder="Name, brand, payment..."
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(event.target.value)
              setPage(1)
            }}
            leadingAddon={<Search className="h-4 w-4" aria-hidden="true" />}
          />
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
            <span className="block text-sm font-medium text-foreground">Billing Cycle</span>
            <DropdownSelect
              value={cycleFilter}
              onValueChange={(val) => {
                setCycleFilter(val)
                setPage(1)
              }}
              options={CYCLE_FILTER_OPTIONS}
              ariaLabel="Filter subscriptions by billing cycle"
            />
          </div>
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
            <span className="block text-sm font-medium text-foreground">Sort By</span>
            <DropdownSelect
              value={sortBy}
              onValueChange={(val) => setSortBy(val)}
              options={SORT_OPTIONS}
              ariaLabel="Sort subscriptions"
            />
          </div>
        </div>

        {/* Filter summary strip */}
        {!isEmptyLedger && !isLoading && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="font-ui">
              Showing <strong className="font-numeric text-foreground">{filteredAndSorted.length}</strong>{' '}
              subscription{filteredAndSorted.length === 1 ? '' : 's'}
            </span>
            <span className="font-ui">
              Active monthly equiv:{' '}
              <strong className="font-numeric text-foreground">
                {formatCurrencyFromCents(filteredMonthlyTotalCents, preferredCurrency)}/mo
              </strong>
            </span>
          </div>
        )}

        {/* Empty State or List/Grid View */}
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
        ) : viewMode === 'list' ? (
          <DataTable
            data={paginatedRows}
            columns={columns}
            getRowKey={(row) => row.id}
            isLoading={isLoading}
            errorMessage={error?.message}
            onRetry={() => void refresh()}
            emptyTitle="No matching subscriptions"
            emptyDescription="Try clearing your search or adjusting the category, billing cycle, or status filters."
          />
        ) : isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <CardSkeleton key={idx} />
            ))}
          </div>
        ) : paginatedRows.length === 0 ? (
          <EmptyState
            icon={Search}
            scriptAccent="no matches"
            title="No matching subscriptions"
            description="Try clearing your search or adjusting the category, billing cycle, or status filters."
          />
        ) : (
          <MotionStaggerGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {paginatedRows.map((sub) => {
              const monthlyCents = normalizeToMonthlyCents(sub.amountCents, sub.billingCycle)
              const evBadge = getEvidenceStatusBadge(sub.evidenceStatus)
              const verificationLabel =
                STATUS_SOURCE_LABELS[sub.statusSource ?? 'manually_entered']
              return (
                <MotionStaggerItem key={sub.id}>
                <Card className="group flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md motion-reduce:transform-none">
                  <CardContent className="space-y-4 pt-5">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={ROUTES.subscriptionDetail(sub.id)}
                        className="flex min-w-0 items-center gap-3 text-left"
                      >
                        <ServiceAvatar
                          name={sub.name}
                          category={sub.category}
                          websiteUrl={sub.websiteUrl}
                          logoUrl={sub.logoUrl}
                          size="md"
                        />
                        <div className="min-w-0">
                          <p className="font-heading truncate text-sm font-bold text-foreground group-hover:text-primary">
                            {sub.name}
                          </p>
                          <p className="font-ui truncate text-xs text-muted-foreground">
                            {sub.planName
                              ? `Plan: ${sub.planName}`
                              : `${BILLING_CYCLE_LABELS[sub.billingCycle]} · ${getCategoryLabel(sub.category)}`}
                          </p>
                        </div>
                      </Link>
                      {renderActionsMenu(sub)}
                    </div>

                    <div className="flex items-baseline justify-between border-y border-border py-3">
                      <div>
                        <p className="font-numeric text-xl font-bold text-foreground">
                          {formatCurrencyFromCents(sub.amountCents, sub.currency)}
                        </p>
                        <p className="font-ui text-[11px] text-muted-foreground">
                          {BILLING_CYCLE_LABELS[sub.billingCycle]} ·{' '}
                          <span className="font-numeric">
                            {formatCurrencyFromCents(monthlyCents, sub.currency)}/mo
                          </span>
                        </p>
                      </div>
                      <Badge variant={getStatusBadgeVariant(sub.status)}>
                        {SUBSCRIPTION_STATUS_LABELS[sub.status]}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                          Next Renewal
                        </span>
                        <span className="font-numeric font-medium text-foreground">
                          {formatShortDate(sub.nextBillingDate)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                          Verification Source
                        </span>
                        <span className="font-ui block truncate font-medium text-foreground">
                          {verificationLabel}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={evBadge.variant} className="text-[10px]">
                          {evBadge.label}
                        </Badge>
                        {sub.evaluation && (
                          <Badge
                            variant={
                              sub.evaluation.classification === 'High Value' ||
                              sub.evaluation.classification === 'Good Value'
                                ? 'success'
                                : sub.evaluation.classification === 'Review'
                                  ? 'warning'
                                  : 'destructive'
                            }
                            className="text-[10px]"
                          >
                            <span className="font-numeric">{sub.evaluation.score}/100</span>
                          </Badge>
                        )}
                      </div>
                      <Link
                        to={ROUTES.subscriptionDetail(sub.id)}
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        Full details →
                      </Link>
                    </div>
                  </CardContent>
                </Card>
                </MotionStaggerItem>
              )
            })}
          </MotionStaggerGroup>
        )}

        {filteredAndSorted.length > PAGE_SIZE && (
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-numeric">
              Page {safePage} of {totalPages} ({filteredAndSorted.length} items)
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
            existingSubscriptions={subscriptions}
            defaultCurrency={preferredCurrency}
            monthlyBudgetCents={monthlyBudgetCents}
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
            Tip: If you only want to stop counting it without losing your history, mark it cancelled
            or archive it instead.
          </p>
        </Modal>
      </div>
    </AppLayout>
  )
}
