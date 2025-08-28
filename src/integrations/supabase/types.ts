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
    PostgrestVersion: "12.2.12 (cd3cf9e)"
  }
  public: {
    Tables: {
      accepted_jobs: {
        Row: {
          accepted_at: string
          agent_company: string | null
          agent_name: string
          assigned_installer: string | null
          available_job_id: string | null
          company_id: string | null
          completed_at: string | null
          coordinates: Json | null
          created_at: string
          deadline: string
          distance: number
          estimated_time: number
          hide_agent_info: boolean | null
          id: string
          installation_notes: string | null
          installer_payment_rate: number | null
          job_id: string
          order_type: string
          paid: boolean | null
          payment_amount: number
          payment_id: string | null
          priority: string
          property_address: string
          riders: Json | null
          scheduled_date: string | null
          sign_type: string
          signpostdash_fee: number | null
          special_instructions: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          accepted_at?: string
          agent_company?: string | null
          agent_name: string
          assigned_installer?: string | null
          available_job_id?: string | null
          company_id?: string | null
          completed_at?: string | null
          coordinates?: Json | null
          created_at?: string
          deadline: string
          distance: number
          estimated_time: number
          hide_agent_info?: boolean | null
          id?: string
          installation_notes?: string | null
          installer_payment_rate?: number | null
          job_id: string
          order_type: string
          paid?: boolean | null
          payment_amount: number
          payment_id?: string | null
          priority: string
          property_address: string
          riders?: Json | null
          scheduled_date?: string | null
          sign_type: string
          signpostdash_fee?: number | null
          special_instructions?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          accepted_at?: string
          agent_company?: string | null
          agent_name?: string
          assigned_installer?: string | null
          available_job_id?: string | null
          company_id?: string | null
          completed_at?: string | null
          coordinates?: Json | null
          created_at?: string
          deadline?: string
          distance?: number
          estimated_time?: number
          hide_agent_info?: boolean | null
          id?: string
          installation_notes?: string | null
          installer_payment_rate?: number | null
          job_id?: string
          order_type?: string
          paid?: boolean | null
          payment_amount?: number
          payment_id?: string | null
          priority?: string
          property_address?: string
          riders?: Json | null
          scheduled_date?: string | null
          sign_type?: string
          signpostdash_fee?: number | null
          special_instructions?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "accepted_jobs_assigned_installer_fkey"
            columns: ["assigned_installer"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "accepted_jobs_available_job_id_fkey"
            columns: ["available_job_id"]
            isOneToOne: false
            referencedRelation: "available_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accepted_jobs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accepted_jobs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      available_jobs: {
        Row: {
          agent_company: string | null
          agent_id: string
          agent_name: string
          coordinates: Json | null
          created_at: string
          deadline: string
          estimated_time: number
          id: string
          number_of_posts: number | null
          order_type: string
          original_installer_id: string | null
          payment_amount: number
          priority: string
          property_address: string
          riders: Json | null
          sign_placements: Json | null
          sign_type: string
          special_instructions: string | null
          status: string
          territory_zip_codes: string[] | null
          updated_at: string
        }
        Insert: {
          agent_company?: string | null
          agent_id: string
          agent_name: string
          coordinates?: Json | null
          created_at?: string
          deadline: string
          estimated_time?: number
          id?: string
          number_of_posts?: number | null
          order_type: string
          original_installer_id?: string | null
          payment_amount: number
          priority?: string
          property_address: string
          riders?: Json | null
          sign_placements?: Json | null
          sign_type: string
          special_instructions?: string | null
          status?: string
          territory_zip_codes?: string[] | null
          updated_at?: string
        }
        Update: {
          agent_company?: string | null
          agent_id?: string
          agent_name?: string
          coordinates?: Json | null
          created_at?: string
          deadline?: string
          estimated_time?: number
          id?: string
          number_of_posts?: number | null
          order_type?: string
          original_installer_id?: string | null
          payment_amount?: number
          priority?: string
          property_address?: string
          riders?: Json | null
          sign_placements?: Json | null
          sign_type?: string
          special_instructions?: string | null
          status?: string
          territory_zip_codes?: string[] | null
          updated_at?: string
        }
        Relationships: []
      }
      connect_accounts: {
        Row: {
          account_type: string | null
          created_at: string
          details_submitted: boolean | null
          id: string
          onboarding_status: string | null
          payouts_enabled: boolean | null
          stripe_account_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          account_type?: string | null
          created_at?: string
          details_submitted?: boolean | null
          id?: string
          onboarding_status?: string | null
          payouts_enabled?: boolean | null
          stripe_account_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_type?: string | null
          created_at?: string
          details_submitted?: boolean | null
          id?: string
          onboarding_status?: string | null
          payouts_enabled?: boolean | null
          stripe_account_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      installation_completions: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          installer_id: string
          installer_notes: string | null
          job_id: string
          photos: Json | null
          signpostdash_notes: string | null
          signpostdash_verified: boolean | null
          started_at: string
          updated_at: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          installer_id: string
          installer_notes?: string | null
          job_id: string
          photos?: Json | null
          signpostdash_notes?: string | null
          signpostdash_verified?: boolean | null
          started_at?: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          installer_id?: string
          installer_notes?: string | null
          job_id?: string
          photos?: Json | null
          signpostdash_notes?: string | null
          signpostdash_verified?: boolean | null
          started_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "installation_completions_installer_id_fkey"
            columns: ["installer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "installation_completions_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "accepted_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      installer_territories: {
        Row: {
          assigned_at: string
          created_at: string
          id: string
          installer_id: string
          is_primary: boolean | null
          territory_id: string
          updated_at: string
        }
        Insert: {
          assigned_at?: string
          created_at?: string
          id?: string
          installer_id: string
          is_primary?: boolean | null
          territory_id: string
          updated_at?: string
        }
        Update: {
          assigned_at?: string
          created_at?: string
          id?: string
          installer_id?: string
          is_primary?: boolean | null
          territory_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "installer_territories_territory_id_fkey"
            columns: ["territory_id"]
            isOneToOne: false
            referencedRelation: "territories"
            referencedColumns: ["id"]
          },
        ]
      }
      job_rate_schedules: {
        Row: {
          created_at: string
          created_by: string
          effective_from: string
          id: string
          installation_rate: number
          removal_rate: number
          updated_at: string
          urgent_installation_rate: number
          urgent_removal_rate: number
        }
        Insert: {
          created_at?: string
          created_by: string
          effective_from?: string
          id?: string
          installation_rate: number
          removal_rate: number
          updated_at?: string
          urgent_installation_rate?: number
          urgent_removal_rate?: number
        }
        Update: {
          created_at?: string
          created_by?: string
          effective_from?: string
          id?: string
          installation_rate?: number
          removal_rate?: number
          updated_at?: string
          urgent_installation_rate?: number
          urgent_removal_rate?: number
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          data: Json | null
          id: string
          message: string
          read: boolean
          reference_id: string | null
          reference_type: string | null
          title: string
          type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          data?: Json | null
          id?: string
          message: string
          read?: boolean
          reference_id?: string | null
          reference_type?: string | null
          title: string
          type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          data?: Json | null
          id?: string
          message?: string
          read?: boolean
          reference_id?: string | null
          reference_type?: string | null
          title?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      payouts: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          currency: string
          id: string
          installer_id: string
          status: string
          stripe_transfer_id: string | null
          updated_at: string
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          installer_id: string
          status?: string
          stripe_transfer_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          installer_id?: string
          status?: string
          stripe_transfer_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          city: string | null
          company: string | null
          contractor_id: string | null
          created_at: string
          id: string
          is_active: boolean | null
          license_info: Json | null
          name: string
          phone: string | null
          rate_per_job: number | null
          role: string
          service_territories: string[] | null
          tier: string | null
          updated_at: string
          user_id: string
          zip_code: string | null
        }
        Insert: {
          avatar_url?: string | null
          city?: string | null
          company?: string | null
          contractor_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          license_info?: Json | null
          name: string
          phone?: string | null
          rate_per_job?: number | null
          role: string
          service_territories?: string[] | null
          tier?: string | null
          updated_at?: string
          user_id: string
          zip_code?: string | null
        }
        Update: {
          avatar_url?: string | null
          city?: string | null
          company?: string | null
          contractor_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          license_info?: Json | null
          name?: string
          phone?: string | null
          rate_per_job?: number | null
          role?: string
          service_territories?: string[] | null
          tier?: string | null
          updated_at?: string
          user_id?: string
          zip_code?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth_key: string
          created_at: string
          endpoint: string
          id: string
          p256dh_key: string
          updated_at: string
          user_id: string
        }
        Insert: {
          auth_key: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auth_key?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      stripe_customers: {
        Row: {
          created_at: string
          email: string | null
          id: string
          stripe_customer_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          stripe_customer_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          stripe_customer_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      subscription_records: {
        Row: {
          agent_id: string
          created_at: string
          current_period_end: string | null
          id: string
          price_id: string | null
          status: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
        }
        Insert: {
          agent_id: string
          created_at?: string
          current_period_end?: string | null
          id?: string
          price_id?: string | null
          status?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          agent_id?: string
          created_at?: string
          current_period_end?: string | null
          id?: string
          price_id?: string | null
          status?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_records_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      territories: {
        Row: {
          boundary_confidence: string | null
          boundary_fetch_date: string | null
          boundary_source: string | null
          coordinates: Json | null
          county_fips: string | null
          county_name: string | null
          coverage_area: Json | null
          created_at: string
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          parent_territory_id: string | null
          state_code: string | null
          territory_type: string | null
          updated_at: string
          zip_codes: string[] | null
        }
        Insert: {
          boundary_confidence?: string | null
          boundary_fetch_date?: string | null
          boundary_source?: string | null
          coordinates?: Json | null
          county_fips?: string | null
          county_name?: string | null
          coverage_area?: Json | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          parent_territory_id?: string | null
          state_code?: string | null
          territory_type?: string | null
          updated_at?: string
          zip_codes?: string[] | null
        }
        Update: {
          boundary_confidence?: string | null
          boundary_fetch_date?: string | null
          boundary_source?: string | null
          coordinates?: Json | null
          county_fips?: string | null
          county_name?: string | null
          coverage_area?: Json | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          parent_territory_id?: string | null
          state_code?: string | null
          territory_type?: string | null
          updated_at?: string
          zip_codes?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "territories_parent_territory_id_fkey"
            columns: ["parent_territory_id"]
            isOneToOne: false
            referencedRelation: "territories"
            referencedColumns: ["id"]
          },
        ]
      }
      transaction_ledger: {
        Row: {
          amount: number
          counterparty_user_id: string | null
          created_at: string
          currency: string
          description: string | null
          direction: string
          id: string
          reference_id: string | null
          reference_type: string | null
          type: string
          user_id: string
        }
        Insert: {
          amount: number
          counterparty_user_id?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          direction: string
          id?: string
          reference_id?: string | null
          reference_type?: string | null
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          counterparty_user_id?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          direction?: string
          id?: string
          reference_id?: string | null
          reference_type?: string | null
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      us_counties: {
        Row: {
          coordinates: Json | null
          county_name: string
          created_at: string
          fips_code: string
          id: string
          population: number | null
          state_code: string
          state_name: string
          updated_at: string
        }
        Insert: {
          coordinates?: Json | null
          county_name: string
          created_at?: string
          fips_code: string
          id?: string
          population?: number | null
          state_code: string
          state_name: string
          updated_at?: string
        }
        Update: {
          coordinates?: Json | null
          county_name?: string
          created_at?: string
          fips_code?: string
          id?: string
          population?: number | null
          state_code?: string
          state_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      zip_code_quadrants: {
        Row: {
          coordinates: Json | null
          county_fips: string
          created_at: string
          id: string
          quadrant: string
          updated_at: string
          zip_code: string
        }
        Insert: {
          coordinates?: Json | null
          county_fips: string
          created_at?: string
          id?: string
          quadrant: string
          updated_at?: string
          zip_code: string
        }
        Update: {
          coordinates?: Json | null
          county_fips?: string
          created_at?: string
          id?: string
          quadrant?: string
          updated_at?: string
          zip_code?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_assign_installer_territory: {
        Args: {
          p_installer_id: string
          p_is_primary?: boolean
          p_territory_id: string
        }
        Returns: string
      }
      admin_delete_installer: {
        Args: { p_installer_id: string }
        Returns: boolean
      }
      admin_remove_installer_territory: {
        Args: { p_installer_id: string; p_territory_id: string }
        Returns: boolean
      }
      admin_update_installer: {
        Args: { p_installer_id: string; p_is_active?: boolean; p_tier?: string }
        Returns: boolean
      }
      admin_update_installer_rate: {
        Args: { p_installer_id: string; p_rate: number }
        Returns: boolean
      }
      assign_zip_to_quadrant: {
        Args: {
          county_lat: number
          county_lng: number
          zip_lat: number
          zip_lng: number
        }
        Returns: string
      }
      auto_reschedule_missed_jobs: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      can_installer_claim_job: {
        Args: { installer_user_id: string; job_id: string }
        Returns: boolean
      }
      clean_expired_boundaries: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      create_notification: {
        Args: {
          p_data?: Json
          p_message: string
          p_reference_id?: string
          p_reference_type?: string
          p_title: string
          p_type: string
          p_user_id: string
        }
        Returns: string
      }
      get_active_premium_agents_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_admin_overview_stats: {
        Args: { monthly_price?: number }
        Returns: {
          active_premium_agents: number
          monthly_balance: number
          monthly_jobs_revenue: number
          monthly_subscription_revenue: number
          total_balance: number
          total_jobs_revenue: number
          total_subscription_revenue: number
        }[]
      }
      get_all_installer_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          current_overdue_count: number
          installer_company: string
          installer_id: string
          installer_name: string
          performance_percentage: number
          total_pending_count: number
        }[]
      }
      get_boundary_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          confidence: string
          count: number
          latest_fetch: string
          source: string
        }[]
      }
      get_current_job_rates: {
        Args: Record<PropertyKey, never>
        Returns: {
          installation_rate: number
          removal_rate: number
          urgent_installation_rate: number
          urgent_removal_rate: number
        }[]
      }
      get_current_user_role: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_hours_since_assignment: {
        Args: { assignment_time: string }
        Returns: number
      }
      get_installer_available_jobs: {
        Args: { installer_user_id: string; min_payment?: number }
        Returns: {
          agent_company: string
          agent_name: string
          coordinates: Json
          created_at: string
          deadline: string
          estimated_time: number
          id: string
          number_of_posts: number
          order_type: string
          payment_amount: number
          priority: string
          property_address: string
          riders: Json
          sign_placements: Json
          sign_type: string
          special_instructions: string
          territory_zip_codes: string[]
          updated_at: string
        }[]
      }
      get_installer_dashboard_stats: {
        Args: { installer_user_id: string }
        Returns: {
          todays_jobs: number
          total_distance: number
          total_jobs_this_month: number
          upcoming_jobs: number
          weekly_earnings: number
        }[]
      }
      get_installer_overall_performance: {
        Args: { installer_user_id: string }
        Returns: {
          overall_score: number
          reliability_index: number
          response_time_score: number
          territory_coverage: number
          trend_direction: string
        }[]
      }
      get_installer_performance_metrics: {
        Args: { installer_user_id: string }
        Returns: {
          average_scheduling_time_minutes: number
          current_overdue_count: number
          jobs_scheduled_within_5min: number
          performance_percentage: number
          total_jobs: number
        }[]
      }
      get_installer_reliability_index: {
        Args: { installer_user_id: string }
        Returns: number
      }
      get_installer_response_time_score: {
        Args: { installer_user_id: string }
        Returns: number
      }
      get_installer_territory_coverage: {
        Args: { installer_user_id: string }
        Returns: number
      }
      get_installer_tier_suggestions: {
        Args: Record<PropertyKey, never>
        Returns: {
          current_overdue_count: number
          current_tier: string
          installer_id: string
          installer_name: string
          performance_percentage: number
          reason: string
          suggested_tier: string
          total_jobs: number
        }[]
      }
      get_jobs_net_revenue: {
        Args: { for_current_month?: boolean }
        Returns: number
      }
      get_original_installer_for_property: {
        Args: { p_property_address: string; p_sign_type: string }
        Returns: string
      }
      get_overdue_unscheduled_jobs: {
        Args: { installer_user_id: string }
        Returns: {
          accepted_at: string
          job_id: string
          minutes_since_assignment: number
          priority: string
          property_address: string
          sign_type: string
        }[]
      }
      get_subscription_revenue: {
        Args: { for_current_month?: boolean; monthly_price?: number }
        Returns: number
      }
      get_user_notifications: {
        Args: { p_limit?: number; p_user_id: string }
        Returns: {
          created_at: string
          data: Json
          id: string
          message: string
          read: boolean
          reference_id: string
          reference_type: string
          title: string
          type: string
          unread_count: number
        }[]
      }
      installer_assign_own_territory: {
        Args: { p_is_primary?: boolean; p_territory_id: string }
        Returns: string
      }
      installer_manage_custom_territory: {
        Args: { p_county_fips: string; p_zip_codes: string[] }
        Returns: string
      }
      installer_remove_own_territory: {
        Args: { p_territory_id: string }
        Returns: boolean
      }
      is_installer: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      mark_all_notifications_read: {
        Args: { p_user_id: string }
        Returns: boolean
      }
      mark_notification_read: {
        Args: { p_notification_id: string; p_user_id: string }
        Returns: boolean
      }
      territory_has_premium_installers: {
        Args: { p_territory_zip_codes: string[] }
        Returns: boolean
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
