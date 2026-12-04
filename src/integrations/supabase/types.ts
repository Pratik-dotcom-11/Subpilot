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
          default_currency: string
          monthly_budget_cents: number | null
          timezone: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          full_name?: string | null
          default_currency?: string
          monthly_budget_cents?: number | null
          timezone?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          full_name?: string | null
          default_currency?: string
          monthly_budget_cents?: number | null
          timezone?: string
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
          billing_cycle: 'weekly' | 'monthly' | 'quarterly' | 'annual' | 'one_time'
          status: 'active' | 'trial' | 'paused' | 'canceled'
          next_billing_date: string
          started_at: string | null
          canceled_at: string | null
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
          billing_cycle?: 'weekly' | 'monthly' | 'quarterly' | 'annual' | 'one_time'
          status?: 'active' | 'trial' | 'paused' | 'canceled'
          next_billing_date: string
          started_at?: string | null
          canceled_at?: string | null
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
          billing_cycle?: 'weekly' | 'monthly' | 'quarterly' | 'annual' | 'one_time'
          status?: 'active' | 'trial' | 'paused' | 'canceled'
          next_billing_date?: string
          started_at?: string | null
          canceled_at?: string | null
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
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
  }
}
