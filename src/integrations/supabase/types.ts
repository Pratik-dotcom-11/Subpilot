export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          email: string
          full_name: string | null
          avatar_url: string | null
          default_currency: string
          monthly_budget_cents: number | null
          timezone: string
          onboarding_completed: boolean
          onboarding_completed_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          full_name?: string | null
          avatar_url?: string | null
          default_currency?: string
          monthly_budget_cents?: number | null
          timezone?: string
          onboarding_completed?: boolean
          onboarding_completed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          full_name?: string | null
          avatar_url?: string | null
          default_currency?: string
          monthly_budget_cents?: number | null
          timezone?: string
          onboarding_completed?: boolean
          onboarding_completed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          id: string
          user_id: string
          name: string
          vendor: string | null
          category: string
          amount_cents: number
          currency: string
          billing_cycle: 'weekly' | 'monthly' | 'quarterly' | 'half_yearly' | 'annual' | 'one_time'
          status: 'active' | 'trial' | 'paused' | 'canceled'
          next_billing_date: string
          started_at: string | null
          trial_ends_at: string | null
          trial_converts_to_paid: boolean
          canceled_at: string | null
          archived_at: string | null
          payment_method: string | null
          auto_renew: boolean
          reminder_days_before: number
          notes: string | null
          website_url: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          vendor?: string | null
          category?: string
          amount_cents: number
          currency?: string
          billing_cycle?: 'weekly' | 'monthly' | 'quarterly' | 'half_yearly' | 'annual' | 'one_time'
          status?: 'active' | 'trial' | 'paused' | 'canceled'
          next_billing_date: string
          started_at?: string | null
          trial_ends_at?: string | null
          trial_converts_to_paid?: boolean
          canceled_at?: string | null
          archived_at?: string | null
          payment_method?: string | null
          auto_renew?: boolean
          reminder_days_before?: number
          notes?: string | null
          website_url?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          vendor?: string | null
          category?: string
          amount_cents?: number
          currency?: string
          billing_cycle?: 'weekly' | 'monthly' | 'quarterly' | 'half_yearly' | 'annual' | 'one_time'
          status?: 'active' | 'trial' | 'paused' | 'canceled'
          next_billing_date?: string
          started_at?: string | null
          trial_ends_at?: string | null
          trial_converts_to_paid?: boolean
          canceled_at?: string | null
          archived_at?: string | null
          payment_method?: string | null
          auto_renew?: boolean
          reminder_days_before?: number
          notes?: string | null
          website_url?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      renewal_alerts: {
        Row: {
          id: string
          user_id: string
          subscription_id: string
          alert_type: 'upcoming_renewal' | 'price_change' | 'trial_ending'
          trigger_at: string
          acknowledged_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          subscription_id: string
          alert_type: 'upcoming_renewal' | 'price_change' | 'trial_ending'
          trigger_at: string
          acknowledged_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          subscription_id?: string
          alert_type?: 'upcoming_renewal' | 'price_change' | 'trial_ending'
          trigger_at?: string
          acknowledged_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      subscription_usage: {
        Row: {
          id: string
          user_id: string
          subscription_id: string
          usage_frequency: string
          importance: string
          satisfaction: string
          monthly_cost_cents: number
          last_used_at: string | null
          estimated_value_rating: number | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          subscription_id: string
          usage_frequency?: string
          importance?: string
          satisfaction?: string
          monthly_cost_cents?: number
          last_used_at?: string | null
          estimated_value_rating?: number | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          subscription_id?: string
          usage_frequency?: string
          importance?: string
          satisfaction?: string
          monthly_cost_cents?: number
          last_used_at?: string | null
          estimated_value_rating?: number | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      subscription_health_scores: {
        Row: {
          id: string
          user_id: string
          subscription_id: string
          score: number
          classification: string | null
          rationale: string | null
          breakdown: Json
          insights: string[]
          monthly_cost_cents: number
          annualized_cost_cents: number
          budget_cents_snapshot: number | null
          computed_at: string
        }
        Insert: {
          id?: string
          user_id: string
          subscription_id: string
          score: number
          classification?: string | null
          rationale?: string | null
          breakdown?: Json
          insights?: string[]
          monthly_cost_cents?: number
          annualized_cost_cents?: number
          budget_cents_snapshot?: number | null
          computed_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          subscription_id?: string
          score?: number
          classification?: string | null
          rationale?: string | null
          breakdown?: Json
          insights?: string[]
          monthly_cost_cents?: number
          annualized_cost_cents?: number
          budget_cents_snapshot?: number | null
          computed_at?: string
        }
        Relationships: []
      }
      savings_scenarios: {
        Row: {
          id: string
          user_id: string
          name: string
          excluded_subscription_ids: string[]
          projected_annual_savings_cents: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          excluded_subscription_ids?: string[]
          projected_annual_savings_cents?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          excluded_subscription_ids?: string[]
          projected_annual_savings_cents?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      renewal_records: {
        Row: {
          id: string
          user_id: string
          subscription_id: string
          billed_on: string
          amount_cents: number
          currency: string
          status: 'scheduled' | 'paid' | 'skipped' | 'failed'
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          subscription_id: string
          billed_on: string
          amount_cents: number
          currency?: string
          status?: 'scheduled' | 'paid' | 'skipped' | 'failed'
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          subscription_id?: string
          billed_on?: string
          amount_cents?: number
          currency?: string
          status?: 'scheduled' | 'paid' | 'skipped' | 'failed'
          created_at?: string
        }
        Relationships: []
      }
      price_history: {
        Row: {
          id: string
          user_id: string
          subscription_id: string
          previous_amount_cents: number
          new_amount_cents: number
          currency: string
          effective_on: string
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          subscription_id: string
          previous_amount_cents: number
          new_amount_cents: number
          currency?: string
          effective_on: string
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          subscription_id?: string
          previous_amount_cents?: number
          new_amount_cents?: number
          currency?: string
          effective_on?: string
          created_at?: string
        }
        Relationships: []
      }
      subscription_price_history: {
        Row: {
          id: string
          user_id: string
          subscription_id: string
          previous_amount: number
          new_amount: number
          currency: string
          effective_date: string
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          subscription_id: string
          previous_amount: number
          new_amount: number
          currency?: string
          effective_date?: string
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          subscription_id?: string
          previous_amount?: number
          new_amount?: number
          currency?: string
          effective_date?: string
          created_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          id: string
          user_id: string
          title: string
          body: string | null
          category: 'renewal' | 'price_change' | 'advisor' | 'system'
          read_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          title: string
          body?: string | null
          category?: 'renewal' | 'price_change' | 'advisor' | 'system'
          read_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          title?: string
          body?: string | null
          category?: 'renewal' | 'price_change' | 'advisor' | 'system'
          read_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      user_preferences: {
        Row: {
          user_id: string
          theme: 'dark' | 'light' | 'system'
          default_currency: string
          default_reminder_days: number
          weekly_digest_enabled: boolean
          date_format: string
          preferred_dashboard_view: string
          default_billing_display: string
          renewal_reminders_enabled: boolean
          trial_reminders_enabled: boolean
          price_change_alerts_enabled: boolean
          email_notifications_enabled: boolean
          in_app_notifications_enabled: boolean
          updated_at: string
        }
        Insert: {
          user_id: string
          theme?: 'dark' | 'light' | 'system'
          default_currency?: string
          default_reminder_days?: number
          weekly_digest_enabled?: boolean
          date_format?: string
          preferred_dashboard_view?: string
          default_billing_display?: string
          renewal_reminders_enabled?: boolean
          trial_reminders_enabled?: boolean
          price_change_alerts_enabled?: boolean
          email_notifications_enabled?: boolean
          in_app_notifications_enabled?: boolean
          updated_at?: string
        }
        Update: {
          user_id?: string
          theme?: 'dark' | 'light' | 'system'
          default_currency?: string
          default_reminder_days?: number
          weekly_digest_enabled?: boolean
          date_format?: string
          preferred_dashboard_view?: string
          default_billing_display?: string
          renewal_reminders_enabled?: boolean
          trial_reminders_enabled?: boolean
          price_change_alerts_enabled?: boolean
          email_notifications_enabled?: boolean
          in_app_notifications_enabled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      account_deletion_requests: {
        Row: {
          id: string
          user_id: string
          email: string
          reason: string | null
          status: string
          requested_at: string
        }
        Insert: {
          id?: string
          user_id: string
          email: string
          reason?: string | null
          status?: string
          requested_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          email?: string
          reason?: string | null
          status?: string
          requested_at?: string
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      purge_user_workspace_data: {
        Args: Record<string, never>
        Returns: undefined
      }
    }
    Enums: Record<string, never>
  }
}
