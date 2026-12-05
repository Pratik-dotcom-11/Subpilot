export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      account_deletion_requests: {
        Row: {
          email: string
          id: string
          reason: string | null
          requested_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          email: string
          id?: string
          reason?: string | null
          requested_at?: string
          status?: string
          user_id: string
        }
        Update: {
          email?: string
          id?: string
          reason?: string | null
          requested_at?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_conversations: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          provider: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          provider?: string | null
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          provider?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_messages: {
        Row: {
          bullets: string[]
          content: string
          conversation_id: string
          created_at: string
          headline: string | null
          id: string
          provider: string | null
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bullets?: string[]
          content: string
          conversation_id: string
          created_at?: string
          headline?: string | null
          id?: string
          provider?: string | null
          role: string
          user_id: string
        }
        Update: {
          bullets?: string[]
          content?: string
          conversation_id?: string
          created_at?: string
          headline?: string | null
          id?: string
          provider?: string | null
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          created_at: string
          default_reminder_days: number
          email_notifications_enabled: boolean
          in_app_notifications_enabled: boolean
          price_change_alerts_enabled: boolean
          renewal_reminders_enabled: boolean
          trial_reminders_enabled: boolean
          updated_at: string
          user_id: string
          weekly_digest_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_reminder_days?: number
          email_notifications_enabled?: boolean
          in_app_notifications_enabled?: boolean
          price_change_alerts_enabled?: boolean
          renewal_reminders_enabled?: boolean
          trial_reminders_enabled?: boolean
          updated_at?: string
          user_id: string
          weekly_digest_enabled?: boolean
        }
        Update: {
          created_at?: string
          default_reminder_days?: number
          email_notifications_enabled?: boolean
          in_app_notifications_enabled?: boolean
          price_change_alerts_enabled?: boolean
          renewal_reminders_enabled?: boolean
          trial_reminders_enabled?: boolean
          updated_at?: string
          user_id?: string
          weekly_digest_enabled?: boolean
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          category: string
          created_at: string
          id: string
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          category?: string
          created_at?: string
          id?: string
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          category?: string
          created_at?: string
          id?: string
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      price_history: {
        Row: {
          created_at: string
          currency: string
          effective_on: string
          id: string
          new_amount_cents: number
          previous_amount_cents: number
          subscription_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          effective_on: string
          id?: string
          new_amount_cents: number
          previous_amount_cents: number
          subscription_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          currency?: string
          effective_on?: string
          id?: string
          new_amount_cents?: number
          previous_amount_cents?: number
          subscription_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_history_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          default_currency: string
          email: string
          full_name: string | null
          id: string
          monthly_budget_cents: number | null
          onboarding_completed: boolean
          onboarding_completed_at: string | null
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          default_currency?: string
          email: string
          full_name?: string | null
          id: string
          monthly_budget_cents?: number | null
          onboarding_completed?: boolean
          onboarding_completed_at?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          default_currency?: string
          email?: string
          full_name?: string | null
          id?: string
          monthly_budget_cents?: number | null
          onboarding_completed?: boolean
          onboarding_completed_at?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      renewal_alerts: {
        Row: {
          acknowledged_at: string | null
          alert_type: string
          created_at: string
          id: string
          subscription_id: string
          trigger_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          alert_type: string
          created_at?: string
          id?: string
          subscription_id: string
          trigger_at: string
          user_id: string
        }
        Update: {
          acknowledged_at?: string | null
          alert_type?: string
          created_at?: string
          id?: string
          subscription_id?: string
          trigger_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "renewal_alerts_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      renewal_records: {
        Row: {
          amount_cents: number
          billed_on: string
          created_at: string
          currency: string
          id: string
          status: string
          subscription_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          billed_on: string
          created_at?: string
          currency?: string
          id?: string
          status?: string
          subscription_id: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          billed_on?: string
          created_at?: string
          currency?: string
          id?: string
          status?: string
          subscription_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "renewal_records_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      savings_scenarios: {
        Row: {
          created_at: string
          excluded_subscription_ids: string[]
          id: string
          name: string
          projected_annual_savings_cents: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          excluded_subscription_ids?: string[]
          id?: string
          name: string
          projected_annual_savings_cents?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          excluded_subscription_ids?: string[]
          id?: string
          name?: string
          projected_annual_savings_cents?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      subscription_health_scores: {
        Row: {
          annualized_cost_cents: number
          breakdown: NonNullable<Json>
          budget_cents_snapshot: number | null
          classification: string | null
          computed_at: string
          id: string
          insights: string[]
          monthly_cost_cents: number
          rationale: string | null
          score: number
          subscription_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          annualized_cost_cents?: number
          breakdown?: NonNullable<Json>
          budget_cents_snapshot?: number | null
          classification?: string | null
          computed_at?: string
          id?: string
          insights?: string[]
          monthly_cost_cents?: number
          rationale?: string | null
          score: number
          subscription_id: string
          user_id: string
        }
        Update: {
          annualized_cost_cents?: number
          breakdown?: NonNullable<Json>
          budget_cents_snapshot?: number | null
          classification?: string | null
          computed_at?: string
          id?: string
          insights?: string[]
          monthly_cost_cents?: number
          rationale?: string | null
          score?: number
          subscription_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_health_scores_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_price_history: {
        Row: {
          created_at: string
          currency: string
          effective_date: string
          id: string
          new_amount: number
          previous_amount: number
          subscription_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency: string
          effective_date?: string
          id?: string
          new_amount: number
          previous_amount: number
          subscription_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          currency?: string
          effective_date?: string
          id?: string
          new_amount?: number
          previous_amount?: number
          subscription_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_price_history_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_usage: {
        Row: {
          affordability: string
          created_at: string
          estimated_value_rating: number | null
          id: string
          importance: string
          last_used_at: string | null
          monthly_cost_cents: number
          satisfaction: string
          subscription_id: string
          updated_at: string
          usage_frequency: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          affordability?: string
          created_at?: string
          estimated_value_rating?: number | null
          id?: string
          importance?: string
          last_used_at?: string | null
          monthly_cost_cents?: number
          satisfaction?: string
          subscription_id: string
          updated_at?: string
          usage_frequency?: string
          user_id: string
        }
        Update: {
          affordability?: string
          created_at?: string
          estimated_value_rating?: number | null
          id?: string
          importance?: string
          last_used_at?: string | null
          monthly_cost_cents?: number
          satisfaction?: string
          subscription_id?: string
          updated_at?: string
          usage_frequency?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_usage_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          amount_cents: number
          archived_at: string | null
          auto_renew: boolean
          billing_cycle: string
          canceled_at: string | null
          category: string
          created_at: string
          currency: string
          id: string
          name: string
          next_billing_date: string
          notes: string | null
          payment_method: string | null
          reminder_days_before: number
          started_at: string | null
          status: string
          trial_converts_to_paid: boolean
          trial_ends_at: string | null
          updated_at: string
          user_id: string
          vendor: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          archived_at?: string | null
          auto_renew?: boolean
          billing_cycle?: string
          canceled_at?: string | null
          category?: string
          created_at?: string
          currency?: string
          id?: string
          name: string
          next_billing_date: string
          notes?: string | null
          payment_method?: string | null
          reminder_days_before?: number
          started_at?: string | null
          status?: string
          trial_converts_to_paid?: boolean
          trial_ends_at?: string | null
          updated_at?: string
          user_id: string
          vendor?: string | null
          website_url?: string | null
        }
        Update: {
          amount_cents?: number
          archived_at?: string | null
          auto_renew?: boolean
          billing_cycle?: string
          canceled_at?: string | null
          category?: string
          created_at?: string
          currency?: string
          id?: string
          name?: string
          next_billing_date?: string
          notes?: string | null
          payment_method?: string | null
          reminder_days_before?: number
          started_at?: string | null
          status?: string
          trial_converts_to_paid?: boolean
          trial_ends_at?: string | null
          updated_at?: string
          user_id?: string
          vendor?: string | null
          website_url?: string | null
        }
        Relationships: []
      }
      user_preferences: {
        Row: {
          date_format: string
          default_billing_display: string
          default_currency: string
          default_reminder_days: number
          email_notifications_enabled: boolean
          in_app_notifications_enabled: boolean
          preferred_dashboard_view: string
          price_change_alerts_enabled: boolean
          renewal_reminders_enabled: boolean
          theme: string
          trial_reminders_enabled: boolean
          updated_at: string
          user_id: string
          weekly_digest_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          date_format?: string
          default_billing_display?: string
          default_currency?: string
          default_reminder_days?: number
          email_notifications_enabled?: boolean
          in_app_notifications_enabled?: boolean
          preferred_dashboard_view?: string
          price_change_alerts_enabled?: boolean
          renewal_reminders_enabled?: boolean
          theme?: string
          trial_reminders_enabled?: boolean
          updated_at?: string
          user_id: string
          weekly_digest_enabled?: boolean
        }
        Update: {
          date_format?: string
          default_billing_display?: string
          default_currency?: string
          default_reminder_days?: number
          email_notifications_enabled?: boolean
          in_app_notifications_enabled?: boolean
          preferred_dashboard_view?: string
          price_change_alerts_enabled?: boolean
          renewal_reminders_enabled?: boolean
          theme?: string
          trial_reminders_enabled?: boolean
          updated_at?: string
          user_id?: string
          weekly_digest_enabled?: boolean
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      enqueue_daily_subscription_reminders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      purge_user_workspace_data: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

