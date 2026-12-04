import type { LucideIcon } from 'lucide-react'

export type NavSection = 'workspace' | 'intelligence' | 'system'

export interface NavItem {
  id: string
  label: string
  path: string
  icon: LucideIcon
  badge?: string | number
  section: NavSection
  shortcut?: string
}

export interface BreadcrumbItem {
  label: string
  path?: string
}
