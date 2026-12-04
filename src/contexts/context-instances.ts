import type { Session, User } from '@supabase/supabase-js'
import { createContext } from 'react'
import type { SignInCredentials, SignUpCredentials } from '@/services/authService'
import type { AppErrorShape, CreateNotificationInput, NotificationItem } from '@/types'

export type ThemeMode = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

export interface ThemeContextValue {
  theme: ThemeMode
  resolvedTheme: ResolvedTheme
  setTheme: (mode: ThemeMode) => void
  toggleTheme: () => void
}

export interface NotificationContextValue {
  notifications: NotificationItem[]
  notify: (input: CreateNotificationInput) => string
  dismiss: (id: string) => void
  clearAll: () => void
}

export interface AuthContextValue {
  user: User | null
  session: Session | null
  isLoading: boolean
  isConfigured: boolean
  error: AppErrorShape | null
  signIn: (credentials: SignInCredentials) => Promise<boolean>
  signUp: (credentials: SignUpCredentials) => Promise<boolean>
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
  clearError: () => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)
export const NotificationContext = createContext<NotificationContextValue | null>(null)
export const AuthContext = createContext<AuthContextValue | null>(null)
