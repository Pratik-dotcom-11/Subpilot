import {
  BarChart3,
  CalendarDays,
  CreditCard,
  Globe2,
  Inbox,
  LayoutDashboard,
  Settings,
  Sparkles,
  Wallet,
} from 'lucide-react'
import { ROUTES } from '@/lib/constants'
import type { NavItem, NavSection } from '@/types'

export const NAV_SECTION_LABELS: Record<NavSection, string> = {
  workspace: 'Workspace',
  intelligence: 'Intelligence',
  system: 'System',
}

export const SIDEBAR_NAV_ITEMS: readonly NavItem[] = [
  {
    id: 'overview',
    label: 'Overview',
    path: ROUTES.dashboard,
    icon: LayoutDashboard,
    section: 'workspace',
    shortcut: 'G O',
  },
  {
    id: 'subscriptions',
    label: 'My Applications',
    path: ROUTES.subscriptions,
    icon: CreditCard,
    section: 'workspace',
    shortcut: 'G S',
  },
  {
    id: 'import',
    label: 'Discover Applications',
    path: ROUTES.import,
    icon: Inbox,
    section: 'workspace',
    shortcut: 'G D',
  },
  {
    id: 'plans',
    label: 'Subscription Plans',
    path: ROUTES.plans,
    icon: Globe2,
    section: 'workspace',
    shortcut: 'G L',
  },
  {
    id: 'calendar',
    label: 'Subscription Calendar',
    path: ROUTES.calendar,
    icon: CalendarDays,
    section: 'workspace',
    shortcut: 'G C',
  },
  {
    id: 'payments',
    label: 'Payments',
    path: ROUTES.payments,
    icon: Wallet,
    section: 'workspace',
    shortcut: 'G P',
  },
  {
    id: 'analytics',
    label: 'Analytics',
    path: ROUTES.analytics,
    icon: BarChart3,
    section: 'intelligence',
    shortcut: 'G N',
  },
  {
    id: 'advisor',
    label: 'Subpilot AI',
    path: ROUTES.advisor,
    icon: Sparkles,
    section: 'intelligence',
    shortcut: 'G A',
  },
  {
    id: 'settings',
    label: 'Settings',
    path: ROUTES.settings,
    icon: Settings,
    section: 'system',
    shortcut: 'G ,',
  },
]
