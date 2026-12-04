import { ArrowRight, CreditCard, Moon, Plus, Search, Sun } from 'lucide-react'
import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useSubscriptions } from '@/features/subscriptions'
import { useTheme } from '@/hooks/useTheme'
import { ROUTES, SUBSCRIPTION_CATEGORY_LABELS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { formatCurrencyFromCents } from '@/utils/currency'
import { SIDEBAR_NAV_ITEMS } from './navigation-config'

interface CommandEntry {
  id: string
  group: 'Pages' | 'Subscriptions' | 'Actions'
  label: string
  subtitle?: string
  keywords?: string
  shortcut?: string
  icon: typeof Search
  onSelect: () => void
}

interface GlobalSearchModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function GlobalSearchModal({ open, onOpenChange }: GlobalSearchModalProps) {
  const navigate = useNavigate()
  const { resolvedTheme, toggleTheme } = useTheme()
  const { subscriptions } = useSubscriptions()
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    const handleGlobalKeyDown = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        onOpenChange(!open)
      }
    }
    window.addEventListener('keydown', handleGlobalKeyDown)
    return () => window.removeEventListener('keydown', handleGlobalKeyDown)
  }, [open, onOpenChange])

  const entries = useMemo<CommandEntry[]>(() => {
    const closeAndRun = (fn: () => void) => () => {
      onOpenChange(false)
      setQuery('')
      fn()
    }

    const navEntries: CommandEntry[] = SIDEBAR_NAV_ITEMS.map((item) => ({
      id: `nav-${item.id}`,
      group: 'Pages',
      label: item.label,
      subtitle: `Go to ${item.label}`,
      shortcut: item.shortcut,
      icon: item.icon,
      onSelect: closeAndRun(() => navigate(item.path)),
    }))

    const subEntries: CommandEntry[] = subscriptions.map((sub) => ({
      id: `sub-${sub.id}`,
      group: 'Subscriptions',
      label: sub.name,
      subtitle: `${formatCurrencyFromCents(sub.amountCents, sub.currency)} · ${sub.billingCycle} · ${SUBSCRIPTION_CATEGORY_LABELS[sub.category]}`,
      keywords: [sub.vendor ?? '', sub.status, sub.paymentMethod ?? ''].join(' '),
      icon: CreditCard,
      onSelect: closeAndRun(() =>
        navigate(`${ROUTES.subscriptions}?q=${encodeURIComponent(sub.name)}`),
      ),
    }))

    const actionEntries: CommandEntry[] = [
      {
        id: 'action-add-sub',
        group: 'Actions',
        label: 'Add Subscription',
        subtitle: 'Open subscription manager to add a new recurring service',
        icon: Plus,
        onSelect: closeAndRun(() => navigate(`${ROUTES.subscriptions}?new=1`)),
      },
      {
        id: 'action-theme',
        group: 'Actions',
        label: resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        subtitle: 'Toggle application appearance',
        icon: resolvedTheme === 'dark' ? Sun : Moon,
        onSelect: closeAndRun(toggleTheme),
      },
    ]

    return [...subEntries, ...actionEntries, ...navEntries]
  }, [navigate, onOpenChange, resolvedTheme, subscriptions, toggleTheme])

  const filteredEntries = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return entries
    return entries.filter(
      (entry) =>
        entry.label.toLowerCase().includes(normalized) ||
        (entry.subtitle?.toLowerCase().includes(normalized) ?? false) ||
        (entry.keywords?.toLowerCase().includes(normalized) ?? false) ||
        entry.group.toLowerCase().includes(normalized),
    )
  }, [entries, query])

  const safeActiveIndex =
    filteredEntries.length === 0 ? 0 : Math.min(activeIndex, filteredEntries.length - 1)

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (filteredEntries.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filteredEntries.length)
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (filteredEntries.length > 0) {
        setActiveIndex((prev) => (prev - 1 + filteredEntries.length) % filteredEntries.length)
      }
    } else if (event.key === 'Enter') {
      const selected = filteredEntries[safeActiveIndex]
      if (selected) {
        event.preventDefault()
        selected.onSelect()
      }
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setQuery('')
        setActiveIndex(0)
        onOpenChange(nextOpen)
      }}
    >
      <DialogContent hideClose className="max-w-xl gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">Global command search</DialogTitle>
        <DialogDescription className="sr-only">
          Search across pages, subscriptions, and quick workspace actions.
        </DialogDescription>

        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActiveIndex(0)
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search subscriptions, vendors, pages, or commands..."
            aria-label="Global command search"
            className="font-ui w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-block">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2" role="listbox" aria-label="Search results">
          {filteredEntries.length === 0 ? (
            <div className="py-10 text-center text-xs text-muted-foreground">
              No matching pages or subscriptions found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filteredEntries.map((entry, idx) => {
              const Icon = entry.icon
              const isSelected = idx === safeActiveIndex
              return (
                <button
                  key={entry.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={entry.onSelect}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors',
                    isSelected
                      ? 'bg-primary/10 text-foreground'
                      : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={cn(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-md border',
                        isSelected
                          ? 'border-primary/30 bg-primary/15 text-primary'
                          : 'border-border bg-surface-elevated text-muted-foreground',
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-heading truncate text-xs font-semibold text-foreground">
                        {entry.label}
                      </p>
                      {entry.subtitle && (
                        <p className="font-ui truncate text-[11px] text-muted-foreground">
                          {entry.subtitle}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                      {entry.group}
                    </span>
                    {entry.shortcut ? (
                      <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-block">
                        {entry.shortcut}
                      </kbd>
                    ) : (
                      <ArrowRight className="h-3 w-3 opacity-50" aria-hidden="true" />
                    )}
                  </div>
                </button>
              )
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-muted/40 px-4 py-2 text-[11px] text-muted-foreground">
          <span>Use ↑↓ to navigate, Enter to select</span>
          <span className="font-mono">⌘K</span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
