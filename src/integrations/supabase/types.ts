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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      ab_tests: {
        Row: {
          asset_type: Database["public"]["Enums"]["ab_asset"]
          clicks_a: number
          clicks_b: number
          created_at: string
          engaged_a: number
          engaged_b: number
          game_id: string
          id: string
          impressions_a: number
          impressions_b: number
          name: string
          status: string
          test_number: number
          updated_at: string
          user_id: string
          variant_a: string
          variant_b: string
        }
        ComputedFields: never
        Insert: {
          asset_type?: Database["public"]["Enums"]["ab_asset"]
          clicks_a?: number
          clicks_b?: number
          created_at?: string
          engaged_a?: number
          engaged_b?: number
          game_id: string
          id?: string
          impressions_a?: number
          impressions_b?: number
          name: string
          status?: string
          test_number?: never
          updated_at?: string
          user_id: string
          variant_a: string
          variant_b: string
        }
        Update: {
          asset_type?: Database["public"]["Enums"]["ab_asset"]
          clicks_a?: number
          clicks_b?: number
          created_at?: string
          engaged_a?: number
          engaged_b?: number
          game_id?: string
          id?: string
          impressions_a?: number
          impressions_b?: number
          name?: string
          status?: string
          test_number?: never
          updated_at?: string
          user_id?: string
          variant_a?: string
          variant_b?: string
        }
        Relationships: [
          {
            foreignKeyName: "ab_tests_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      api_account_blocks: {
        Row: {
          created_at: string
          reason: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          reason?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          reason?: string | null
          user_id?: string
        }
        Relationships: []
      }
      api_keys: {
        Row: {
          created_at: string
          delay_ms: number
          id: string
          key_hash: string
          last_used_at: string | null
          minute_start: string
          minute_used: number
          monthly_quota: number
          name: string
          period: string
          prefix: string
          rate_per_minute: number
          revoked_at: string | null
          scopes: string[]
          suspended: boolean
          used: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delay_ms?: number
          id?: string
          key_hash: string
          last_used_at?: string | null
          minute_start?: string
          minute_used?: number
          monthly_quota?: number
          name: string
          period?: string
          prefix: string
          rate_per_minute?: number
          revoked_at?: string | null
          scopes?: string[]
          suspended?: boolean
          used?: number
          user_id: string
        }
        Update: {
          created_at?: string
          delay_ms?: number
          id?: string
          key_hash?: string
          last_used_at?: string | null
          minute_start?: string
          minute_used?: number
          monthly_quota?: number
          name?: string
          period?: string
          prefix?: string
          rate_per_minute?: number
          revoked_at?: string | null
          scopes?: string[]
          suspended?: boolean
          used?: number
          user_id?: string
        }
        Relationships: []
      }
      api_monthly_usage: {
        Row: {
          period: string
          used: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          period: string
          used?: number
          user_id: string
        }
        Update: {
          period?: string
          used?: number
          user_id?: string
        }
        Relationships: []
      }
      api_queue: {
        Row: {
          acquired_at: string | null
          enqueued_at: string
          key_id: string
          seq: number
          ticket: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acquired_at?: string | null
          enqueued_at?: string
          key_id: string
          seq?: never
          ticket: string
          user_id: string
        }
        Update: {
          acquired_at?: string | null
          enqueued_at?: string
          key_id?: string
          seq?: never
          ticket?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_queue_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      api_requests: {
        Row: {
          bytes: number
          created_at: string
          endpoint: string
          id: number
          key_id: string
          ms: number
          status: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bytes?: number
          created_at?: string
          endpoint: string
          id?: never
          key_id: string
          ms?: number
          status: number
          user_id: string
        }
        Update: {
          bytes?: number
          created_at?: string
          endpoint?: string
          id?: never
          key_id?: string
          ms?: number
          status?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_requests_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      api_subscriptions: {
        Row: {
          created_at: string
          current_period_end: string
          current_period_start: string
          plan: string
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_period_end?: string
          current_period_start?: string
          plan?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_period_end?: string
          current_period_start?: string
          plan?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      change_logs: {
        Row: {
          action: string
          changed_by: string | null
          changes: Json | null
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          changed_by?: string | null
          changes?: Json | null
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          reason?: string | null
        }
        Update: {
          action?: string
          changed_by?: string | null
          changes?: Json | null
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "change_logs_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      creative_request_events: {
        Row: {
          actor_id: string | null
          created_at: string
          id: string
          message: string | null
          request_id: string
          status: Database["public"]["Enums"]["creative_status"] | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: string
          message?: string | null
          request_id: string
          status?: Database["public"]["Enums"]["creative_status"] | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: string
          message?: string | null
          request_id?: string
          status?: Database["public"]["Enums"]["creative_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "creative_request_events_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "creative_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      creative_requests: {
        Row: {
          assigned_to: string | null
          brief: NonNullable<Json>
          created_at: string
          deliverable_url: string | null
          expected_delivery: string | null
          game_id: string
          id: string
          kind: Database["public"]["Enums"]["creative_kind"]
          preferred_date: string | null
          request_number: number
          revision_note: string | null
          staff_message: string | null
          status: Database["public"]["Enums"]["creative_status"]
          tier_at_submit: Database["public"]["Enums"]["plan_tier"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          brief?: NonNullable<Json>
          created_at?: string
          deliverable_url?: string | null
          expected_delivery?: string | null
          game_id: string
          id?: string
          kind: Database["public"]["Enums"]["creative_kind"]
          preferred_date?: string | null
          request_number?: number
          revision_note?: string | null
          staff_message?: string | null
          status?: Database["public"]["Enums"]["creative_status"]
          tier_at_submit: Database["public"]["Enums"]["plan_tier"]
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_to?: string | null
          brief?: NonNullable<Json>
          created_at?: string
          deliverable_url?: string | null
          expected_delivery?: string | null
          game_id?: string
          id?: string
          kind?: Database["public"]["Enums"]["creative_kind"]
          preferred_date?: string | null
          request_number?: number
          revision_note?: string | null
          staff_message?: string | null
          status?: Database["public"]["Enums"]["creative_status"]
          tier_at_submit?: Database["public"]["Enums"]["plan_tier"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creative_requests_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      game_metric_snapshots: {
        Row: {
          avg_session_seconds: number | null
          captured_at: string
          ccu: number | null
          d1_retention: number | null
          d30_retention: number | null
          d7_retention: number | null
          dislikes: number | null
          favorites: number | null
          game_id: string
          id: string
          is_public_metric: boolean
          likes: number | null
          new_players: number | null
          paying_users: number | null
          purchases: number | null
          returning_players: number | null
          revenue: number | null
          source: string
          visits: number | null
        }
        ComputedFields: never
        Insert: {
          avg_session_seconds?: number | null
          captured_at?: string
          ccu?: number | null
          d1_retention?: number | null
          d30_retention?: number | null
          d7_retention?: number | null
          dislikes?: number | null
          favorites?: number | null
          game_id: string
          id?: string
          is_public_metric?: boolean
          likes?: number | null
          new_players?: number | null
          paying_users?: number | null
          purchases?: number | null
          returning_players?: number | null
          revenue?: number | null
          source: string
          visits?: number | null
        }
        Update: {
          avg_session_seconds?: number | null
          captured_at?: string
          ccu?: number | null
          d1_retention?: number | null
          d30_retention?: number | null
          d7_retention?: number | null
          dislikes?: number | null
          favorites?: number | null
          game_id?: string
          id?: string
          is_public_metric?: boolean
          likes?: number | null
          new_players?: number | null
          paying_users?: number | null
          purchases?: number | null
          returning_players?: number | null
          revenue?: number | null
          source?: string
          visits?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "game_metric_snapshots_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      game_review_submissions: {
        Row: {
          contact_email: string
          context: string | null
          created_at: string
          game_stage: string
          game_url: string
          id: string
          primary_goal: string
          studio_name: string
        }
        ComputedFields: never
        Insert: {
          contact_email: string
          context?: string | null
          created_at?: string
          game_stage: string
          game_url: string
          id?: string
          primary_goal: string
          studio_name: string
        }
        Update: {
          contact_email?: string
          context?: string | null
          created_at?: string
          game_stage?: string
          game_url?: string
          id?: string
          primary_goal?: string
          studio_name?: string
        }
        Relationships: []
      }
      games: {
        Row: {
          created_at: string
          creator_id: string
          description: string | null
          external_game_id: string
          genre: string
          id: string
          is_public: boolean
          metadata: NonNullable<Json>
          name: string
          platform: Database["public"]["Enums"]["game_platform"]
          thumbnail_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          description?: string | null
          external_game_id: string
          genre?: string
          id?: string
          is_public?: boolean
          metadata?: NonNullable<Json>
          name: string
          platform?: Database["public"]["Enums"]["game_platform"]
          thumbnail_url?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          description?: string | null
          external_game_id?: string
          genre?: string
          id?: string
          is_public?: boolean
          metadata?: NonNullable<Json>
          name?: string
          platform?: Database["public"]["Enums"]["game_platform"]
          thumbnail_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      internal_job_keys: {
        Row: {
          created_at: string
          name: string
          secret: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          name: string
          secret?: string
        }
        Update: {
          created_at?: string
          name?: string
          secret?: string
        }
        Relationships: []
      }
      job_applications: {
        Row: {
          applicant_name: string
          contact_email: string
          created_at: string
          id: string
          note: string
          profile_url: string
          role_slug: string
        }
        ComputedFields: never
        Insert: {
          applicant_name: string
          contact_email: string
          created_at?: string
          id?: string
          note: string
          profile_url: string
          role_slug: string
        }
        Update: {
          applicant_name?: string
          contact_email?: string
          created_at?: string
          id?: string
          note?: string
          profile_url?: string
          role_slug?: string
        }
        Relationships: []
      }
      marketplace_listings: {
        Row: {
          category: string
          compatibility: Database["public"]["Enums"]["platform_compat"]
          contact_url: string | null
          created_at: string
          description: string
          game_id: string | null
          id: string
          image_url: string | null
          is_active: boolean
          price_usd: number
          seller_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          compatibility?: Database["public"]["Enums"]["platform_compat"]
          contact_url?: string | null
          created_at?: string
          description: string
          game_id?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          price_usd?: number
          seller_id: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          compatibility?: Database["public"]["Enums"]["platform_compat"]
          contact_url?: string | null
          created_at?: string
          description?: string
          game_id?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          price_usd?: number
          seller_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_listings_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          display_name: string
          id: string
          is_public: boolean
          services: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string
          id: string
          is_public?: boolean
          services?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string
          id?: string
          is_public?: boolean
          services?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      rbx_snapshots: {
        Row: {
          captured_at: string
          down_votes: number
          favorites: number
          id: number
          playing: number
          universe_id: number
          up_votes: number
          visits: number
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          down_votes?: number
          favorites?: number
          id?: number
          playing?: number
          universe_id: number
          up_votes?: number
          visits?: number
        }
        Update: {
          captured_at?: string
          down_votes?: number
          favorites?: number
          id?: number
          playing?: number
          universe_id?: number
          up_votes?: number
          visits?: number
        }
        Relationships: [
          {
            foreignKeyName: "rbx_snapshots_universe_id_fkey"
            columns: ["universe_id"]
            isOneToOne: false
            referencedRelation: "rbx_universes"
            referencedColumns: ["universe_id"]
          },
        ]
      }
      rbx_universes: {
        Row: {
          created_at_rbx: string | null
          creator_name: string | null
          first_seen: string
          genre: string | null
          icon_url: string | null
          last_polled: string
          max_players: number | null
          name: string
          price: number | null
          root_place_id: number | null
          thumb_url: string | null
          universe_id: number
          updated_at_rbx: string | null
        }
        ComputedFields: never
        Insert: {
          created_at_rbx?: string | null
          creator_name?: string | null
          first_seen?: string
          genre?: string | null
          icon_url?: string | null
          last_polled?: string
          max_players?: number | null
          name: string
          price?: number | null
          root_place_id?: number | null
          thumb_url?: string | null
          universe_id: number
          updated_at_rbx?: string | null
        }
        Update: {
          created_at_rbx?: string | null
          creator_name?: string | null
          first_seen?: string
          genre?: string | null
          icon_url?: string | null
          last_polled?: string
          max_players?: number | null
          name?: string
          price?: number | null
          root_place_id?: number | null
          thumb_url?: string | null
          universe_id?: number
          updated_at_rbx?: string | null
        }
        Relationships: []
      }
      studio_alert_state: {
        Row: {
          game_id: string
          last_ccu_alert_at: string | null
          last_content_alert_at: string | null
          last_description: string | null
          last_icon_url: string | null
          last_peak_alert_at: string | null
          last_playing: number
          peak_playing: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          game_id: string
          last_ccu_alert_at?: string | null
          last_content_alert_at?: string | null
          last_description?: string | null
          last_icon_url?: string | null
          last_peak_alert_at?: string | null
          last_playing: number
          peak_playing: number
          updated_at?: string
        }
        Update: {
          game_id?: string
          last_ccu_alert_at?: string | null
          last_content_alert_at?: string | null
          last_description?: string | null
          last_icon_url?: string | null
          last_peak_alert_at?: string | null
          last_playing?: number
          peak_playing?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "studio_alert_state_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: true
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_webhook_config: {
        Row: {
          created_at: string
          id: boolean
          secret: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: boolean
          secret: string
        }
        Update: {
          created_at?: string
          id?: boolean
          secret?: string
        }
        Relationships: []
      }
      studio_webhook_deliveries: {
        Row: {
          created_at: string
          id: number
          kind: string
          status: number
          webhook_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          kind: string
          status: number
          webhook_id: string
        }
        Update: {
          created_at?: string
          id?: never
          kind?: string
          status?: number
          webhook_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "studio_webhook_deliveries_webhook_id_fkey"
            columns: ["webhook_id"]
            isOneToOne: false
            referencedRelation: "studio_webhooks"
            referencedColumns: ["id"]
          },
        ]
      }
      studio_webhooks: {
        Row: {
          created_at: string
          deliveries: number
          enabled: boolean
          failures: number
          game_id: string
          id: string
          last_delivered_at: string | null
          last_error: string | null
          last_status: number | null
          updated_at: string
          url_ciphertext: string
          url_mask: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deliveries?: number
          enabled?: boolean
          failures?: number
          game_id: string
          id?: string
          last_delivered_at?: string | null
          last_error?: string | null
          last_status?: number | null
          updated_at?: string
          url_ciphertext: string
          url_mask: string
          user_id: string
        }
        Update: {
          created_at?: string
          deliveries?: number
          enabled?: boolean
          failures?: number
          game_id?: string
          id?: string
          last_delivered_at?: string | null
          last_error?: string | null
          last_status?: number | null
          updated_at?: string
          url_ciphertext?: string
          url_mask?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "studio_webhooks_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          created_at: string
          current_period_end: string
          current_period_start: string
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          tier: Database["public"]["Enums"]["plan_tier"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_period_end?: string
          current_period_start?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          tier?: Database["public"]["Enums"]["plan_tier"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_period_end?: string
          current_period_start?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          tier?: Database["public"]["Enums"]["plan_tier"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      talent_applications: {
        Row: {
          applicant_id: string
          created_at: string
          id: string
          job_id: string
          message: string
          portfolio_url: string | null
          profile_snapshot: NonNullable<Json>
          rate: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          applicant_id: string
          created_at?: string
          id?: string
          job_id: string
          message: string
          portfolio_url?: string | null
          profile_snapshot?: NonNullable<Json>
          rate?: string | null
          status?: string
        }
        Update: {
          applicant_id?: string
          created_at?: string
          id?: string
          job_id?: string
          message?: string
          portfolio_url?: string | null
          profile_snapshot?: NonNullable<Json>
          rate?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "talent_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_jobs: {
        Row: {
          budget: string | null
          closed_at: string | null
          created_at: string
          description: string
          id: string
          minimum_budget: number
          owner_id: string
          payment_method: string
          role: string
          status: string
          studio_name: string
          title: string
          tools: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          budget?: string | null
          closed_at?: string | null
          created_at?: string
          description: string
          id?: string
          minimum_budget?: number
          owner_id: string
          payment_method?: string
          role: string
          status?: string
          studio_name: string
          title: string
          tools?: string[]
          updated_at?: string
        }
        Update: {
          budget?: string | null
          closed_at?: string | null
          created_at?: string
          description?: string
          id?: string
          minimum_budget?: number
          owner_id?: string
          payment_method?: string
          role?: string
          status?: string
          studio_name?: string
          title?: string
          tools?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      talent_portfolio_items: {
        Row: {
          created_at: string
          description: string | null
          external_url: string | null
          id: string
          kind: string
          media_path: string | null
          position: number
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          external_url?: string | null
          id?: string
          kind: string
          media_path?: string | null
          position?: number
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          external_url?: string | null
          id?: string
          kind?: string
          media_path?: string | null
          position?: number
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      talent_profiles: {
        Row: {
          availability: string
          available: boolean
          contact_method: string | null
          contact_value: string | null
          headline: string
          portfolio_url: string | null
          rate: string | null
          roblox_user_id: number | null
          roblox_username: string | null
          skills: string[]
          tools: string[]
          updated_at: string
          user_id: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          availability?: string
          available?: boolean
          contact_method?: string | null
          contact_value?: string | null
          headline: string
          portfolio_url?: string | null
          rate?: string | null
          roblox_user_id?: number | null
          roblox_username?: string | null
          skills?: string[]
          tools?: string[]
          updated_at?: string
          user_id: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          availability?: string
          available?: boolean
          contact_method?: string | null
          contact_value?: string | null
          headline?: string
          portfolio_url?: string | null
          rate?: string | null
          roblox_user_id?: number | null
          roblox_username?: string | null
          skills?: string[]
          tools?: string[]
          updated_at?: string
          user_id?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "talent_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_reviews: {
        Row: {
          comment: string
          communication: number
          created_at: string
          id: string
          job_id: string
          pays_on_time: boolean
          rating: number
          reviewer_id: string
          studio_id: string
        }
        ComputedFields: never
        Insert: {
          comment: string
          communication: number
          created_at?: string
          id?: string
          job_id: string
          pays_on_time: boolean
          rating: number
          reviewer_id: string
          studio_id: string
        }
        Update: {
          comment?: string
          communication?: number
          created_at?: string
          id?: string
          job_id?: string
          pays_on_time?: boolean
          rating?: number
          reviewer_id?: string
          studio_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_reviews_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "talent_jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      task_dependencies: {
        Row: {
          created_at: string
          depends_on: string
          id: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          depends_on: string
          id?: string
          task_id: string
        }
        Update: {
          created_at?: string
          depends_on?: string
          id?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_dependencies_depends_on_fkey"
            columns: ["depends_on"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_dependencies_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_notes: {
        Row: {
          author_id: string | null
          content: string
          created_at: string
          id: string
          note_type: string | null
          task_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          content: string
          created_at?: string
          id?: string
          note_type?: string | null
          task_id: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          content?: string
          created_at?: string
          id?: string
          note_type?: string | null
          task_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_notes_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_notes_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assigned_to: string | null
          common_mistakes: string | null
          created_at: string
          created_by: string | null
          deadline: string | null
          description: string | null
          difficulty: string | null
          id: string
          priority: Database["public"]["Enums"]["task_priority"]
          role_category: string | null
          status: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at: string
          why_it_matters: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          common_mistakes?: string | null
          created_at?: string
          created_by?: string | null
          deadline?: string | null
          description?: string | null
          difficulty?: string | null
          id?: string
          priority?: Database["public"]["Enums"]["task_priority"]
          role_category?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at?: string
          why_it_matters?: string | null
        }
        Update: {
          assigned_to?: string | null
          common_mistakes?: string | null
          created_at?: string
          created_by?: string | null
          deadline?: string | null
          description?: string | null
          difficulty?: string | null
          id?: string
          priority?: Database["public"]["Enums"]["task_priority"]
          role_category?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          title?: string
          updated_at?: string
          why_it_matters?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          created_at: string
          id: string
          role: string | null
          user_id: string | null
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: string | null
          user_id?: string | null
          username: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string | null
          user_id?: string | null
          username?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wiki_pages: {
        Row: {
          category: string | null
          content: string
          created_at: string
          created_by: string | null
          id: string
          slug: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          slug: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          category?: string | null
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          slug?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wiki_pages_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wiki_pages_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      public_game_metrics: {
        Row: {
          captured_at: string | null
          ccu: number | null
          dislikes: number | null
          favorites: number | null
          game_id: string | null
          likes: number | null
          visits: number | null
        }
        ComputedFields: never
        Insert: {
          captured_at?: string | null
          ccu?: number | null
          dislikes?: number | null
          favorites?: number | null
          game_id?: string | null
          likes?: number | null
          visits?: number | null
        }
        Update: {
          captured_at?: string | null
          ccu?: number | null
          dislikes?: number | null
          favorites?: number | null
          game_id?: string | null
          likes?: number | null
          visits?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "game_metric_snapshots_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      _lookup_allowed: { Args: { _target: string }; Returns: boolean }
      api_active_plan: { Args: { _user: string }; Returns: string }
      api_admin_metrics: { Args: Record<PropertyKey, never>; Returns: Json }
      api_consume: {
        Args: { _hash: string }
        Returns: {
          key_id: string
          outcome: string
          owner: string
          quota: number
          scopes: string[]
          used: number
        }[]
      }
      api_consume_v2: {
        Args: { _hash: string }
        Returns: {
          delay_ms: number
          key_id: string
          outcome: string
          owner: string
          plan: string
          quota: number
          scopes: string[]
          used: number
        }[]
      }
      api_queue_enter: {
        Args: { _key: string; _ticket: string }
        Returns: string
      }
      can_manage_team: { Args: { _user_id: string }; Returns: boolean }
      credit_allowance: {
        Args: {
          _kind: Database["public"]["Enums"]["creative_kind"]
          _tier: Database["public"]["Enums"]["plan_tier"]
        }
        Returns: number
      }
      credit_window_start: { Args: { _uid: string }; Returns: string }
      effective_tier: {
        Args: { _uid: string }
        Returns: Database["public"]["Enums"]["plan_tier"]
      }
      evaluate_studio_alerts: {
        Args: {
          _description: string
          _icon_url: string
          _playing: number
          _universe_id: number
        }
        Returns: {
          destination: string
          events: string[]
          game_name: string
          webhook_id: string
        }[]
      }
      get_credit_usage: {
        Args: Record<PropertyKey, never>
        Returns: {
          allowance: number
          kind: Database["public"]["Enums"]["creative_kind"]
          used: number
          window_start: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_tier: {
        Args: { _min: Database["public"]["Enums"]["plan_tier"]; _uid: string }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      list_studio_webhooks: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          deliveries: number
          enabled: boolean
          external_game_id: string
          failures: number
          game_id: string
          game_name: string
          id: string
          last_delivered_at: string
          last_error: string
          last_status: number
          url_mask: string
        }[]
      }
      list_team_accounts: {
        Args: Record<PropertyKey, never>
        Returns: {
          display_name: string
          roles: string[]
          user_id: string
        }[]
      }
      rbx_pulse: { Args: Record<PropertyKey, never>; Returns: Json }
      record_studio_delivery: {
        Args: { _kind: string; _status: number; _webhook_id: string }
        Returns: undefined
      }
      request_creative_revision: {
        Args: { _note: string; _request_id: string }
        Returns: undefined
      }
      save_studio_webhook: {
        Args: { _game_id: string; _url: string }
        Returns: string
      }
      set_team_role: {
        Args: { _role: string; _user_id: string }
        Returns: undefined
      }
      studio_webhook_url: { Args: { _id: string }; Returns: string }
      submit_creative_request: {
        Args: {
          _brief: Json
          _game_id: string
          _kind: Database["public"]["Enums"]["creative_kind"]
          _preferred_date: string
        }
        Returns: {
          assigned_to: string | null
          brief: NonNullable<Json>
          created_at: string
          deliverable_url: string | null
          expected_delivery: string | null
          game_id: string
          id: string
          kind: Database["public"]["Enums"]["creative_kind"]
          preferred_date: string | null
          request_number: number
          revision_note: string | null
          staff_message: string | null
          status: Database["public"]["Enums"]["creative_status"]
          tier_at_submit: Database["public"]["Enums"]["plan_tier"]
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "creative_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_studio_review: {
        Args: {
          _comment: string
          _communication: number
          _job_id: string
          _pays_on_time: boolean
          _rating: number
        }
        Returns: {
          comment: string
          communication: number
          created_at: string
          id: string
          job_id: string
          pays_on_time: boolean
          rating: number
          reviewer_id: string
          studio_id: string
        }
        SetofOptions: {
          from: "*"
          to: "talent_reviews"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      talent_review_is_publishable: {
        Args: { _review: string }
        Returns: boolean
      }
      tier_rank: {
        Args: { _t: Database["public"]["Enums"]["plan_tier"] }
        Returns: number
      }
      trending_feed: {
        Args: {
          _genre: string
          _limit: number
          _platform: string
          _sort: string
        }
        Returns: Json
      }
    }
    Enums: {
      ab_asset: "thumbnail" | "icon" | "title" | "promo" | "trailer"
      app_role:
        | "admin"
        | "staff"
        | "user"
        | "owner"
        | "management"
        | "designer"
        | "customer_support"
      creative_kind: "thumbnail" | "trailer"
      creative_status:
        | "submitted"
        | "reviewing"
        | "in_progress"
        | "awaiting_info"
        | "ready_for_review"
        | "revision_requested"
        | "completed"
      game_platform: "roblox" | "uefn"
      plan_tier: "free" | "starter" | "premium" | "enterprise"
      platform_compat: "roblox" | "uefn" | "multi"
      task_priority: "low" | "medium" | "high" | "urgent"
      task_status: "open" | "claimed" | "in_progress" | "done"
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
    Enums: {
      ab_asset: ["thumbnail", "icon", "title", "promo", "trailer"],
      app_role: [
        "admin",
        "staff",
        "user",
        "owner",
        "management",
        "designer",
        "customer_support",
      ],
      creative_kind: ["thumbnail", "trailer"],
      creative_status: [
        "submitted",
        "reviewing",
        "in_progress",
        "awaiting_info",
        "ready_for_review",
        "revision_requested",
        "completed",
      ],
      game_platform: ["roblox", "uefn"],
      plan_tier: ["free", "starter", "premium", "enterprise"],
      platform_compat: ["roblox", "uefn", "multi"],
      task_priority: ["low", "medium", "high", "urgent"],
      task_status: ["open", "claimed", "in_progress", "done"],
    },
  },
} as const
