import {
  BarChart3,
  CalendarDays,
  CreditCard,
  HeartPulse,
  LayoutDashboard,
  Settings,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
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
    label: 'Subscriptions',
    path: ROUTES.subscriptions,
    icon: CreditCard,
    section: 'workspace',
    shortcut: 'G S',
  },
  {
    id: 'calendar',
    label: 'Calendar',
    path: ROUTES.calendar,
    icon: CalendarDays,
    section: 'workspace',
    shortcut: 'G C',
  },
  {
    id: 'value-engine',
    label: 'Value Engine',
    path: ROUTES.valueEngine,
    icon: HeartPulse,
    section: 'intelligence',
    shortcut: 'G V',
  },
  {
    id: 'analytics',
    label: 'Analytics & Reports',
    path: ROUTES.analytics,
    icon: BarChart3,
    section: 'intelligence',
    shortcut: 'G N',
  },
  {
    id: 'insights',
    label: 'Insights',
    path: ROUTES.insights,
    icon: TrendingUp,
    section: 'intelligence',
    shortcut: 'G I',
  },
  {
    id: 'simulator',
    label: 'Savings Simulator',
    path: ROUTES.simulator,
    icon: SlidersHorizontal,
    section: 'intelligence',
    shortcut: 'G M',
  },
  {
    id: 'advisor',
    label: 'AI Advisor',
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
