import type { Session, User } from '@supabase/supabase-js'
import { createContext } from 'react'
import type {
  SignInCredentials,
  SignUpCredentials,
  SignUpOutcome,
} from '@/services/authService'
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

export interface OnboardingPayload {
  fullName: string
  defaultCurrency: string
  monthlyBudgetCents: number | null
  timezone: string
  renewalRemindersEnabled: boolean
  trialRemindersEnabled: boolean
  defaultReminderDays: number
}

export interface AuthContextValue {
  user: User | null
  session: Session | null
  isLoading: boolean
  profileLoading: boolean
  needsOnboarding: boolean
  isRecoveryMode: boolean
  isConfigured: boolean
  error: AppErrorShape | null
  signIn: (credentials: SignInCredentials) => Promise<boolean>
  signUp: (credentials: SignUpCredentials) => Promise<SignUpOutcome | null>
  sendGmailOtp: (email: string, nextPath?: string) => Promise<boolean>
  verifyGmailOtp: (params: {
    email: string
    token: string
    type?: 'email' | 'signup'
  }) => Promise<boolean>
  resendVerificationEmail: (email: string) => Promise<boolean>
  requestPasswordReset: (email: string) => Promise<boolean>
  updatePassword: (newPassword: string) => Promise<boolean>
  completeOnboarding: (payload: OnboardingPayload) => Promise<boolean>
  refreshOnboardingStatus: () => Promise<boolean>
  signOut: (scope?: 'local' | 'global') => Promise<void>
  clearError: () => void
  signInWithGoogle: (nextPath?: string) => Promise<boolean>
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)
export const NotificationContext = createContext<NotificationContextValue | null>(null)
export const AuthContext = createContext<AuthContextValue | null>(null)
