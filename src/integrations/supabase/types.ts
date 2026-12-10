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
          user_id?: string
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
          user_id?: string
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
      connected_email_accounts: {
        Row: {
          created_at: string
          email: string
          error_message: string | null
          id: string
          last_history_id: string | null
          last_synced_at: string | null
          provider: string
          scopes: string[]
          status: string
          token_expires_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          error_message?: string | null
          id?: string
          last_history_id?: string | null
          last_synced_at?: string | null
          provider?: string
          scopes?: string[]
          status?: string
          token_expires_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          error_message?: string | null
          id?: string
          last_history_id?: string | null
          last_synced_at?: string | null
          provider?: string
          scopes?: string[]
          status?: string
          token_expires_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      detected_subscriptions: {
        Row: {
          account_id: string | null
          amount_cents: number | null
          billing_cycle: string | null
          category: string
          confidence: string
          confidence_score: number
          created_at: string
          currency: string | null
          detected_at: string
          detected_status: string
          detection_category_status: string
          email_category: string
          evidence_date: string
          id: string
          last_payment_date: string | null
          logo_url: string | null
          next_billing_date: string | null
          payment_method: string | null
          plan_name: string | null
          raw_excerpt: string | null
          review_status: string
          reviewed_at: string | null
          sender_email: string
          service_name: string
          source_message_id: string
          source_thread_id: string | null
          subject: string
          subscription_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          amount_cents?: number | null
          billing_cycle?: string | null
          category?: string
          confidence: string
          confidence_score?: number
          created_at?: string
          currency?: string | null
          detected_at?: string
          detected_status?: string
          detection_category_status?: string
          email_category: string
          evidence_date?: string
          id?: string
          last_payment_date?: string | null
          logo_url?: string | null
          next_billing_date?: string | null
          payment_method?: string | null
          plan_name?: string | null
          raw_excerpt?: string | null
          review_status?: string
          reviewed_at?: string | null
          sender_email: string
          service_name: string
          source_message_id: string
          source_thread_id?: string | null
          subject: string
          subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          amount_cents?: number | null
          billing_cycle?: string | null
          category?: string
          confidence?: string
          confidence_score?: number
          created_at?: string
          currency?: string | null
          detected_at?: string
          detected_status?: string
          detection_category_status?: string
          email_category?: string
          evidence_date?: string
          id?: string
          last_payment_date?: string | null
          logo_url?: string | null
          next_billing_date?: string | null
          payment_method?: string | null
          plan_name?: string | null
          raw_excerpt?: string | null
          review_status?: string
          reviewed_at?: string | null
          sender_email?: string
          service_name?: string
          source_message_id?: string
          source_thread_id?: string | null
          subject?: string
          subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "detected_subscriptions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "connected_email_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "detected_subscriptions_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      email_sync_jobs: {
        Row: {
          account_id: string
          completed_at: string | null
          detections_created: number
          error_message: string | null
          id: string
          messages_scanned: number
          next_page_token: string | null
          started_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          completed_at?: string | null
          detections_created?: number
          error_message?: string | null
          id?: string
          messages_scanned?: number
          next_page_token?: string | null
          started_at?: string
          status?: string
          user_id: string
        }
        Update: {
          account_id?: string
          completed_at?: string | null
          detections_created?: number
          error_message?: string | null
          id?: string
          messages_scanned?: number
          next_page_token?: string | null
          started_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_sync_jobs_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "connected_email_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      merchant_checkout_sessions: {
        Row: {
          checkout_url: string | null
          completed_at: string | null
          created_at: string
          error_code: string | null
          error_message: string | null
          expires_at: string | null
          id: string
          idempotency_key: string
          integration_level: string
          merchant_integration_id: string | null
          metadata: NonNullable<Json>
          order_id: string
          provider_session_id: string | null
          provider_slug: string
          state: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          checkout_url?: string | null
          completed_at?: string | null
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          expires_at?: string | null
          id?: string
          idempotency_key: string
          integration_level: string
          merchant_integration_id?: string | null
          metadata?: NonNullable<Json>
          order_id: string
          provider_session_id?: string | null
          provider_slug: string
          state?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          checkout_url?: string | null
          completed_at?: string | null
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          expires_at?: string | null
          id?: string
          idempotency_key?: string
          integration_level?: string
          merchant_integration_id?: string | null
          metadata?: NonNullable<Json>
          order_id?: string
          provider_session_id?: string | null
          provider_slug?: string
          state?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "merchant_checkout_sessions_merchant_integration_id_fkey"
            columns: ["merchant_integration_id"]
            isOneToOne: false
            referencedRelation: "merchant_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "merchant_checkout_sessions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "subscription_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      merchant_integrations: {
        Row: {
          checkout_mode: string
          compliance_status: string
          created_at: string
          id: string
          integration_level: string
          integration_limitations: string[]
          last_verified_at: string
          management_portal_url: string | null
          merchant_name: string
          merchant_slug: string
          official_checkout_url: string | null
          pricing_source_label: string
          provider_id: string | null
          service_id: string | null
          supported_regions: string[]
          supports_hosted_links: boolean
          supports_management_link: boolean
          supports_official_api: boolean
          supports_partner_checkout: boolean
          supports_payment_verification: boolean
          supports_recurring_mandate: boolean
          supports_refund_status: boolean
          supports_subscription_sync: boolean
          supports_webhooks: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checkout_mode: string
          compliance_status?: string
          created_at?: string
          id?: string
          integration_level: string
          integration_limitations?: string[]
          last_verified_at?: string
          management_portal_url?: string | null
          merchant_name: string
          merchant_slug: string
          official_checkout_url?: string | null
          pricing_source_label?: string
          provider_id?: string | null
          service_id?: string | null
          supported_regions?: string[]
          supports_hosted_links?: boolean
          supports_management_link?: boolean
          supports_official_api?: boolean
          supports_partner_checkout?: boolean
          supports_payment_verification?: boolean
          supports_recurring_mandate?: boolean
          supports_refund_status?: boolean
          supports_subscription_sync?: boolean
          supports_webhooks?: boolean
          updated_at?: string
        }
        Update: {
          checkout_mode?: string
          compliance_status?: string
          created_at?: string
          id?: string
          integration_level?: string
          integration_limitations?: string[]
          last_verified_at?: string
          management_portal_url?: string | null
          merchant_name?: string
          merchant_slug?: string
          official_checkout_url?: string | null
          pricing_source_label?: string
          provider_id?: string | null
          service_id?: string | null
          supported_regions?: string[]
          supports_hosted_links?: boolean
          supports_management_link?: boolean
          supports_official_api?: boolean
          supports_partner_checkout?: boolean
          supports_payment_verification?: boolean
          supports_recurring_mandate?: boolean
          supports_refund_status?: boolean
          supports_subscription_sync?: boolean
          supports_webhooks?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "merchant_integrations_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "payment_providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "merchant_integrations_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: true
            referencedRelation: "subscription_services"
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
      payment_audit_logs: {
        Row: {
          actor: string
          created_at: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          new_status: string | null
          order_id: string | null
          previous_status: string | null
          session_id: string | null
          subscription_id: string | null
          summary: string
          transaction_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor: string
          created_at?: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          new_status?: string | null
          order_id?: string | null
          previous_status?: string | null
          session_id?: string | null
          subscription_id?: string | null
          summary: string
          transaction_id?: string | null
          user_id: string
        }
        Update: {
          actor?: string
          created_at?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          new_status?: string | null
          order_id?: string | null
          previous_status?: string | null
          session_id?: string | null
          subscription_id?: string | null
          summary?: string
          transaction_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_audit_logs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "subscription_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_audit_logs_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "merchant_checkout_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_audit_logs_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_audit_logs_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "payment_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_authorizations: {
        Row: {
          authorization_type: string
          authorized_at: string
          billing_interval: string | null
          consent_summary: string
          created_at: string
          currency: string
          failure_reason: string | null
          id: string
          mandate_reference: string | null
          mandate_status: string
          max_amount_cents: number | null
          merchant_integration_id: string | null
          next_payment_date: string | null
          payment_method_id: string | null
          provider: string
          revoked_at: string | null
          subscription_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          authorization_type: string
          authorized_at?: string
          billing_interval?: string | null
          consent_summary: string
          created_at?: string
          currency?: string
          failure_reason?: string | null
          id?: string
          mandate_reference?: string | null
          mandate_status?: string
          max_amount_cents?: number | null
          merchant_integration_id?: string | null
          next_payment_date?: string | null
          payment_method_id?: string | null
          provider?: string
          revoked_at?: string | null
          subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          authorization_type?: string
          authorized_at?: string
          billing_interval?: string | null
          consent_summary?: string
          created_at?: string
          currency?: string
          failure_reason?: string | null
          id?: string
          mandate_reference?: string | null
          mandate_status?: string
          max_amount_cents?: number | null
          merchant_integration_id?: string | null
          next_payment_date?: string | null
          payment_method_id?: string | null
          provider?: string
          revoked_at?: string | null
          subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_authorizations_merchant_integration_id_fkey"
            columns: ["merchant_integration_id"]
            isOneToOne: false
            referencedRelation: "merchant_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_authorizations_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "payment_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_authorizations_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_methods: {
        Row: {
          brand: string | null
          created_at: string
          id: string
          is_default: boolean
          label: string
          last4: string | null
          mandate_reference: string | null
          mandate_supported: boolean
          method_type: string
          provider: string
          updated_at: string
          upi_handle: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          created_at?: string
          id?: string
          is_default?: boolean
          label: string
          last4?: string | null
          mandate_reference?: string | null
          mandate_supported?: boolean
          method_type: string
          provider?: string
          updated_at?: string
          upi_handle?: string | null
          user_id: string
        }
        Update: {
          brand?: string | null
          created_at?: string
          id?: string
          is_default?: boolean
          label?: string
          last4?: string | null
          mandate_reference?: string | null
          mandate_supported?: boolean
          method_type?: string
          provider?: string
          updated_at?: string
          upi_handle?: string | null
          user_id?: string
        }
        Relationships: []
      }
      payment_providers: {
        Row: {
          compliance_notes: string | null
          created_at: string
          id: string
          is_active: boolean
          is_sandbox: boolean
          name: string
          provider_type: string
          regions: string[]
          slug: string
          supported_methods: string[]
          supports_recurring_mandates: boolean
          supports_refunds: boolean
          supports_webhooks: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          compliance_notes?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          is_sandbox?: boolean
          name: string
          provider_type: string
          regions?: string[]
          slug: string
          supported_methods?: string[]
          supports_recurring_mandates?: boolean
          supports_refunds?: boolean
          supports_webhooks?: boolean
          updated_at?: string
        }
        Update: {
          compliance_notes?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          is_sandbox?: boolean
          name?: string
          provider_type?: string
          regions?: string[]
          slug?: string
          supported_methods?: string[]
          supports_recurring_mandates?: boolean
          supports_refunds?: boolean
          supports_webhooks?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      payment_transactions: {
        Row: {
          amount_cents: number
          authorization_id: string | null
          created_at: string
          currency: string
          due_date: string | null
          failure_reason: string | null
          id: string
          idempotency_key: string
          mandate_authorized: boolean
          mandate_reference: string | null
          merchant_integration_id: string | null
          merchant_name: string | null
          notes: string | null
          order_id: string | null
          paid_at: string | null
          payment_method_id: string | null
          payment_method_snapshot: string | null
          plan_name: string | null
          provider: string
          provider_order_id: string | null
          provider_payment_id: string | null
          provider_signature_verified: boolean
          receipt_url: string | null
          refund_reference: string | null
          refund_status: string | null
          session_expires_at: string | null
          session_id: string | null
          status: string
          subscription_id: string | null
          updated_at: string
          user_id: string
          verification_source: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          authorization_id?: string | null
          created_at?: string
          currency?: string
          due_date?: string | null
          failure_reason?: string | null
          id?: string
          idempotency_key: string
          mandate_authorized?: boolean
          mandate_reference?: string | null
          merchant_integration_id?: string | null
          merchant_name?: string | null
          notes?: string | null
          order_id?: string | null
          paid_at?: string | null
          payment_method_id?: string | null
          payment_method_snapshot?: string | null
          plan_name?: string | null
          provider?: string
          provider_order_id?: string | null
          provider_payment_id?: string | null
          provider_signature_verified?: boolean
          receipt_url?: string | null
          refund_reference?: string | null
          refund_status?: string | null
          session_expires_at?: string | null
          session_id?: string | null
          status?: string
          subscription_id?: string | null
          updated_at?: string
          user_id: string
          verification_source?: string
        }
        Update: {
          amount_cents?: number
          authorization_id?: string | null
          created_at?: string
          currency?: string
          due_date?: string | null
          failure_reason?: string | null
          id?: string
          idempotency_key?: string
          mandate_authorized?: boolean
          mandate_reference?: string | null
          merchant_integration_id?: string | null
          merchant_name?: string | null
          notes?: string | null
          order_id?: string | null
          paid_at?: string | null
          payment_method_id?: string | null
          payment_method_snapshot?: string | null
          plan_name?: string | null
          provider?: string
          provider_order_id?: string | null
          provider_payment_id?: string | null
          provider_signature_verified?: boolean
          receipt_url?: string | null
          refund_reference?: string | null
          refund_status?: string | null
          session_expires_at?: string | null
          session_id?: string | null
          status?: string
          subscription_id?: string | null
          updated_at?: string
          user_id?: string
          verification_source?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_transactions_authorization_id_fkey"
            columns: ["authorization_id"]
            isOneToOne: false
            referencedRelation: "payment_authorizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_transactions_merchant_integration_id_fkey"
            columns: ["merchant_integration_id"]
            isOneToOne: false
            referencedRelation: "merchant_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_transactions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "subscription_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_transactions_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "payment_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_transactions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "merchant_checkout_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_transactions_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_webhook_events: {
        Row: {
          created_at: string
          event_id: string
          event_type: string
          id: string
          payload_summary: NonNullable<Json>
          processed_at: string
          provider: string
          signature_verified: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          event_type: string
          id?: string
          payload_summary?: NonNullable<Json>
          processed_at?: string
          provider: string
          signature_verified?: boolean
        }
        Update: {
          created_at?: string
          event_id?: string
          event_type?: string
          id?: string
          payload_summary?: NonNullable<Json>
          processed_at?: string
          provider?: string
          signature_verified?: boolean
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
      service_plans: {
        Row: {
          billing_cycle: string
          created_at: string
          currency: string
          features: string[]
          id: string
          is_active: boolean
          last_verified_at: string
          plan_description: string | null
          plan_name: string
          plan_slug: string
          price_cents: number
          pricing_unavailable: boolean
          region_code: string
          service_id: string
          source_label: string
          source_url: string
          supports_direct_checkout: boolean
          tier_rank: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          billing_cycle: string
          created_at?: string
          currency: string
          features?: string[]
          id?: string
          is_active?: boolean
          last_verified_at?: string
          plan_description?: string | null
          plan_name: string
          plan_slug: string
          price_cents: number
          pricing_unavailable?: boolean
          region_code?: string
          service_id: string
          source_label: string
          source_url: string
          supports_direct_checkout?: boolean
          tier_rank?: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          billing_cycle?: string
          created_at?: string
          currency?: string
          features?: string[]
          id?: string
          is_active?: boolean
          last_verified_at?: string
          plan_description?: string | null
          plan_name?: string
          plan_slug?: string
          price_cents?: number
          pricing_unavailable?: boolean
          region_code?: string
          service_id?: string
          source_label?: string
          source_url?: string
          supports_direct_checkout?: boolean
          tier_rank?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_plans_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "subscription_services"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_activity_logs: {
        Row: {
          created_at: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          source: string
          subscription_id: string | null
          summary: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          source?: string
          subscription_id?: string | null
          summary: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          source?: string
          subscription_id?: string | null
          summary?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_activity_logs_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_evidence: {
        Row: {
          confidence: string
          created_at: string
          detected_status: string
          evidence_summary: string
          id: string
          message_id: string | null
          metadata: NonNullable<Json>
          observed_at: string
          sender_email: string | null
          service_id: string | null
          source_type: string
          subject: string | null
          subscription_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confidence?: string
          created_at?: string
          detected_status: string
          evidence_summary: string
          id?: string
          message_id?: string | null
          metadata?: NonNullable<Json>
          observed_at?: string
          sender_email?: string | null
          service_id?: string | null
          source_type: string
          subject?: string | null
          subscription_id?: string | null
          user_id: string
        }
        Update: {
          confidence?: string
          created_at?: string
          detected_status?: string
          evidence_summary?: string
          id?: string
          message_id?: string | null
          metadata?: NonNullable<Json>
          observed_at?: string
          sender_email?: string | null
          service_id?: string | null
          source_type?: string
          subject?: string | null
          subscription_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_evidence_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "subscription_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_evidence_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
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
      subscription_import_requests: {
        Row: {
          created_at: string
          detected_status: string
          duplicate_subscription_id: string | null
          evidence_summary: string | null
          gmail_message_id: string | null
          id: string
          provider_integration_state: string
          purchase_availability: string
          request_status: string
          result_subscription_id: string | null
          selected_plan_id: string | null
          service_id: string | null
          service_name: string
          status_source: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detected_status?: string
          duplicate_subscription_id?: string | null
          evidence_summary?: string | null
          gmail_message_id?: string | null
          id?: string
          provider_integration_state?: string
          purchase_availability?: string
          request_status?: string
          result_subscription_id?: string | null
          selected_plan_id?: string | null
          service_id?: string | null
          service_name: string
          status_source?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          detected_status?: string
          duplicate_subscription_id?: string | null
          evidence_summary?: string | null
          gmail_message_id?: string | null
          id?: string
          provider_integration_state?: string
          purchase_availability?: string
          request_status?: string
          result_subscription_id?: string | null
          selected_plan_id?: string | null
          service_id?: string | null
          service_name?: string
          status_source?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_import_requests_duplicate_subscription_id_fkey"
            columns: ["duplicate_subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_import_requests_result_subscription_id_fkey"
            columns: ["result_subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_import_requests_selected_plan_id_fkey"
            columns: ["selected_plan_id"]
            isOneToOne: false
            referencedRelation: "service_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_import_requests_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "subscription_services"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_orders: {
        Row: {
          billing_cycle: string
          checkout_provider: string
          created_at: string
          currency: string
          expected_amount_cents: number
          explicit_confirmation_at: string | null
          fee_amount_cents: number
          id: string
          integration_level: string
          is_recurring: boolean
          merchant_integration_id: string | null
          merchant_name: string
          order_reference: string
          plan_id: string | null
          plan_name: string
          pricing_source: string
          pricing_verified_at: string | null
          renewal_terms_summary: string | null
          service_id: string | null
          status: string
          subscription_id: string | null
          tax_amount_cents: number
          total_amount_cents: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          billing_cycle: string
          checkout_provider: string
          created_at?: string
          currency?: string
          expected_amount_cents: number
          explicit_confirmation_at?: string | null
          fee_amount_cents?: number
          id?: string
          integration_level: string
          is_recurring?: boolean
          merchant_integration_id?: string | null
          merchant_name: string
          order_reference: string
          plan_id?: string | null
          plan_name: string
          pricing_source?: string
          pricing_verified_at?: string | null
          renewal_terms_summary?: string | null
          service_id?: string | null
          status?: string
          subscription_id?: string | null
          tax_amount_cents?: number
          total_amount_cents: number
          updated_at?: string
          user_id: string
        }
        Update: {
          billing_cycle?: string
          checkout_provider?: string
          created_at?: string
          currency?: string
          expected_amount_cents?: number
          explicit_confirmation_at?: string | null
          fee_amount_cents?: number
          id?: string
          integration_level?: string
          is_recurring?: boolean
          merchant_integration_id?: string | null
          merchant_name?: string
          order_reference?: string
          plan_id?: string | null
          plan_name?: string
          pricing_source?: string
          pricing_verified_at?: string | null
          renewal_terms_summary?: string | null
          service_id?: string | null
          status?: string
          subscription_id?: string | null
          tax_amount_cents?: number
          total_amount_cents?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_orders_merchant_integration_id_fkey"
            columns: ["merchant_integration_id"]
            isOneToOne: false
            referencedRelation: "merchant_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_orders_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "service_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_orders_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "subscription_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_orders_subscription_id_fkey"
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
      subscription_services: {
        Row: {
          billing_portal_url: string | null
          category: string
          created_at: string
          default_currency: string
          description: string | null
          id: string
          last_pricing_updated_at: string
          logo_domain: string
          logo_url: string | null
          name: string
          payment_integration_status: string
          purchase_availability: string
          slug: string
          supported_cycles: string[]
          supported_regions: string[]
          typical_monthly_cents: number | null
          user_id: string | null
          website_url: string
        }
        ComputedFields: never
        Insert: {
          billing_portal_url?: string | null
          category: string
          created_at?: string
          default_currency?: string
          description?: string | null
          id?: string
          last_pricing_updated_at?: string
          logo_domain: string
          logo_url?: string | null
          name: string
          payment_integration_status?: string
          purchase_availability?: string
          slug: string
          supported_cycles?: string[]
          supported_regions?: string[]
          typical_monthly_cents?: number | null
          user_id?: string | null
          website_url: string
        }
        Update: {
          billing_portal_url?: string | null
          category?: string
          created_at?: string
          default_currency?: string
          description?: string | null
          id?: string
          last_pricing_updated_at?: string
          logo_domain?: string
          logo_url?: string | null
          name?: string
          payment_integration_status?: string
          purchase_availability?: string
          slug?: string
          supported_cycles?: string[]
          supported_regions?: string[]
          typical_monthly_cents?: number | null
          user_id?: string | null
          website_url?: string
        }
        Relationships: []
      }
      subscription_sync_jobs: {
        Row: {
          completed_at: string | null
          conflicts_detected: number
          error_code: string | null
          error_summary: string | null
          failures_count: number
          id: string
          rate_limited_until: string | null
          services_checked: number
          started_at: string
          status: string
          statuses_updated: number
          trigger_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          conflicts_detected?: number
          error_code?: string | null
          error_summary?: string | null
          failures_count?: number
          id?: string
          rate_limited_until?: string | null
          services_checked?: number
          started_at?: string
          status?: string
          statuses_updated?: number
          trigger_type?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          conflicts_detected?: number
          error_code?: string | null
          error_summary?: string | null
          failures_count?: number
          id?: string
          rate_limited_until?: string | null
          services_checked?: number
          started_at?: string
          status?: string
          statuses_updated?: number
          trigger_type?: string
          user_id?: string
        }
        Relationships: []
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
          billing_day: number | null
          canceled_at: string | null
          category: string
          created_at: string
          currency: string
          evidence_status: string
          id: string
          integration_state: string
          last_evidence_checked_at: string | null
          logo_url: string | null
          name: string
          next_billing_date: string
          next_verification_at: string | null
          notes: string | null
          payment_integration_status: string
          payment_method: string | null
          plan_id: string | null
          plan_name: string | null
          receipt_storage_path: string | null
          reminder_days_before: number
          service_id: string | null
          source: string
          started_at: string | null
          status: string
          status_conflict_summary: string | null
          status_source: string
          trial_converts_to_paid: boolean
          trial_ends_at: string | null
          updated_at: string
          user_id: string
          vendor: string | null
          verification_confidence: string
          verification_confidence_score: number
          verification_error_code: string | null
          verification_error_message: string | null
          verification_evidence_ref: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          archived_at?: string | null
          auto_renew?: boolean
          billing_cycle?: string
          billing_day?: number | null
          canceled_at?: string | null
          category?: string
          created_at?: string
          currency?: string
          evidence_status?: string
          id?: string
          integration_state?: string
          last_evidence_checked_at?: string | null
          logo_url?: string | null
          name: string
          next_billing_date: string
          next_verification_at?: string | null
          notes?: string | null
          payment_integration_status?: string
          payment_method?: string | null
          plan_id?: string | null
          plan_name?: string | null
          receipt_storage_path?: string | null
          reminder_days_before?: number
          service_id?: string | null
          source?: string
          started_at?: string | null
          status?: string
          status_conflict_summary?: string | null
          status_source?: string
          trial_converts_to_paid?: boolean
          trial_ends_at?: string | null
          updated_at?: string
          user_id: string
          vendor?: string | null
          verification_confidence?: string
          verification_confidence_score?: number
          verification_error_code?: string | null
          verification_error_message?: string | null
          verification_evidence_ref?: string | null
          website_url?: string | null
        }
        Update: {
          amount_cents?: number
          archived_at?: string | null
          auto_renew?: boolean
          billing_cycle?: string
          billing_day?: number | null
          canceled_at?: string | null
          category?: string
          created_at?: string
          currency?: string
          evidence_status?: string
          id?: string
          integration_state?: string
          last_evidence_checked_at?: string | null
          logo_url?: string | null
          name?: string
          next_billing_date?: string
          next_verification_at?: string | null
          notes?: string | null
          payment_integration_status?: string
          payment_method?: string | null
          plan_id?: string | null
          plan_name?: string | null
          receipt_storage_path?: string | null
          reminder_days_before?: number
          service_id?: string | null
          source?: string
          started_at?: string | null
          status?: string
          status_conflict_summary?: string | null
          status_source?: string
          trial_converts_to_paid?: boolean
          trial_ends_at?: string | null
          updated_at?: string
          user_id?: string
          vendor?: string | null
          verification_confidence?: string
          verification_confidence_score?: number
          verification_error_code?: string | null
          verification_error_message?: string | null
          verification_evidence_ref?: string | null
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "service_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "subscription_services"
            referencedColumns: ["id"]
          },
        ]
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
      mark_outdated_verifications: {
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

