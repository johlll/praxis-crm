export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      activities: {
        Row: {
          assigned_to: string | null
          completed_at: string | null
          created_at: string
          created_by: string
          due_at: string
          has_time: boolean
          id: string
          lead_id: string
          lock_version: number
          notes: string | null
          opportunity_id: string | null
          priority: Database["public"]["Enums"]["lead_priority"]
          source: Database["public"]["Enums"]["activity_source"]
          source_conversation_message_id: string | null
          source_rule_id: string | null
          source_stage_transition_id: string | null
          source_webhook_event_id: string | null
          status: Database["public"]["Enums"]["activity_status"]
          title: string
          type: Database["public"]["Enums"]["activity_type"]
          updated_at: string
          workspace_id: string
        }
        Insert: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          created_by: string
          due_at: string
          has_time?: boolean
          id?: string
          lead_id: string
          lock_version?: number
          notes?: string | null
          opportunity_id?: string | null
          priority?: Database["public"]["Enums"]["lead_priority"]
          source?: Database["public"]["Enums"]["activity_source"]
          source_conversation_message_id?: string | null
          source_rule_id?: string | null
          source_stage_transition_id?: string | null
          source_webhook_event_id?: string | null
          status?: Database["public"]["Enums"]["activity_status"]
          title: string
          type: Database["public"]["Enums"]["activity_type"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string
          due_at?: string
          has_time?: boolean
          id?: string
          lead_id?: string
          lock_version?: number
          notes?: string | null
          opportunity_id?: string | null
          priority?: Database["public"]["Enums"]["lead_priority"]
          source?: Database["public"]["Enums"]["activity_source"]
          source_conversation_message_id?: string | null
          source_rule_id?: string | null
          source_stage_transition_id?: string | null
          source_webhook_event_id?: string | null
          status?: Database["public"]["Enums"]["activity_status"]
          title?: string
          type?: Database["public"]["Enums"]["activity_type"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activities_lead_same_workspace_fkey"
            columns: ["workspace_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "activities_opportunity_same_lead_fkey"
            columns: ["workspace_id", "opportunity_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["workspace_id", "id", "lead_id"]
          },
          {
            foreignKeyName: "activities_source_conversation_message_same_workspace_fkey"
            columns: ["workspace_id", "source_conversation_message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "activities_source_rule_same_workspace_fkey"
            columns: ["workspace_id", "source_rule_id"]
            isOneToOne: false
            referencedRelation: "stage_auto_activity_rules"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "activities_source_transition_same_workspace_fkey"
            columns: ["workspace_id", "source_stage_transition_id"]
            isOneToOne: false
            referencedRelation: "stage_transitions"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "activities_source_webhook_event_same_workspace_fkey"
            columns: ["workspace_id", "source_webhook_event_id"]
            isOneToOne: false
            referencedRelation: "webhook_events"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "activities_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      assistant_model_calls: {
        Row: {
          calls: number
          day: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          calls?: number
          day: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          calls?: number
          day?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_model_calls_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      assistant_requests: {
        Row: {
          actor_user_id: string
          contact_created: boolean
          contact_id: string | null
          created_at: string
          lead_id: string | null
          payload_hash: string
          request_id: string
          workspace_id: string
        }
        Insert: {
          actor_user_id: string
          contact_created?: boolean
          contact_id?: string | null
          created_at?: string
          lead_id?: string | null
          payload_hash: string
          request_id: string
          workspace_id: string
        }
        Update: {
          actor_user_id?: string
          contact_created?: boolean
          contact_id?: string | null
          created_at?: string
          lead_id?: string | null
          payload_hash?: string
          request_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_requests_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assistant_requests_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assistant_requests_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          id: string
          metadata: Json
          resource_id: string | null
          resource_type: string
          workspace_id: string
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          resource_id?: string | null
          resource_type: string
          workspace_id: string
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          resource_id?: string | null
          resource_type?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_user_id_fkey"
            columns: ["actor_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_events: {
        Row: {
          actor_user_id: string | null
          event_type: string
          from_stage_id: string | null
          id: string
          lead_id: string
          lead_legal_area: string | null
          lead_priority: Database["public"]["Enums"]["lead_priority"] | null
          occurred_at: string
          opportunity_id: string | null
          processed_at: string | null
          status: string
          to_stage_id: string | null
          transition_id: string | null
          workspace_id: string
        }
        Insert: {
          actor_user_id?: string | null
          event_type: string
          from_stage_id?: string | null
          id?: string
          lead_id: string
          lead_legal_area?: string | null
          lead_priority?: Database["public"]["Enums"]["lead_priority"] | null
          occurred_at?: string
          opportunity_id?: string | null
          processed_at?: string | null
          status?: string
          to_stage_id?: string | null
          transition_id?: string | null
          workspace_id: string
        }
        Update: {
          actor_user_id?: string | null
          event_type?: string
          from_stage_id?: string | null
          id?: string
          lead_id?: string
          lead_legal_area?: string | null
          lead_priority?: Database["public"]["Enums"]["lead_priority"] | null
          occurred_at?: string
          opportunity_id?: string | null
          processed_at?: string | null
          status?: string
          to_stage_id?: string | null
          transition_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_events_lead_fkey"
            columns: ["workspace_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "automation_events_opportunity_fkey"
            columns: ["workspace_id", "opportunity_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["workspace_id", "id", "lead_id"]
          },
          {
            foreignKeyName: "automation_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_executions: {
        Row: {
          activity_id: string | null
          attempt_count: number
          created_at: string
          error_code: string | null
          event_id: string
          finished_at: string | null
          id: string
          last_attempt_at: string | null
          next_attempt_at: string
          rule_id: string
          rule_version: number
          state: string
          workspace_id: string
        }
        Insert: {
          activity_id?: string | null
          attempt_count?: number
          created_at?: string
          error_code?: string | null
          event_id: string
          finished_at?: string | null
          id?: string
          last_attempt_at?: string | null
          next_attempt_at?: string
          rule_id: string
          rule_version: number
          state?: string
          workspace_id: string
        }
        Update: {
          activity_id?: string | null
          attempt_count?: number
          created_at?: string
          error_code?: string | null
          event_id?: string
          finished_at?: string | null
          id?: string
          last_attempt_at?: string | null
          next_attempt_at?: string
          rule_id?: string
          rule_version?: number
          state?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_executions_activity_fkey"
            columns: ["workspace_id", "activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "automation_executions_event_fkey"
            columns: ["workspace_id", "event_id"]
            isOneToOne: false
            referencedRelation: "automation_events"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "automation_executions_rule_fkey"
            columns: ["workspace_id", "rule_id"]
            isOneToOne: false
            referencedRelation: "automation_rules"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "automation_executions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_rules: {
        Row: {
          action_assignee_mode: string
          action_assignee_user_id: string | null
          action_due_days: number
          action_priority: Database["public"]["Enums"]["lead_priority"]
          action_title: string
          activated_at: string | null
          cond_from_stage_id: string | null
          cond_legal_area: string | null
          cond_priority: Database["public"]["Enums"]["lead_priority"] | null
          cond_to_stage_id: string | null
          created_at: string
          created_by: string
          id: string
          name: string
          simulated_at: string | null
          simulated_count: number | null
          simulated_version: number | null
          status: string
          trigger_type: string
          updated_at: string
          updated_by: string
          version: number
          workspace_id: string
        }
        Insert: {
          action_assignee_mode: string
          action_assignee_user_id?: string | null
          action_due_days: number
          action_priority?: Database["public"]["Enums"]["lead_priority"]
          action_title: string
          activated_at?: string | null
          cond_from_stage_id?: string | null
          cond_legal_area?: string | null
          cond_priority?: Database["public"]["Enums"]["lead_priority"] | null
          cond_to_stage_id?: string | null
          created_at?: string
          created_by: string
          id?: string
          name: string
          simulated_at?: string | null
          simulated_count?: number | null
          simulated_version?: number | null
          status?: string
          trigger_type: string
          updated_at?: string
          updated_by: string
          version?: number
          workspace_id: string
        }
        Update: {
          action_assignee_mode?: string
          action_assignee_user_id?: string | null
          action_due_days?: number
          action_priority?: Database["public"]["Enums"]["lead_priority"]
          action_title?: string
          activated_at?: string | null
          cond_from_stage_id?: string | null
          cond_legal_area?: string | null
          cond_priority?: Database["public"]["Enums"]["lead_priority"] | null
          cond_to_stage_id?: string | null
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          simulated_at?: string | null
          simulated_count?: number | null
          simulated_version?: number | null
          status?: string
          trigger_type?: string
          updated_at?: string
          updated_by?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_rules_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_connections: {
        Row: {
          access_token_ciphertext: string | null
          access_token_expires_at: string | null
          calendar_id: string | null
          calendar_summary: string | null
          created_at: string
          disconnected_at: string | null
          environment: Database["public"]["Enums"]["calendar_environment"]
          google_account_email: string
          google_subject: string | null
          id: string
          key_version: string | null
          oauth_client_id: string | null
          refresh_token_ciphertext: string | null
          scopes: string[]
          status: Database["public"]["Enums"]["calendar_connection_status"]
          updated_at: string
          user_id: string
          workspace_id: string
        }
        Insert: {
          access_token_ciphertext?: string | null
          access_token_expires_at?: string | null
          calendar_id?: string | null
          calendar_summary?: string | null
          created_at?: string
          disconnected_at?: string | null
          environment: Database["public"]["Enums"]["calendar_environment"]
          google_account_email: string
          google_subject?: string | null
          id?: string
          key_version?: string | null
          oauth_client_id?: string | null
          refresh_token_ciphertext?: string | null
          scopes: string[]
          status?: Database["public"]["Enums"]["calendar_connection_status"]
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          access_token_ciphertext?: string | null
          access_token_expires_at?: string | null
          calendar_id?: string | null
          calendar_summary?: string | null
          created_at?: string
          disconnected_at?: string | null
          environment?: Database["public"]["Enums"]["calendar_environment"]
          google_account_email?: string
          google_subject?: string | null
          id?: string
          key_version?: string | null
          oauth_client_id?: string | null
          refresh_token_ciphertext?: string | null
          scopes?: string[]
          status?: Database["public"]["Enums"]["calendar_connection_status"]
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_connections_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_effect_intents: {
        Row: {
          activity_id: string | null
          calendar_id: string | null
          connection_id: string
          created_at: string
          created_by: string
          environment: Database["public"]["Enums"]["calendar_environment"]
          error_code: string | null
          event_id: string | null
          expected: Json
          id: string
          operation: string
          resolved_at: string | null
          status: string
          workspace_id: string
        }
        Insert: {
          activity_id?: string | null
          calendar_id?: string | null
          connection_id: string
          created_at?: string
          created_by: string
          environment: Database["public"]["Enums"]["calendar_environment"]
          error_code?: string | null
          event_id?: string | null
          expected?: Json
          id?: string
          operation: string
          resolved_at?: string | null
          status?: string
          workspace_id: string
        }
        Update: {
          activity_id?: string | null
          calendar_id?: string | null
          connection_id?: string
          created_at?: string
          created_by?: string
          environment?: Database["public"]["Enums"]["calendar_environment"]
          error_code?: string | null
          event_id?: string | null
          expected?: Json
          id?: string
          operation?: string
          resolved_at?: string | null
          status?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_effect_intents_activity_fkey"
            columns: ["workspace_id", "activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "calendar_effect_intents_connection_fkey"
            columns: ["workspace_id", "connection_id"]
            isOneToOne: false
            referencedRelation: "calendar_connections"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "calendar_effect_intents_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_environment_keys: {
        Row: {
          environment: Database["public"]["Enums"]["calendar_environment"]
          signing_key: string
          updated_at: string
        }
        Insert: {
          environment: Database["public"]["Enums"]["calendar_environment"]
          signing_key: string
          updated_at?: string
        }
        Update: {
          environment?: Database["public"]["Enums"]["calendar_environment"]
          signing_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      calendar_event_links: {
        Row: {
          activity_id: string | null
          base_cancelled: boolean
          base_crm_version: number | null
          base_end: string | null
          base_etag: string | null
          base_has_meet: boolean
          base_start: string | null
          base_title: string | null
          calendar_id: string
          connection_id: string
          created_at: string
          duration_minutes: number
          environment: Database["public"]["Enums"]["calendar_environment"]
          event_id: string
          generation: number
          id: string
          last_synced_at: string | null
          meet_request_id: string | null
          meet_status: string | null
          meet_url: string | null
          recovery_pending_at: string | null
          status: Database["public"]["Enums"]["calendar_link_status"]
          sync_error: string | null
          sync_operation: string | null
          sync_state: string
          sync_state_at: string | null
          updated_at: string
          workspace_id: string
        }
        Insert: {
          activity_id?: string | null
          base_cancelled?: boolean
          base_crm_version?: number | null
          base_end?: string | null
          base_etag?: string | null
          base_has_meet?: boolean
          base_start?: string | null
          base_title?: string | null
          calendar_id: string
          connection_id: string
          created_at?: string
          duration_minutes?: number
          environment: Database["public"]["Enums"]["calendar_environment"]
          event_id: string
          generation?: number
          id?: string
          last_synced_at?: string | null
          meet_request_id?: string | null
          meet_status?: string | null
          meet_url?: string | null
          recovery_pending_at?: string | null
          status?: Database["public"]["Enums"]["calendar_link_status"]
          sync_error?: string | null
          sync_operation?: string | null
          sync_state?: string
          sync_state_at?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          activity_id?: string | null
          base_cancelled?: boolean
          base_crm_version?: number | null
          base_end?: string | null
          base_etag?: string | null
          base_has_meet?: boolean
          base_start?: string | null
          base_title?: string | null
          calendar_id?: string
          connection_id?: string
          created_at?: string
          duration_minutes?: number
          environment?: Database["public"]["Enums"]["calendar_environment"]
          event_id?: string
          generation?: number
          id?: string
          last_synced_at?: string | null
          meet_request_id?: string | null
          meet_status?: string | null
          meet_url?: string | null
          recovery_pending_at?: string | null
          status?: Database["public"]["Enums"]["calendar_link_status"]
          sync_error?: string | null
          sync_operation?: string | null
          sync_state?: string
          sync_state_at?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_event_links_activity_fkey"
            columns: ["workspace_id", "activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "calendar_event_links_connection_fkey"
            columns: ["workspace_id", "connection_id"]
            isOneToOne: false
            referencedRelation: "calendar_connections"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "calendar_event_links_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_oauth_states: {
        Row: {
          browser_hash: string
          created_at: string
          environment: Database["public"]["Enums"]["calendar_environment"]
          expires_at: string
          id: string
          key_version: string
          nonce_hash: string
          state_hash: string
          user_id: string
          verifier_ciphertext: string
          workspace_id: string
        }
        Insert: {
          browser_hash: string
          created_at?: string
          environment: Database["public"]["Enums"]["calendar_environment"]
          expires_at: string
          id?: string
          key_version: string
          nonce_hash: string
          state_hash: string
          user_id: string
          verifier_ciphertext: string
          workspace_id: string
        }
        Update: {
          browser_hash?: string
          created_at?: string
          environment?: Database["public"]["Enums"]["calendar_environment"]
          expires_at?: string
          id?: string
          key_version?: string
          nonce_hash?: string
          state_hash?: string
          user_id?: string
          verifier_ciphertext?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_oauth_states_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_scheduler_alerts: {
        Row: {
          created_at: string
          environment: Database["public"]["Enums"]["calendar_environment"]
          error: string | null
          finished_at: string | null
          id: string
          kind: string
          recipients: number
          scheduler: string
          status: string
        }
        Insert: {
          created_at?: string
          environment: Database["public"]["Enums"]["calendar_environment"]
          error?: string | null
          finished_at?: string | null
          id?: string
          kind: string
          recipients?: number
          scheduler: string
          status?: string
        }
        Update: {
          created_at?: string
          environment?: Database["public"]["Enums"]["calendar_environment"]
          error?: string | null
          finished_at?: string | null
          id?: string
          kind?: string
          recipients?: number
          scheduler?: string
          status?: string
        }
        Relationships: []
      }
      calendar_scheduler_heartbeats: {
        Row: {
          created_at: string
          environment: Database["public"]["Enums"]["calendar_environment"]
          id: string
          last_outcome: string
          last_report: Json
          last_run_at: string
          last_success_at: string | null
          runs: number
          scheduler: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          environment: Database["public"]["Enums"]["calendar_environment"]
          id?: string
          last_outcome: string
          last_report?: Json
          last_run_at: string
          last_success_at?: string | null
          runs?: number
          scheduler: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          environment?: Database["public"]["Enums"]["calendar_environment"]
          id?: string
          last_outcome?: string
          last_report?: Json
          last_run_at?: string
          last_success_at?: string | null
          runs?: number
          scheduler?: string
          updated_at?: string
        }
        Relationships: []
      }
      calendar_sync_conflicts: {
        Row: {
          created_at: string
          created_by: string | null
          crm_value: Json | null
          environment: Database["public"]["Enums"]["calendar_environment"]
          field: string
          google_value: Json | null
          id: string
          link_id: string
          resolution: string
          restored_activity_version: number | null
          restored_at: string | null
          restored_by: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          crm_value?: Json | null
          environment: Database["public"]["Enums"]["calendar_environment"]
          field: string
          google_value?: Json | null
          id?: string
          link_id: string
          resolution: string
          restored_activity_version?: number | null
          restored_at?: string | null
          restored_by?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          crm_value?: Json | null
          environment?: Database["public"]["Enums"]["calendar_environment"]
          field?: string
          google_value?: Json | null
          id?: string
          link_id?: string
          resolution?: string
          restored_activity_version?: number | null
          restored_at?: string | null
          restored_by?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_sync_conflicts_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "calendar_event_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_sync_conflicts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_sync_state: {
        Row: {
          calendar_id: string
          connection_id: string
          created_at: string
          dirty_at: string | null
          environment: Database["public"]["Enums"]["calendar_environment"]
          full_sync_at: string | null
          id: string
          last_error: string | null
          last_error_at: string | null
          last_run_at: string | null
          last_visit_at: string | null
          lease_id: string | null
          lease_started_at: string | null
          lease_until: string | null
          sync_token: string | null
          sync_token_at: string | null
          updated_at: string
          workspace_id: string
        }
        Insert: {
          calendar_id: string
          connection_id: string
          created_at?: string
          dirty_at?: string | null
          environment: Database["public"]["Enums"]["calendar_environment"]
          full_sync_at?: string | null
          id?: string
          last_error?: string | null
          last_error_at?: string | null
          last_run_at?: string | null
          last_visit_at?: string | null
          lease_id?: string | null
          lease_started_at?: string | null
          lease_until?: string | null
          sync_token?: string | null
          sync_token_at?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          calendar_id?: string
          connection_id?: string
          created_at?: string
          dirty_at?: string | null
          environment?: Database["public"]["Enums"]["calendar_environment"]
          full_sync_at?: string | null
          id?: string
          last_error?: string | null
          last_error_at?: string | null
          last_run_at?: string | null
          last_visit_at?: string | null
          lease_id?: string | null
          lease_started_at?: string | null
          lease_until?: string | null
          sync_token?: string | null
          sync_token_at?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_sync_state_connection_fkey"
            columns: ["workspace_id", "connection_id"]
            isOneToOne: false
            referencedRelation: "calendar_connections"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "calendar_sync_state_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_watch_channels: {
        Row: {
          calendar_id: string
          channel_id: string
          connection_id: string
          created_at: string
          environment: Database["public"]["Enums"]["calendar_environment"]
          expires_at: string | null
          id: string
          last_message_number: number | null
          last_notified_at: string | null
          renew_at: string | null
          renewing_until: string | null
          resource_id: string | null
          status: string
          stop_reason: string | null
          stopped_at: string | null
          sync_received_at: string | null
          token_hash: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          calendar_id: string
          channel_id: string
          connection_id: string
          created_at?: string
          environment: Database["public"]["Enums"]["calendar_environment"]
          expires_at?: string | null
          id?: string
          last_message_number?: number | null
          last_notified_at?: string | null
          renew_at?: string | null
          renewing_until?: string | null
          resource_id?: string | null
          status?: string
          stop_reason?: string | null
          stopped_at?: string | null
          sync_received_at?: string | null
          token_hash: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          calendar_id?: string
          channel_id?: string
          connection_id?: string
          created_at?: string
          environment?: Database["public"]["Enums"]["calendar_environment"]
          expires_at?: string | null
          id?: string
          last_message_number?: number | null
          last_notified_at?: string | null
          renew_at?: string | null
          renewing_until?: string | null
          resource_id?: string | null
          status?: string
          stop_reason?: string | null
          stopped_at?: string | null
          sync_received_at?: string | null
          token_hash?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_watch_channels_connection_fkey"
            columns: ["workspace_id", "connection_id"]
            isOneToOne: false
            referencedRelation: "calendar_connections"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "calendar_watch_channels_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      case_document_storage_cleanup: {
        Row: {
          attempts: number
          bucket: string
          claimed_until: string | null
          document_id: string
          enqueued_at: string
          id: string
          reason: string
          storage_path: string
          watch_until: string
          workspace_id: string
        }
        Insert: {
          attempts?: number
          bucket?: string
          claimed_until?: string | null
          document_id: string
          enqueued_at?: string
          id?: string
          reason: string
          storage_path: string
          watch_until?: string
          workspace_id: string
        }
        Update: {
          attempts?: number
          bucket?: string
          claimed_until?: string | null
          document_id?: string
          enqueued_at?: string
          id?: string
          reason?: string
          storage_path?: string
          watch_until?: string
          workspace_id?: string
        }
        Relationships: []
      }
      case_document_upload_gate: {
        Row: {
          backup_activation_ref: string | null
          changed_at: string
          enabled: boolean
          singleton: boolean
        }
        Insert: {
          backup_activation_ref?: string | null
          changed_at?: string
          enabled?: boolean
          singleton?: boolean
        }
        Update: {
          backup_activation_ref?: string | null
          changed_at?: string
          enabled?: boolean
          singleton?: boolean
        }
        Relationships: []
      }
      case_documents: {
        Row: {
          abandon_code: string | null
          abandoned_at: string | null
          byte_size: number | null
          checksum_sha256: string | null
          content_type: string | null
          created_at: string
          declared_size: number
          declared_type: string
          finalized_at: string | null
          id: string
          idempotency_key: string
          opportunity_id: string
          original_name: string
          removal_reason: string | null
          removal_requested_at: string | null
          removal_requested_by: string | null
          request_fingerprint: string
          review_note: string | null
          review_status: string
          review_version: number
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          storage_path: string
          upload_window_until: string
          uploaded_by: string
          workspace_id: string
        }
        Insert: {
          abandon_code?: string | null
          abandoned_at?: string | null
          byte_size?: number | null
          checksum_sha256?: string | null
          content_type?: string | null
          created_at?: string
          declared_size: number
          declared_type: string
          finalized_at?: string | null
          id?: string
          idempotency_key: string
          opportunity_id: string
          original_name: string
          removal_reason?: string | null
          removal_requested_at?: string | null
          removal_requested_by?: string | null
          request_fingerprint: string
          review_note?: string | null
          review_status?: string
          review_version?: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          storage_path: string
          upload_window_until?: string
          uploaded_by: string
          workspace_id: string
        }
        Update: {
          abandon_code?: string | null
          abandoned_at?: string | null
          byte_size?: number | null
          checksum_sha256?: string | null
          content_type?: string | null
          created_at?: string
          declared_size?: number
          declared_type?: string
          finalized_at?: string | null
          id?: string
          idempotency_key?: string
          opportunity_id?: string
          original_name?: string
          removal_reason?: string | null
          removal_requested_at?: string | null
          removal_requested_by?: string | null
          request_fingerprint?: string
          review_note?: string | null
          review_status?: string
          review_version?: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          storage_path?: string
          upload_window_until?: string
          uploaded_by?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_documents_opportunity_fkey"
            columns: ["workspace_id", "opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "case_documents_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      case_notes: {
        Row: {
          body: string
          created_at: string
          created_by: string
          id: string
          idempotency_key: string
          opportunity_id: string
          request_fingerprint: string
          workspace_id: string
        }
        Insert: {
          body: string
          created_at?: string
          created_by: string
          id?: string
          idempotency_key: string
          opportunity_id: string
          request_fingerprint: string
          workspace_id: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string
          id?: string
          idempotency_key?: string
          opportunity_id?: string
          request_fingerprint?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_notes_opportunity_fkey"
            columns: ["workspace_id", "opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "case_notes_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      case_number_counters: {
        Row: {
          last_value: number
          updated_at: string
          workspace_id: string
        }
        Insert: {
          last_value?: number
          updated_at?: string
          workspace_id: string
        }
        Update: {
          last_value?: number
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_number_counters_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      case_service_events: {
        Row: {
          actor_kind: string
          actor_user_id: string | null
          automation_decision_id: string | null
          current_step_after: string | null
          current_step_before: string | null
          from_version: number
          id: string
          idempotency_key: string | null
          occurred_at: string
          op: string
          opportunity_id: string
          plan_id: string
          previous_plan_id: string | null
          progress_from:
            | Database["public"]["Enums"]["case_progress_status"]
            | null
          progress_to:
            | Database["public"]["Enums"]["case_progress_status"]
            | null
          request_fingerprint: string
          step_id: string | null
          to_version: number
          workspace_id: string
        }
        Insert: {
          actor_kind?: string
          actor_user_id?: string | null
          automation_decision_id?: string | null
          current_step_after?: string | null
          current_step_before?: string | null
          from_version: number
          id?: string
          idempotency_key?: string | null
          occurred_at?: string
          op: string
          opportunity_id: string
          plan_id: string
          previous_plan_id?: string | null
          progress_from?:
            | Database["public"]["Enums"]["case_progress_status"]
            | null
          progress_to?:
            | Database["public"]["Enums"]["case_progress_status"]
            | null
          request_fingerprint: string
          step_id?: string | null
          to_version: number
          workspace_id: string
        }
        Update: {
          actor_kind?: string
          actor_user_id?: string | null
          automation_decision_id?: string | null
          current_step_after?: string | null
          current_step_before?: string | null
          from_version?: number
          id?: string
          idempotency_key?: string | null
          occurred_at?: string
          op?: string
          opportunity_id?: string
          plan_id?: string
          previous_plan_id?: string | null
          progress_from?:
            | Database["public"]["Enums"]["case_progress_status"]
            | null
          progress_to?:
            | Database["public"]["Enums"]["case_progress_status"]
            | null
          request_fingerprint?: string
          step_id?: string | null
          to_version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_service_events_opportunity_fkey"
            columns: ["workspace_id", "opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "case_service_events_plan_fkey"
            columns: ["workspace_id", "plan_id"]
            isOneToOne: false
            referencedRelation: "case_service_plans"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      case_service_plan_steps: {
        Row: {
          completed_at: string | null
          completed_by: string | null
          id: string
          name: string
          plan_id: string
          position: number
          workspace_id: string
        }
        Insert: {
          completed_at?: string | null
          completed_by?: string | null
          id?: string
          name: string
          plan_id: string
          position: number
          workspace_id: string
        }
        Update: {
          completed_at?: string | null
          completed_by?: string | null
          id?: string
          name?: string
          plan_id?: string
          position?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_service_plan_steps_plan_fkey"
            columns: ["workspace_id", "plan_id"]
            isOneToOne: false
            referencedRelation: "case_service_plans"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      case_service_plans: {
        Row: {
          applied_at: string
          applied_by: string
          current_step_id: string | null
          ended_at: string | null
          ended_by: string | null
          id: string
          opportunity_id: string
          service_type_id: string | null
          service_type_name: string
          service_type_version: number
          status: string
          workspace_id: string
        }
        Insert: {
          applied_at?: string
          applied_by: string
          current_step_id?: string | null
          ended_at?: string | null
          ended_by?: string | null
          id?: string
          opportunity_id: string
          service_type_id?: string | null
          service_type_name: string
          service_type_version: number
          status?: string
          workspace_id: string
        }
        Update: {
          applied_at?: string
          applied_by?: string
          current_step_id?: string | null
          ended_at?: string | null
          ended_by?: string | null
          id?: string
          opportunity_id?: string
          service_type_id?: string | null
          service_type_name?: string
          service_type_version?: number
          status?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_service_plans_opportunity_fkey"
            columns: ["workspace_id", "opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "case_service_plans_type_fkey"
            columns: ["workspace_id", "service_type_id"]
            isOneToOne: false
            referencedRelation: "service_types"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      client_handoffs: {
        Row: {
          attempts: number
          client_id: string
          completed_at: string | null
          created_at: string
          id: string
          last_error: string | null
          opportunity_id: string
          payload: Json
          status: Database["public"]["Enums"]["handoff_status"]
          target_system: string | null
          updated_at: string
          workspace_id: string
        }
        Insert: {
          attempts?: number
          client_id: string
          completed_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          opportunity_id: string
          payload?: Json
          status?: Database["public"]["Enums"]["handoff_status"]
          target_system?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          attempts?: number
          client_id?: string
          completed_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          opportunity_id?: string
          payload?: Json
          status?: Database["public"]["Enums"]["handoff_status"]
          target_system?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_handoffs_client_same_workspace_fkey"
            columns: ["workspace_id", "client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "client_handoffs_opportunity_same_workspace_fkey"
            columns: ["workspace_id", "opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "client_handoffs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          contact_id: string
          created_at: string
          id: string
          lock_version: number
          owner_user_id: string | null
          status: Database["public"]["Enums"]["client_status"]
          updated_at: string
          workspace_id: string
        }
        Insert: {
          contact_id: string
          created_at?: string
          id?: string
          lock_version?: number
          owner_user_id?: string | null
          status?: Database["public"]["Enums"]["client_status"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          contact_id?: string
          created_at?: string
          id?: string
          lock_version?: number
          owner_user_id?: string | null
          status?: Database["public"]["Enums"]["client_status"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "clients_contact_same_workspace_fkey"
            columns: ["workspace_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "clients_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      conflict_checks: {
        Row: {
          checked_at: string | null
          checked_by: string | null
          created_at: string
          id: string
          lead_id: string
          lock_version: number
          note: string | null
          status: Database["public"]["Enums"]["conflict_check_status"]
          updated_at: string
          workspace_id: string
        }
        Insert: {
          checked_at?: string | null
          checked_by?: string | null
          created_at?: string
          id?: string
          lead_id: string
          lock_version?: number
          note?: string | null
          status?: Database["public"]["Enums"]["conflict_check_status"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          checked_at?: string | null
          checked_by?: string | null
          created_at?: string
          id?: string
          lead_id?: string
          lock_version?: number
          note?: string | null
          status?: Database["public"]["Enums"]["conflict_check_status"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conflict_checks_lead_same_workspace_fkey"
            columns: ["workspace_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "conflict_checks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_evidence: {
        Row: {
          channel: Database["public"]["Enums"]["contact_channel"]
          contact_consent_id: string | null
          contact_id: string
          created_at: string
          decided_at: string
          decision: Database["public"]["Enums"]["consent_decision"]
          evidence: Json
          form_endpoint_id: string | null
          id: string
          ip_hmac: string | null
          legal_basis: Database["public"]["Enums"]["consent_legal_basis"]
          purpose: string
          purpose_code: Database["public"]["Enums"]["consent_purpose"]
          supersedes_id: string | null
          text_hash: string | null
          text_version: string | null
          webhook_event_id: string | null
          workspace_id: string
        }
        Insert: {
          channel: Database["public"]["Enums"]["contact_channel"]
          contact_consent_id?: string | null
          contact_id: string
          created_at?: string
          decided_at: string
          decision: Database["public"]["Enums"]["consent_decision"]
          evidence?: Json
          form_endpoint_id?: string | null
          id?: string
          ip_hmac?: string | null
          legal_basis: Database["public"]["Enums"]["consent_legal_basis"]
          purpose: string
          purpose_code: Database["public"]["Enums"]["consent_purpose"]
          supersedes_id?: string | null
          text_hash?: string | null
          text_version?: string | null
          webhook_event_id?: string | null
          workspace_id: string
        }
        Update: {
          channel?: Database["public"]["Enums"]["contact_channel"]
          contact_consent_id?: string | null
          contact_id?: string
          created_at?: string
          decided_at?: string
          decision?: Database["public"]["Enums"]["consent_decision"]
          evidence?: Json
          form_endpoint_id?: string | null
          id?: string
          ip_hmac?: string | null
          legal_basis?: Database["public"]["Enums"]["consent_legal_basis"]
          purpose?: string
          purpose_code?: Database["public"]["Enums"]["consent_purpose"]
          supersedes_id?: string | null
          text_hash?: string | null
          text_version?: string | null
          webhook_event_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "consent_evidence_consent_same_workspace_fkey"
            columns: ["workspace_id", "contact_consent_id"]
            isOneToOne: false
            referencedRelation: "contact_consents"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "consent_evidence_contact_same_workspace_fkey"
            columns: ["workspace_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "consent_evidence_endpoint_same_workspace_fkey"
            columns: ["workspace_id", "form_endpoint_id"]
            isOneToOne: false
            referencedRelation: "form_endpoints"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "consent_evidence_event_same_workspace_fkey"
            columns: ["workspace_id", "webhook_event_id"]
            isOneToOne: false
            referencedRelation: "webhook_events"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "consent_evidence_supersedes_same_workspace_fkey"
            columns: ["workspace_id", "supersedes_id"]
            isOneToOne: false
            referencedRelation: "consent_evidence"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "consent_evidence_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_consents: {
        Row: {
          accepted_text: string | null
          channel: Database["public"]["Enums"]["contact_channel"]
          contact_id: string
          created_at: string
          created_by: string | null
          evidence_source: string | null
          granted_at: string | null
          id: string
          legal_basis: Database["public"]["Enums"]["consent_legal_basis"]
          purpose: string
          purpose_code: Database["public"]["Enums"]["consent_purpose"] | null
          revoked_at: string | null
          updated_at: string
          workspace_id: string
        }
        Insert: {
          accepted_text?: string | null
          channel: Database["public"]["Enums"]["contact_channel"]
          contact_id: string
          created_at?: string
          created_by?: string | null
          evidence_source?: string | null
          granted_at?: string | null
          id?: string
          legal_basis: Database["public"]["Enums"]["consent_legal_basis"]
          purpose: string
          purpose_code?: Database["public"]["Enums"]["consent_purpose"] | null
          revoked_at?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          accepted_text?: string | null
          channel?: Database["public"]["Enums"]["contact_channel"]
          contact_id?: string
          created_at?: string
          created_by?: string | null
          evidence_source?: string | null
          granted_at?: string | null
          id?: string
          legal_basis?: Database["public"]["Enums"]["consent_legal_basis"]
          purpose?: string
          purpose_code?: Database["public"]["Enums"]["consent_purpose"] | null
          revoked_at?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_consents_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_consents_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_emails: {
        Row: {
          contact_id: string
          created_at: string
          id: string
          is_primary: boolean
          source: string
          updated_at: string
          value_normalized: string
          verified_at: string | null
          workspace_id: string
        }
        Insert: {
          contact_id: string
          created_at?: string
          id?: string
          is_primary?: boolean
          source?: string
          updated_at?: string
          value_normalized: string
          verified_at?: string | null
          workspace_id: string
        }
        Update: {
          contact_id?: string
          created_at?: string
          id?: string
          is_primary?: boolean
          source?: string
          updated_at?: string
          value_normalized?: string
          verified_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_emails_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_emails_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_identifiers: {
        Row: {
          contact_id: string
          created_at: string
          external_id: string
          id: string
          provider: string
          workspace_id: string
        }
        Insert: {
          contact_id: string
          created_at?: string
          external_id: string
          id?: string
          provider: string
          workspace_id: string
        }
        Update: {
          contact_id?: string
          created_at?: string
          external_id?: string
          id?: string
          provider?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_identifiers_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_identifiers_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_merges: {
        Row: {
          candidate_id: string | null
          created_at: string
          id: string
          kept_contact_id: string
          kept_contact_previous_values: Json
          merged_at: string
          merged_by: string
          merged_contact_id: string
          moved_rows: Json
          undone_at: string | null
          undone_by: string | null
          workspace_id: string
        }
        Insert: {
          candidate_id?: string | null
          created_at?: string
          id?: string
          kept_contact_id: string
          kept_contact_previous_values?: Json
          merged_at?: string
          merged_by: string
          merged_contact_id: string
          moved_rows?: Json
          undone_at?: string | null
          undone_by?: string | null
          workspace_id: string
        }
        Update: {
          candidate_id?: string | null
          created_at?: string
          id?: string
          kept_contact_id?: string
          kept_contact_previous_values?: Json
          merged_at?: string
          merged_by?: string
          merged_contact_id?: string
          moved_rows?: Json
          undone_at?: string | null
          undone_by?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_merges_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "duplicate_candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_merges_kept_contact_id_fkey"
            columns: ["kept_contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_merges_merged_contact_id_fkey"
            columns: ["merged_contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_merges_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_phones: {
        Row: {
          contact_id: string
          created_at: string
          id: string
          is_primary: boolean
          source: string
          updated_at: string
          value_normalized: string
          verified_at: string | null
          workspace_id: string
        }
        Insert: {
          contact_id: string
          created_at?: string
          id?: string
          is_primary?: boolean
          source?: string
          updated_at?: string
          value_normalized: string
          verified_at?: string | null
          workspace_id: string
        }
        Update: {
          contact_id?: string
          created_at?: string
          id?: string
          is_primary?: boolean
          source?: string
          updated_at?: string
          value_normalized?: string
          verified_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_phones_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_phones_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_sensitive: {
        Row: {
          contact_id: string
          cpf_cnpj_blind_index: string
          cpf_cnpj_ciphertext: string
          created_at: string
          key_version: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          contact_id: string
          cpf_cnpj_blind_index: string
          cpf_cnpj_ciphertext: string
          created_at?: string
          key_version: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          contact_id?: string
          cpf_cnpj_blind_index?: string
          cpf_cnpj_ciphertext?: string
          created_at?: string
          key_version?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_sensitive_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: true
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_sensitive_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      contacts: {
        Row: {
          anonymized_at: string | null
          city: string | null
          created_at: string
          created_by: string
          id: string
          merged_into_contact_id: string | null
          name: string
          preferred_channel:
            | Database["public"]["Enums"]["contact_channel"]
            | null
          type: Database["public"]["Enums"]["contact_type"]
          uf: string | null
          updated_at: string
          workspace_id: string
        }
        Insert: {
          anonymized_at?: string | null
          city?: string | null
          created_at?: string
          created_by: string
          id?: string
          merged_into_contact_id?: string | null
          name: string
          preferred_channel?:
            | Database["public"]["Enums"]["contact_channel"]
            | null
          type: Database["public"]["Enums"]["contact_type"]
          uf?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          anonymized_at?: string | null
          city?: string | null
          created_at?: string
          created_by?: string
          id?: string
          merged_into_contact_id?: string | null
          name?: string
          preferred_channel?:
            | Database["public"]["Enums"]["contact_channel"]
            | null
          type?: Database["public"]["Enums"]["contact_type"]
          uf?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contacts_merged_into_contact_id_fkey"
            columns: ["merged_into_contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contacts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      continuity_references: {
        Row: {
          contact_id: string
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          last_used_at: string | null
          lead_id: string
          opportunity_id: string | null
          purpose: string
          revoked_at: string | null
          token_hash: string
          updated_at: string
          used_count: number
          workspace_id: string
        }
        Insert: {
          contact_id: string
          created_at?: string
          created_by?: string | null
          expires_at: string
          id?: string
          last_used_at?: string | null
          lead_id: string
          opportunity_id?: string | null
          purpose: string
          revoked_at?: string | null
          token_hash: string
          updated_at?: string
          used_count?: number
          workspace_id: string
        }
        Update: {
          contact_id?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          last_used_at?: string | null
          lead_id?: string
          opportunity_id?: string | null
          purpose?: string
          revoked_at?: string | null
          token_hash?: string
          updated_at?: string
          used_count?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "continuity_references_contact_same_workspace_fkey"
            columns: ["workspace_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "continuity_references_lead_contact_fkey"
            columns: ["workspace_id", "lead_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["workspace_id", "id", "contact_id"]
          },
          {
            foreignKeyName: "continuity_references_opportunity_same_lead_fkey"
            columns: ["workspace_id", "opportunity_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["workspace_id", "id", "lead_id"]
          },
          {
            foreignKeyName: "continuity_references_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          channel_id: string
          contact_id: string | null
          created_at: string
          id: string
          identity_id: string
          last_message_at: string | null
          lead_id: string | null
          link_candidate_contact_ids: string[]
          link_candidate_lead_ids: string[]
          needs_link_review: boolean
          opportunity_id: string | null
          updated_at: string
          wa_id: string | null
          workspace_id: string
        }
        Insert: {
          channel_id: string
          contact_id?: string | null
          created_at?: string
          id?: string
          identity_id: string
          last_message_at?: string | null
          lead_id?: string | null
          link_candidate_contact_ids?: string[]
          link_candidate_lead_ids?: string[]
          needs_link_review?: boolean
          opportunity_id?: string | null
          updated_at?: string
          wa_id?: string | null
          workspace_id: string
        }
        Update: {
          channel_id?: string
          contact_id?: string | null
          created_at?: string
          id?: string
          identity_id?: string
          last_message_at?: string | null
          lead_id?: string | null
          link_candidate_contact_ids?: string[]
          link_candidate_lead_ids?: string[]
          needs_link_review?: boolean
          opportunity_id?: string | null
          updated_at?: string
          wa_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_channel_same_workspace_fkey"
            columns: ["workspace_id", "channel_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_channels"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "conversations_contact_same_workspace_fkey"
            columns: ["workspace_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "conversations_identity_same_workspace_fkey"
            columns: ["workspace_id", "identity_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_identities"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "conversations_lead_same_workspace_fkey"
            columns: ["workspace_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "conversations_opportunity_same_workspace_fkey"
            columns: ["workspace_id", "opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "conversations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_field_definitions: {
        Row: {
          archived_at: string | null
          created_at: string
          created_by: string | null
          entity_type: string
          field_type: string
          id: string
          name: string
          position: number
          updated_at: string
          workspace_id: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          entity_type: string
          field_type: string
          id?: string
          name: string
          position?: number
          updated_at?: string
          workspace_id: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          entity_type?: string
          field_type?: string
          id?: string
          name?: string
          position?: number
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_field_definitions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_field_options: {
        Row: {
          created_at: string
          definition_id: string
          field_type: string
          id: string
          label: string
          position: number
          workspace_id: string
        }
        Insert: {
          created_at?: string
          definition_id: string
          field_type?: string
          id?: string
          label: string
          position?: number
          workspace_id: string
        }
        Update: {
          created_at?: string
          definition_id?: string
          field_type?: string
          id?: string
          label?: string
          position?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_field_options_definition_fkey"
            columns: ["workspace_id", "definition_id", "field_type"]
            isOneToOne: false
            referencedRelation: "custom_field_definitions"
            referencedColumns: ["workspace_id", "id", "field_type"]
          },
        ]
      }
      custom_field_values: {
        Row: {
          client_id: string | null
          contact_id: string | null
          created_at: string
          definition_id: string
          entity_type: string
          field_type: string
          id: string
          lead_id: string | null
          opportunity_id: string | null
          option_id: string | null
          updated_at: string
          updated_by: string | null
          value_boolean: boolean | null
          value_date: string | null
          value_number: number | null
          value_text: string | null
          workspace_id: string
        }
        Insert: {
          client_id?: string | null
          contact_id?: string | null
          created_at?: string
          definition_id: string
          entity_type: string
          field_type: string
          id?: string
          lead_id?: string | null
          opportunity_id?: string | null
          option_id?: string | null
          updated_at?: string
          updated_by?: string | null
          value_boolean?: boolean | null
          value_date?: string | null
          value_number?: number | null
          value_text?: string | null
          workspace_id: string
        }
        Update: {
          client_id?: string | null
          contact_id?: string | null
          created_at?: string
          definition_id?: string
          entity_type?: string
          field_type?: string
          id?: string
          lead_id?: string | null
          opportunity_id?: string | null
          option_id?: string | null
          updated_at?: string
          updated_by?: string | null
          value_boolean?: boolean | null
          value_date?: string | null
          value_number?: number | null
          value_text?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_field_values_client_fkey"
            columns: ["workspace_id", "client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "custom_field_values_contact_fkey"
            columns: ["workspace_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "custom_field_values_definition_fkey"
            columns: [
              "workspace_id",
              "definition_id",
              "entity_type",
              "field_type",
            ]
            isOneToOne: false
            referencedRelation: "custom_field_definitions"
            referencedColumns: [
              "workspace_id",
              "id",
              "entity_type",
              "field_type",
            ]
          },
          {
            foreignKeyName: "custom_field_values_lead_fkey"
            columns: ["workspace_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "custom_field_values_opportunity_fkey"
            columns: ["workspace_id", "opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "custom_field_values_option_fkey"
            columns: ["workspace_id", "definition_id", "option_id"]
            isOneToOne: false
            referencedRelation: "custom_field_options"
            referencedColumns: ["workspace_id", "definition_id", "id"]
          },
        ]
      }
      duplicate_candidates: {
        Row: {
          contact_a_id: string
          contact_b_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          priority: number
          signals: Json
          status: Database["public"]["Enums"]["duplicate_status"]
          tier: Database["public"]["Enums"]["duplicate_tier"]
          updated_at: string
          workspace_id: string
        }
        Insert: {
          contact_a_id: string
          contact_b_id: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          priority: number
          signals?: Json
          status?: Database["public"]["Enums"]["duplicate_status"]
          tier: Database["public"]["Enums"]["duplicate_tier"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          contact_a_id?: string
          contact_b_id?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          priority?: number
          signals?: Json
          status?: Database["public"]["Enums"]["duplicate_status"]
          tier?: Database["public"]["Enums"]["duplicate_tier"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "duplicate_candidates_contact_a_id_fkey"
            columns: ["contact_a_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duplicate_candidates_contact_b_id_fkey"
            columns: ["contact_b_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duplicate_candidates_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      form_endpoint_keys: {
        Row: {
          created_at: string
          created_by: string
          form_endpoint_id: string
          id: string
          public_key: string
          revoked_at: string | null
          revoked_by: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          form_endpoint_id: string
          id?: string
          public_key: string
          revoked_at?: string | null
          revoked_by?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          form_endpoint_id?: string
          id?: string
          public_key?: string
          revoked_at?: string | null
          revoked_by?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "form_endpoint_keys_endpoint_same_workspace_fkey"
            columns: ["workspace_id", "form_endpoint_id"]
            isOneToOne: false
            referencedRelation: "form_endpoints"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "form_endpoint_keys_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      form_endpoints: {
        Row: {
          allowed_hostnames: string[]
          answers_config: Json
          capture_mode: Database["public"]["Enums"]["form_capture_mode"]
          contract_version: number
          created_at: string
          created_by: string
          disabled_at: string | null
          disabled_by: string | null
          id: string
          initial_activity_due_minutes: number
          initial_activity_type: Database["public"]["Enums"]["activity_type"]
          legal_area: string
          name: string
          pipeline_id: string
          stage_id: string
          status: Database["public"]["Enums"]["form_endpoint_status"]
          turnstile_action: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          allowed_hostnames: string[]
          answers_config?: Json
          capture_mode: Database["public"]["Enums"]["form_capture_mode"]
          contract_version?: number
          created_at?: string
          created_by: string
          disabled_at?: string | null
          disabled_by?: string | null
          id?: string
          initial_activity_due_minutes: number
          initial_activity_type: Database["public"]["Enums"]["activity_type"]
          legal_area: string
          name: string
          pipeline_id: string
          stage_id: string
          status?: Database["public"]["Enums"]["form_endpoint_status"]
          turnstile_action: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          allowed_hostnames?: string[]
          answers_config?: Json
          capture_mode?: Database["public"]["Enums"]["form_capture_mode"]
          contract_version?: number
          created_at?: string
          created_by?: string
          disabled_at?: string | null
          disabled_by?: string | null
          id?: string
          initial_activity_due_minutes?: number
          initial_activity_type?: Database["public"]["Enums"]["activity_type"]
          legal_area?: string
          name?: string
          pipeline_id?: string
          stage_id?: string
          status?: Database["public"]["Enums"]["form_endpoint_status"]
          turnstile_action?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "form_endpoints_pipeline_same_workspace_fkey"
            columns: ["workspace_id", "pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "form_endpoints_stage_belongs_to_pipeline_fkey"
            columns: ["pipeline_id", "stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["pipeline_id", "id"]
          },
          {
            foreignKeyName: "form_endpoints_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_notes: {
        Row: {
          body: string
          created_at: string
          created_by: string
          id: string
          lead_id: string
          workspace_id: string
        }
        Insert: {
          body: string
          created_at?: string
          created_by: string
          id?: string
          lead_id: string
          workspace_id: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string
          id?: string
          lead_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_notes_lead_same_workspace_fkey"
            columns: ["workspace_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "lead_notes_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_values: {
        Row: {
          created_at: string
          estimated_value_cents: number | null
          lead_id: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          estimated_value_cents?: number | null
          lead_id: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          estimated_value_cents?: number | null
          lead_id?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_values_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: true
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_values_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          archived_at: string | null
          assigned_to: string | null
          contact_id: string
          created_at: string
          created_by: string
          id: string
          legal_area: string
          priority: Database["public"]["Enums"]["lead_priority"]
          status: Database["public"]["Enums"]["lead_status"]
          summary: string | null
          tags: string[]
          updated_at: string
          workspace_id: string
        }
        Insert: {
          archived_at?: string | null
          assigned_to?: string | null
          contact_id: string
          created_at?: string
          created_by: string
          id?: string
          legal_area: string
          priority?: Database["public"]["Enums"]["lead_priority"]
          status?: Database["public"]["Enums"]["lead_status"]
          summary?: string | null
          tags?: string[]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          archived_at?: string | null
          assigned_to?: string | null
          contact_id?: string
          created_at?: string
          created_by?: string
          id?: string
          legal_area?: string
          priority?: Database["public"]["Enums"]["lead_priority"]
          status?: Database["public"]["Enums"]["lead_status"]
          summary?: string | null
          tags?: string[]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_contact_same_workspace_fkey"
            columns: ["workspace_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "leads_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      lost_reasons: {
        Row: {
          active: boolean
          created_at: string
          id: string
          label: string
          position: number
          workspace_id: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          label: string
          position?: number
          workspace_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          label?: string
          position?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lost_reasons_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      memberships: {
        Row: {
          created_at: string
          id: string
          invited_by: string | null
          role: Database["public"]["Enums"]["membership_role"]
          status: Database["public"]["Enums"]["membership_status"]
          updated_at: string
          user_id: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          invited_by?: string | null
          role: Database["public"]["Enums"]["membership_role"]
          status?: Database["public"]["Enums"]["membership_status"]
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["membership_role"]
          status?: Database["public"]["Enums"]["membership_status"]
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      message_status_events: {
        Row: {
          applied: boolean
          error_code: string | null
          error_message: string | null
          event_wa_timestamp: string
          id: string
          message_id: string
          received_at: string
          status: Database["public"]["Enums"]["message_status"]
          workspace_id: string
        }
        Insert: {
          applied: boolean
          error_code?: string | null
          error_message?: string | null
          event_wa_timestamp: string
          id?: string
          message_id: string
          received_at?: string
          status: Database["public"]["Enums"]["message_status"]
          workspace_id: string
        }
        Update: {
          applied?: boolean
          error_code?: string | null
          error_message?: string | null
          event_wa_timestamp?: string
          id?: string
          message_id?: string
          received_at?: string
          status?: Database["public"]["Enums"]["message_status"]
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_status_events_message_same_workspace_fkey"
            columns: ["workspace_id", "message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "message_status_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body_text: string | null
          channel_id: string
          client_dedupe_key: string | null
          content_kind: string
          conversation_id: string
          created_at: string
          direction: Database["public"]["Enums"]["message_direction"]
          error_reason: string | null
          id: string
          origin: Database["public"]["Enums"]["whatsapp_message_origin"]
          origin_correlation_kind: string | null
          origin_correlation_ref: string | null
          origin_time_at: string | null
          origin_time_issue: string | null
          origin_time_source: string | null
          provider: Database["public"]["Enums"]["whatsapp_provider"] | null
          provider_cost_amount: number | null
          provider_cost_billable_amount: number | null
          provider_cost_category: string | null
          provider_cost_currency: string | null
          provider_cost_finality: string | null
          provider_external_id: string | null
          provider_message_id: string | null
          sender_classification: Database["public"]["Enums"]["whatsapp_sender_classification"]
          sent_by: string | null
          status: Database["public"]["Enums"]["message_status"]
          status_updated_at: string
          updated_at: string
          wa_message_id: string | null
          workspace_id: string
        }
        Insert: {
          body_text?: string | null
          channel_id: string
          client_dedupe_key?: string | null
          content_kind?: string
          conversation_id: string
          created_at?: string
          direction: Database["public"]["Enums"]["message_direction"]
          error_reason?: string | null
          id?: string
          origin: Database["public"]["Enums"]["whatsapp_message_origin"]
          origin_correlation_kind?: string | null
          origin_correlation_ref?: string | null
          origin_time_at?: string | null
          origin_time_issue?: string | null
          origin_time_source?: string | null
          provider?: Database["public"]["Enums"]["whatsapp_provider"] | null
          provider_cost_amount?: number | null
          provider_cost_billable_amount?: number | null
          provider_cost_category?: string | null
          provider_cost_currency?: string | null
          provider_cost_finality?: string | null
          provider_external_id?: string | null
          provider_message_id?: string | null
          sender_classification: Database["public"]["Enums"]["whatsapp_sender_classification"]
          sent_by?: string | null
          status: Database["public"]["Enums"]["message_status"]
          status_updated_at?: string
          updated_at?: string
          wa_message_id?: string | null
          workspace_id: string
        }
        Update: {
          body_text?: string | null
          channel_id?: string
          client_dedupe_key?: string | null
          content_kind?: string
          conversation_id?: string
          created_at?: string
          direction?: Database["public"]["Enums"]["message_direction"]
          error_reason?: string | null
          id?: string
          origin?: Database["public"]["Enums"]["whatsapp_message_origin"]
          origin_correlation_kind?: string | null
          origin_correlation_ref?: string | null
          origin_time_at?: string | null
          origin_time_issue?: string | null
          origin_time_source?: string | null
          provider?: Database["public"]["Enums"]["whatsapp_provider"] | null
          provider_cost_amount?: number | null
          provider_cost_billable_amount?: number | null
          provider_cost_category?: string | null
          provider_cost_currency?: string | null
          provider_cost_finality?: string | null
          provider_external_id?: string | null
          provider_message_id?: string | null
          sender_classification?: Database["public"]["Enums"]["whatsapp_sender_classification"]
          sent_by?: string | null
          status?: Database["public"]["Enums"]["message_status"]
          status_updated_at?: string
          updated_at?: string
          wa_message_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_channel_same_workspace_fkey"
            columns: ["workspace_id", "channel_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_channels"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "messages_conversation_same_workspace_fkey"
            columns: ["workspace_id", "conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "messages_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunities: {
        Row: {
          created_at: string
          created_by: string
          fee_model: Database["public"]["Enums"]["fee_model"] | null
          forecast_date: string | null
          id: string
          lead_id: string
          lock_version: number
          lost_followup_date: string | null
          lost_note: string | null
          lost_reason_id: string | null
          pipeline_id: string
          probability: number | null
          signed_at: string | null
          stage_entered_at: string
          stage_id: string
          status: Database["public"]["Enums"]["opportunity_status"]
          updated_at: string
          value_cents: number | null
          won_at: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          fee_model?: Database["public"]["Enums"]["fee_model"] | null
          forecast_date?: string | null
          id?: string
          lead_id: string
          lock_version?: number
          lost_followup_date?: string | null
          lost_note?: string | null
          lost_reason_id?: string | null
          pipeline_id: string
          probability?: number | null
          signed_at?: string | null
          stage_entered_at?: string
          stage_id: string
          status?: Database["public"]["Enums"]["opportunity_status"]
          updated_at?: string
          value_cents?: number | null
          won_at?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          fee_model?: Database["public"]["Enums"]["fee_model"] | null
          forecast_date?: string | null
          id?: string
          lead_id?: string
          lock_version?: number
          lost_followup_date?: string | null
          lost_note?: string | null
          lost_reason_id?: string | null
          pipeline_id?: string
          probability?: number | null
          signed_at?: string | null
          stage_entered_at?: string
          stage_id?: string
          status?: Database["public"]["Enums"]["opportunity_status"]
          updated_at?: string
          value_cents?: number | null
          won_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunities_lead_same_workspace_fkey"
            columns: ["workspace_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "opportunities_lost_reason_same_workspace_fkey"
            columns: ["workspace_id", "lost_reason_id"]
            isOneToOne: false
            referencedRelation: "lost_reasons"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "opportunities_pipeline_same_workspace_fkey"
            columns: ["workspace_id", "pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "opportunities_stage_belongs_to_pipeline_fkey"
            columns: ["pipeline_id", "stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["pipeline_id", "id"]
          },
          {
            foreignKeyName: "opportunities_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_case_numbers: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          assigned_via: string
          number: number
          opportunity_id: string
          workspace_id: string
        }
        Insert: {
          assigned_at?: string
          assigned_by?: string | null
          assigned_via: string
          number: number
          opportunity_id: string
          workspace_id: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string | null
          assigned_via?: string
          number?: number
          opportunity_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_case_numbers_opportunity_fkey"
            columns: ["workspace_id", "opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "opportunity_case_numbers_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_requirement_values: {
        Row: {
          filled_at: string
          id: string
          opportunity_id: string
          requirement_id: string
          updated_at: string
          value_bool: boolean | null
          value_text: string | null
          workspace_id: string
        }
        Insert: {
          filled_at?: string
          id?: string
          opportunity_id: string
          requirement_id: string
          updated_at?: string
          value_bool?: boolean | null
          value_text?: string | null
          workspace_id: string
        }
        Update: {
          filled_at?: string
          id?: string
          opportunity_id?: string
          requirement_id?: string
          updated_at?: string
          value_bool?: boolean | null
          value_text?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_requirement_values_opportunity_same_workspace_fkey"
            columns: ["workspace_id", "opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "opportunity_requirement_values_requirement_same_workspace_fkey"
            columns: ["workspace_id", "requirement_id"]
            isOneToOne: false
            referencedRelation: "stage_requirements"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "opportunity_requirement_values_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      outbox: {
        Row: {
          attempts: number
          created_at: string
          event_type: string
          id: string
          last_error_code: string | null
          lock_expires_at: string | null
          locked_at: string | null
          next_attempt_at: string
          published_at: string | null
          resolved_at: string | null
          resolved_reason: string | null
          state: Database["public"]["Enums"]["outbox_state"]
          updated_at: string
          webhook_event_id: string
          workspace_id: string
        }
        Insert: {
          attempts?: number
          created_at?: string
          event_type: string
          id?: string
          last_error_code?: string | null
          lock_expires_at?: string | null
          locked_at?: string | null
          next_attempt_at?: string
          published_at?: string | null
          resolved_at?: string | null
          resolved_reason?: string | null
          state?: Database["public"]["Enums"]["outbox_state"]
          updated_at?: string
          webhook_event_id: string
          workspace_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          event_type?: string
          id?: string
          last_error_code?: string | null
          lock_expires_at?: string | null
          locked_at?: string | null
          next_attempt_at?: string
          published_at?: string | null
          resolved_at?: string | null
          resolved_reason?: string | null
          state?: Database["public"]["Enums"]["outbox_state"]
          updated_at?: string
          webhook_event_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "outbox_event_same_workspace_fkey"
            columns: ["workspace_id", "webhook_event_id"]
            isOneToOne: false
            referencedRelation: "webhook_events"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "outbox_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      pipeline_stages: {
        Row: {
          color: string | null
          created_at: string
          id: string
          is_lost: boolean
          is_won: boolean
          name: string
          pipeline_id: string
          position: number
          updated_at: string
          workspace_id: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          is_lost?: boolean
          is_won?: boolean
          name: string
          pipeline_id: string
          position: number
          updated_at?: string
          workspace_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          is_lost?: boolean
          is_won?: boolean
          name?: string
          pipeline_id?: string
          position?: number
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipeline_stages_pipeline_same_workspace_fkey"
            columns: ["workspace_id", "pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "pipeline_stages_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      pipelines: {
        Row: {
          created_at: string
          created_by: string
          id: string
          is_default: boolean
          name: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          is_default?: boolean
          name: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          is_default?: boolean
          name?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipelines_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      privacy_exports: {
        Row: {
          contact_id: string
          failure_code: string | null
          finished_at: string | null
          format_version: string
          id: string
          requested_at: string
          requested_by: string | null
          status: string
          workspace_id: string
        }
        Insert: {
          contact_id: string
          failure_code?: string | null
          finished_at?: string | null
          format_version: string
          id?: string
          requested_at?: string
          requested_by?: string | null
          status?: string
          workspace_id: string
        }
        Update: {
          contact_id?: string
          failure_code?: string | null
          finished_at?: string | null
          format_version?: string
          id?: string
          requested_at?: string
          requested_by?: string | null
          status?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "privacy_exports_contact_fkey"
            columns: ["workspace_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "privacy_exports_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_exports_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      privacy_legal_holds: {
        Row: {
          contact_id: string
          created_at: string
          created_by: string | null
          id: string
          reason_code: string
          released_at: string | null
          released_by: string | null
          status: string
          workspace_id: string
        }
        Insert: {
          contact_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          reason_code: string
          released_at?: string | null
          released_by?: string | null
          status?: string
          workspace_id: string
        }
        Update: {
          contact_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          reason_code?: string
          released_at?: string | null
          released_by?: string | null
          status?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "privacy_legal_holds_contact_fkey"
            columns: ["workspace_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "privacy_legal_holds_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_legal_holds_released_by_fkey"
            columns: ["released_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_legal_holds_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      privacy_retention_checks: {
        Row: {
          checked_at: string
          contact_id: string
          workspace_id: string
        }
        Insert: {
          checked_at?: string
          contact_id: string
          workspace_id: string
        }
        Update: {
          checked_at?: string
          contact_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "privacy_retention_checks_contact_fkey"
            columns: ["workspace_id", "contact_id"]
            isOneToOne: true
            referencedRelation: "contacts"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      proposal_documents: {
        Row: {
          byte_size: number | null
          checksum_sha256: string | null
          error_code: string | null
          id: string
          proposal_id: string
          requested_at: string
          requested_by: string
          resolved_at: string | null
          status: Database["public"]["Enums"]["proposal_document_status"]
          storage_path: string
          version: number
          workspace_id: string
        }
        Insert: {
          byte_size?: number | null
          checksum_sha256?: string | null
          error_code?: string | null
          id?: string
          proposal_id: string
          requested_at?: string
          requested_by: string
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["proposal_document_status"]
          storage_path: string
          version: number
          workspace_id: string
        }
        Update: {
          byte_size?: number | null
          checksum_sha256?: string | null
          error_code?: string | null
          id?: string
          proposal_id?: string
          requested_at?: string
          requested_by?: string
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["proposal_document_status"]
          storage_path?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "proposal_documents_proposal_same_workspace_fkey"
            columns: ["workspace_id", "proposal_id"]
            isOneToOne: false
            referencedRelation: "proposals"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "proposal_documents_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      proposal_email_sends: {
        Row: {
          caused_status_transition: boolean
          document_id: string
          error_code: string | null
          id: string
          idempotency_key: string
          proposal_id: string
          provider_message_id: string | null
          requested_at: string
          requested_by: string
          resolved_at: string | null
          status: Database["public"]["Enums"]["proposal_email_send_status"]
          to_email: string
          workspace_id: string
        }
        Insert: {
          caused_status_transition?: boolean
          document_id: string
          error_code?: string | null
          id?: string
          idempotency_key: string
          proposal_id: string
          provider_message_id?: string | null
          requested_at?: string
          requested_by: string
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["proposal_email_send_status"]
          to_email: string
          workspace_id: string
        }
        Update: {
          caused_status_transition?: boolean
          document_id?: string
          error_code?: string | null
          id?: string
          idempotency_key?: string
          proposal_id?: string
          provider_message_id?: string | null
          requested_at?: string
          requested_by?: string
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["proposal_email_send_status"]
          to_email?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "proposal_email_sends_document_same_workspace_fkey"
            columns: ["workspace_id", "document_id"]
            isOneToOne: false
            referencedRelation: "proposal_documents"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "proposal_email_sends_proposal_same_workspace_fkey"
            columns: ["workspace_id", "proposal_id"]
            isOneToOne: false
            referencedRelation: "proposals"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "proposal_email_sends_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      proposal_number_counters: {
        Row: {
          last_value: number
          workspace_id: string
          year: number
        }
        Insert: {
          last_value: number
          workspace_id: string
          year: number
        }
        Update: {
          last_value?: number
          workspace_id?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "proposal_number_counters_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      proposals: {
        Row: {
          created_at: string
          created_by: string
          decided_at: string | null
          decision_note: string | null
          fee_model: Database["public"]["Enums"]["fee_model"]
          id: string
          lead_id: string
          lock_version: number
          number: string
          opportunity_id: string
          sent_at: string | null
          sent_channels: Database["public"]["Enums"]["proposal_channel"][]
          status: Database["public"]["Enums"]["proposal_status"]
          updated_at: string
          value_cents: number
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          decided_at?: string | null
          decision_note?: string | null
          fee_model: Database["public"]["Enums"]["fee_model"]
          id?: string
          lead_id: string
          lock_version?: number
          number: string
          opportunity_id: string
          sent_at?: string | null
          sent_channels?: Database["public"]["Enums"]["proposal_channel"][]
          status?: Database["public"]["Enums"]["proposal_status"]
          updated_at?: string
          value_cents: number
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          decided_at?: string | null
          decision_note?: string | null
          fee_model?: Database["public"]["Enums"]["fee_model"]
          id?: string
          lead_id?: string
          lock_version?: number
          number?: string
          opportunity_id?: string
          sent_at?: string | null
          sent_channels?: Database["public"]["Enums"]["proposal_channel"][]
          status?: Database["public"]["Enums"]["proposal_status"]
          updated_at?: string
          value_cents?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "proposals_lead_same_workspace_fkey"
            columns: ["workspace_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "proposals_opportunity_same_workspace_fkey"
            columns: ["workspace_id", "opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "proposals_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      sensitive_data_access: {
        Row: {
          actor_user_id: string | null
          contact_id: string
          created_at: string
          field: string
          id: string
          reason: string | null
          workspace_id: string
        }
        Insert: {
          actor_user_id?: string | null
          contact_id: string
          created_at?: string
          field: string
          id?: string
          reason?: string | null
          workspace_id: string
        }
        Update: {
          actor_user_id?: string | null
          contact_id?: string
          created_at?: string
          field?: string
          id?: string
          reason?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sensitive_data_access_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sensitive_data_access_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      service_type_steps: {
        Row: {
          id: string
          name: string
          position: number
          service_type_id: string
          workspace_id: string
        }
        Insert: {
          id?: string
          name: string
          position: number
          service_type_id: string
          workspace_id: string
        }
        Update: {
          id?: string
          name?: string
          position?: number
          service_type_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_type_steps_type_fkey"
            columns: ["workspace_id", "service_type_id"]
            isOneToOne: false
            referencedRelation: "service_types"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      service_types: {
        Row: {
          archived_at: string | null
          archived_by: string | null
          created_at: string
          created_by: string
          id: string
          name: string
          suggestion_code: string | null
          updated_at: string
          version: number
          workspace_id: string
        }
        Insert: {
          archived_at?: string | null
          archived_by?: string | null
          created_at?: string
          created_by: string
          id?: string
          name: string
          suggestion_code?: string | null
          updated_at?: string
          version?: number
          workspace_id: string
        }
        Update: {
          archived_at?: string | null
          archived_by?: string | null
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          suggestion_code?: string | null
          updated_at?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_types_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      stage_auto_activity_rules: {
        Row: {
          activity_type: Database["public"]["Enums"]["activity_type"]
          assignee_rule: Database["public"]["Enums"]["activity_assignee_rule"]
          created_at: string
          created_by: string
          due_offset_hours: number
          id: string
          stage_id: string
          title: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          activity_type: Database["public"]["Enums"]["activity_type"]
          assignee_rule?: Database["public"]["Enums"]["activity_assignee_rule"]
          created_at?: string
          created_by: string
          due_offset_hours?: number
          id?: string
          stage_id: string
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          activity_type?: Database["public"]["Enums"]["activity_type"]
          assignee_rule?: Database["public"]["Enums"]["activity_assignee_rule"]
          created_at?: string
          created_by?: string
          due_offset_hours?: number
          id?: string
          stage_id?: string
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stage_auto_activity_rules_stage_same_workspace_fkey"
            columns: ["workspace_id", "stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "stage_auto_activity_rules_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      stage_requirements: {
        Row: {
          created_at: string
          field_type: Database["public"]["Enums"]["stage_requirement_type"]
          hint: string | null
          id: string
          label: string
          position: number
          required_for_win: boolean
          stage_id: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          field_type: Database["public"]["Enums"]["stage_requirement_type"]
          hint?: string | null
          id?: string
          label: string
          position?: number
          required_for_win?: boolean
          stage_id: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          field_type?: Database["public"]["Enums"]["stage_requirement_type"]
          hint?: string | null
          id?: string
          label?: string
          position?: number
          required_for_win?: boolean
          stage_id?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stage_requirements_stage_same_workspace_fkey"
            columns: ["workspace_id", "stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "stage_requirements_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      stage_transitions: {
        Row: {
          actor_user_id: string
          from_stage_id: string | null
          id: string
          occurred_at: string
          opportunity_id: string
          seconds_in_previous_stage: number | null
          to_stage_id: string
          workspace_id: string
        }
        Insert: {
          actor_user_id: string
          from_stage_id?: string | null
          id?: string
          occurred_at?: string
          opportunity_id: string
          seconds_in_previous_stage?: number | null
          to_stage_id: string
          workspace_id: string
        }
        Update: {
          actor_user_id?: string
          from_stage_id?: string | null
          id?: string
          occurred_at?: string
          opportunity_id?: string
          seconds_in_previous_stage?: number | null
          to_stage_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stage_transitions_opportunity_same_workspace_fkey"
            columns: ["workspace_id", "opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "stage_transitions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      status_extractor_batches: {
        Row: {
          candidate_count: number
          claim_count: number
          claimed_at: string
          conversation_id: string
          extractor_ref: string
          finished_at: string | null
          id: string
          latest_message_created_at: string
          latest_message_id: string
          outcome: string | null
          state: string
          workspace_id: string
        }
        Insert: {
          candidate_count: number
          claim_count?: number
          claimed_at?: string
          conversation_id: string
          extractor_ref: string
          finished_at?: string | null
          id?: string
          latest_message_created_at: string
          latest_message_id: string
          outcome?: string | null
          state: string
          workspace_id: string
        }
        Update: {
          candidate_count?: number
          claim_count?: number
          claimed_at?: string
          conversation_id?: string
          extractor_ref?: string
          finished_at?: string | null
          id?: string
          latest_message_created_at?: string
          latest_message_id?: string
          outcome?: string | null
          state?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "status_extractor_batches_conversation_fkey"
            columns: ["workspace_id", "conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "status_extractor_batches_message_fkey"
            columns: ["workspace_id", "latest_message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "status_extractor_batches_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      status_extractor_read_grants: {
        Row: {
          activation_ref: string
          enabled_at: string
          expires_at: string
          workspace_id: string
        }
        Insert: {
          activation_ref: string
          enabled_at?: string
          expires_at: string
          workspace_id: string
        }
        Update: {
          activation_ref?: string
          enabled_at?: string
          expires_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "status_extractor_read_grants_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      status_track_automation_decision_evidence: {
        Row: {
          decision_id: string
          kind: string
          message_id: string
          verdict: string
          workspace_id: string
        }
        Insert: {
          decision_id: string
          kind: string
          message_id: string
          verdict: string
          workspace_id: string
        }
        Update: {
          decision_id?: string
          kind?: string
          message_id?: string
          verdict?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "status_track_automation_decision_evidence_decision_fkey"
            columns: ["workspace_id", "decision_id"]
            isOneToOne: false
            referencedRelation: "status_track_automation_decisions"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "status_track_automation_decision_evidence_message_fkey"
            columns: ["workspace_id", "message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      status_track_automation_decisions: {
        Row: {
          change: string
          conversation_id: string
          decided_at: string
          event_id: string | null
          event_source: string | null
          evidence_count: number
          evidence_origin_max: string | null
          expected_version: number
          extractor_ref: string | null
          id: string
          idempotency_key: string
          opportunity_id: string | null
          outcome: string
          reason: string | null
          request_fingerprint: string
          step_id: string | null
          to_status: string | null
          track: Database["public"]["Enums"]["status_track_kind"]
          track_id: string | null
          track_version: number | null
          workspace_id: string
        }
        Insert: {
          change: string
          conversation_id: string
          decided_at?: string
          event_id?: string | null
          event_source?: string | null
          evidence_count: number
          evidence_origin_max?: string | null
          expected_version: number
          extractor_ref?: string | null
          id?: string
          idempotency_key: string
          opportunity_id?: string | null
          outcome: string
          reason?: string | null
          request_fingerprint: string
          step_id?: string | null
          to_status?: string | null
          track: Database["public"]["Enums"]["status_track_kind"]
          track_id?: string | null
          track_version?: number | null
          workspace_id: string
        }
        Update: {
          change?: string
          conversation_id?: string
          decided_at?: string
          event_id?: string | null
          event_source?: string | null
          evidence_count?: number
          evidence_origin_max?: string | null
          expected_version?: number
          extractor_ref?: string | null
          id?: string
          idempotency_key?: string
          opportunity_id?: string | null
          outcome?: string
          reason?: string | null
          request_fingerprint?: string
          step_id?: string | null
          to_status?: string | null
          track?: Database["public"]["Enums"]["status_track_kind"]
          track_id?: string | null
          track_version?: number | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "status_track_automation_decisions_conversation_fkey"
            columns: ["workspace_id", "conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "status_track_automation_decisions_opportunity_fkey"
            columns: ["workspace_id", "opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "status_track_automation_decisions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      status_track_automation_gate: {
        Row: {
          activation_ref: string | null
          enabled: boolean
          enabled_at: string | null
          singleton: boolean
        }
        Insert: {
          activation_ref?: string | null
          enabled?: boolean
          enabled_at?: string | null
          singleton?: boolean
        }
        Update: {
          activation_ref?: string | null
          enabled?: boolean
          enabled_at?: string | null
          singleton?: boolean
        }
        Relationships: []
      }
      status_track_event_evidence: {
        Row: {
          event_id: string
          message_id: string
          workspace_id: string
        }
        Insert: {
          event_id: string
          message_id: string
          workspace_id: string
        }
        Update: {
          event_id?: string
          message_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "status_track_event_evidence_event_fkey"
            columns: ["workspace_id", "event_id"]
            isOneToOne: false
            referencedRelation: "status_track_events"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "status_track_event_evidence_message_fkey"
            columns: ["workspace_id", "message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "status_track_event_evidence_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      status_track_events: {
        Row: {
          actor_kind: string
          actor_user_id: string | null
          automation_decision_id: string | null
          event: string
          evidence_count: number
          from_status: string | null
          from_version: number
          id: string
          idempotency_key: string | null
          occurred_at: string
          to_status: string | null
          to_version: number
          track_id: string
          workspace_id: string
        }
        Insert: {
          actor_kind?: string
          actor_user_id?: string | null
          automation_decision_id?: string | null
          event: string
          evidence_count?: number
          from_status?: string | null
          from_version: number
          id?: string
          idempotency_key?: string | null
          occurred_at?: string
          to_status?: string | null
          to_version: number
          track_id: string
          workspace_id: string
        }
        Update: {
          actor_kind?: string
          actor_user_id?: string | null
          automation_decision_id?: string | null
          event?: string
          evidence_count?: number
          from_status?: string | null
          from_version?: number
          id?: string
          idempotency_key?: string | null
          occurred_at?: string
          to_status?: string | null
          to_version?: number
          track_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "status_track_events_track_same_workspace_fkey"
            columns: ["workspace_id", "track_id"]
            isOneToOne: false
            referencedRelation: "status_tracks"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "status_track_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      status_track_idempotency_keys: {
        Row: {
          created_at: string
          event_id: string
          idempotency_key: string
          source: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          event_id: string
          idempotency_key: string
          source: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          idempotency_key?: string
          source?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "status_track_idempotency_keys_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      status_tracks: {
        Row: {
          attendance_status:
            | Database["public"]["Enums"]["conversation_attendance_status"]
            | null
          automation_paused: boolean
          automation_paused_at: string | null
          automation_paused_by: string | null
          case_progress_status:
            | Database["public"]["Enums"]["case_progress_status"]
            | null
          conversation_id: string | null
          created_at: string
          id: string
          manual_decided_at: string | null
          opportunity_id: string | null
          track: Database["public"]["Enums"]["status_track_kind"]
          updated_at: string
          version: number
          workspace_id: string
        }
        Insert: {
          attendance_status?:
            | Database["public"]["Enums"]["conversation_attendance_status"]
            | null
          automation_paused?: boolean
          automation_paused_at?: string | null
          automation_paused_by?: string | null
          case_progress_status?:
            | Database["public"]["Enums"]["case_progress_status"]
            | null
          conversation_id?: string | null
          created_at?: string
          id?: string
          manual_decided_at?: string | null
          opportunity_id?: string | null
          track: Database["public"]["Enums"]["status_track_kind"]
          updated_at?: string
          version?: number
          workspace_id: string
        }
        Update: {
          attendance_status?:
            | Database["public"]["Enums"]["conversation_attendance_status"]
            | null
          automation_paused?: boolean
          automation_paused_at?: string | null
          automation_paused_by?: string | null
          case_progress_status?:
            | Database["public"]["Enums"]["case_progress_status"]
            | null
          conversation_id?: string | null
          created_at?: string
          id?: string
          manual_decided_at?: string | null
          opportunity_id?: string | null
          track?: Database["public"]["Enums"]["status_track_kind"]
          updated_at?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "status_tracks_conversation_same_workspace_fkey"
            columns: ["workspace_id", "conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "status_tracks_opportunity_same_workspace_fkey"
            columns: ["workspace_id", "opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "status_tracks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      touchpoint_demand_links: {
        Row: {
          action: Database["public"]["Enums"]["touchpoint_link_action"]
          actor_user_id: string | null
          created_at: string
          id: string
          opportunity_id: string | null
          reason: string | null
          supersedes_id: string | null
          touchpoint_id: string
          workspace_id: string
        }
        Insert: {
          action: Database["public"]["Enums"]["touchpoint_link_action"]
          actor_user_id?: string | null
          created_at?: string
          id?: string
          opportunity_id?: string | null
          reason?: string | null
          supersedes_id?: string | null
          touchpoint_id: string
          workspace_id: string
        }
        Update: {
          action?: Database["public"]["Enums"]["touchpoint_link_action"]
          actor_user_id?: string | null
          created_at?: string
          id?: string
          opportunity_id?: string | null
          reason?: string | null
          supersedes_id?: string | null
          touchpoint_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "touchpoint_demand_links_opportunity_same_workspace_fkey"
            columns: ["workspace_id", "opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "touchpoint_demand_links_supersedes_same_chain_fkey"
            columns: ["workspace_id", "touchpoint_id", "supersedes_id"]
            isOneToOne: false
            referencedRelation: "touchpoint_demand_links"
            referencedColumns: ["workspace_id", "touchpoint_id", "id"]
          },
          {
            foreignKeyName: "touchpoint_demand_links_touchpoint_same_workspace_fkey"
            columns: ["workspace_id", "touchpoint_id"]
            isOneToOne: false
            referencedRelation: "touchpoints"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "touchpoint_demand_links_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      touchpoints: {
        Row: {
          campaign: string | null
          channel: string
          consent_evidence_id: string | null
          contact_id: string
          content: string | null
          created_at: string
          fbclid: string | null
          form_endpoint_id: string | null
          gclid: string | null
          id: string
          landing_url: string | null
          lead_id: string | null
          medium: string | null
          normalized_occurred_at: string
          occurred_at: string | null
          opportunity_id: string | null
          position: number
          received_at: string
          referrer: string | null
          source: string | null
          term: string | null
          webhook_event_id: string | null
          workspace_id: string
        }
        Insert: {
          campaign?: string | null
          channel: string
          consent_evidence_id?: string | null
          contact_id: string
          content?: string | null
          created_at?: string
          fbclid?: string | null
          form_endpoint_id?: string | null
          gclid?: string | null
          id?: string
          landing_url?: string | null
          lead_id?: string | null
          medium?: string | null
          normalized_occurred_at: string
          occurred_at?: string | null
          opportunity_id?: string | null
          position: number
          received_at: string
          referrer?: string | null
          source?: string | null
          term?: string | null
          webhook_event_id?: string | null
          workspace_id: string
        }
        Update: {
          campaign?: string | null
          channel?: string
          consent_evidence_id?: string | null
          contact_id?: string
          content?: string | null
          created_at?: string
          fbclid?: string | null
          form_endpoint_id?: string | null
          gclid?: string | null
          id?: string
          landing_url?: string | null
          lead_id?: string | null
          medium?: string | null
          normalized_occurred_at?: string
          occurred_at?: string | null
          opportunity_id?: string | null
          position?: number
          received_at?: string
          referrer?: string | null
          source?: string | null
          term?: string | null
          webhook_event_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "touchpoints_consent_evidence_same_workspace_fkey"
            columns: ["workspace_id", "consent_evidence_id"]
            isOneToOne: false
            referencedRelation: "consent_evidence"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "touchpoints_contact_same_workspace_fkey"
            columns: ["workspace_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "touchpoints_endpoint_same_workspace_fkey"
            columns: ["workspace_id", "form_endpoint_id"]
            isOneToOne: false
            referencedRelation: "form_endpoints"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "touchpoints_event_same_workspace_fkey"
            columns: ["workspace_id", "webhook_event_id"]
            isOneToOne: false
            referencedRelation: "webhook_events"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "touchpoints_lead_same_workspace_fkey"
            columns: ["workspace_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "touchpoints_opportunity_same_lead_fkey"
            columns: ["workspace_id", "opportunity_id", "lead_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["workspace_id", "id", "lead_id"]
          },
          {
            foreignKeyName: "touchpoints_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      webhook_events: {
        Row: {
          answers_config_snapshot: Json
          attempts: number
          content_hash: string
          created_at: string
          expires_at: string
          expiring_alerted_at: string | null
          form_endpoint_id: string
          id: string
          last_error_code: string | null
          normalization_code: string
          normalized_occurred_at: string
          occurred_at: string | null
          payload_algorithm: string | null
          payload_auth_tag: string | null
          payload_ciphertext: string | null
          payload_iv: string | null
          payload_key_version: string | null
          payload_sanitized: Json | null
          processed_at: string | null
          public_protocol: string
          purged_at: string | null
          received_at: string
          result_activity_id: string | null
          result_contact_id: string | null
          result_lead_id: string | null
          result_opportunity_id: string | null
          result_touchpoint_id: string | null
          source_event_id: string
          status: Database["public"]["Enums"]["webhook_event_status"]
          stuck_after: string
          stuck_alerted_at: string | null
          workspace_id: string
        }
        Insert: {
          answers_config_snapshot?: Json
          attempts?: number
          content_hash: string
          created_at?: string
          expires_at: string
          expiring_alerted_at?: string | null
          form_endpoint_id: string
          id?: string
          last_error_code?: string | null
          normalization_code: string
          normalized_occurred_at: string
          occurred_at?: string | null
          payload_algorithm?: string | null
          payload_auth_tag?: string | null
          payload_ciphertext?: string | null
          payload_iv?: string | null
          payload_key_version?: string | null
          payload_sanitized?: Json | null
          processed_at?: string | null
          public_protocol: string
          purged_at?: string | null
          received_at?: string
          result_activity_id?: string | null
          result_contact_id?: string | null
          result_lead_id?: string | null
          result_opportunity_id?: string | null
          result_touchpoint_id?: string | null
          source_event_id: string
          status?: Database["public"]["Enums"]["webhook_event_status"]
          stuck_after: string
          stuck_alerted_at?: string | null
          workspace_id: string
        }
        Update: {
          answers_config_snapshot?: Json
          attempts?: number
          content_hash?: string
          created_at?: string
          expires_at?: string
          expiring_alerted_at?: string | null
          form_endpoint_id?: string
          id?: string
          last_error_code?: string | null
          normalization_code?: string
          normalized_occurred_at?: string
          occurred_at?: string | null
          payload_algorithm?: string | null
          payload_auth_tag?: string | null
          payload_ciphertext?: string | null
          payload_iv?: string | null
          payload_key_version?: string | null
          payload_sanitized?: Json | null
          processed_at?: string | null
          public_protocol?: string
          purged_at?: string | null
          received_at?: string
          result_activity_id?: string | null
          result_contact_id?: string | null
          result_lead_id?: string | null
          result_opportunity_id?: string | null
          result_touchpoint_id?: string | null
          source_event_id?: string
          status?: Database["public"]["Enums"]["webhook_event_status"]
          stuck_after?: string
          stuck_alerted_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_events_endpoint_same_workspace_fkey"
            columns: ["workspace_id", "form_endpoint_id"]
            isOneToOne: false
            referencedRelation: "form_endpoints"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "webhook_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_channel_credentials: {
        Row: {
          channel_id: string
          ciphertext: string
          created_at: string
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          key_version: string
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          purpose: Database["public"]["Enums"]["whatsapp_credential_purpose"]
          updated_at: string
          workspace_id: string
        }
        Insert: {
          channel_id: string
          ciphertext: string
          created_at?: string
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          key_version: string
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          purpose: Database["public"]["Enums"]["whatsapp_credential_purpose"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          channel_id?: string
          ciphertext?: string
          created_at?: string
          environment?: Database["public"]["Enums"]["whatsapp_environment"]
          key_version?: string
          provider?: Database["public"]["Enums"]["whatsapp_provider"]
          purpose?: Database["public"]["Enums"]["whatsapp_credential_purpose"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_channel_credentials_channel_identity_fkey"
            columns: ["workspace_id", "channel_id", "environment", "provider"]
            isOneToOne: false
            referencedRelation: "whatsapp_channels"
            referencedColumns: ["workspace_id", "id", "environment", "provider"]
          },
          {
            foreignKeyName: "whatsapp_channel_credentials_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_channel_events: {
        Row: {
          channel_id: string
          code: string | null
          created_at: string
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          id: string
          inbox_id: string
          occurred_at: string
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          provider_event_id: string
          provider_type: string
          result: string
          scope: string
          workspace_id: string
        }
        Insert: {
          channel_id: string
          code?: string | null
          created_at?: string
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          id?: string
          inbox_id: string
          occurred_at: string
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          provider_event_id: string
          provider_type: string
          result: string
          scope: string
          workspace_id: string
        }
        Update: {
          channel_id?: string
          code?: string | null
          created_at?: string
          environment?: Database["public"]["Enums"]["whatsapp_environment"]
          id?: string
          inbox_id?: string
          occurred_at?: string
          provider?: Database["public"]["Enums"]["whatsapp_provider"]
          provider_event_id?: string
          provider_type?: string
          result?: string
          scope?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_channel_events_channel_identity_fkey"
            columns: ["workspace_id", "channel_id", "environment", "provider"]
            isOneToOne: false
            referencedRelation: "whatsapp_channels"
            referencedColumns: ["workspace_id", "id", "environment", "provider"]
          },
          {
            foreignKeyName: "whatsapp_channel_events_inbox_fkey"
            columns: [
              "inbox_id",
              "workspace_id",
              "channel_id",
              "environment",
              "provider",
              "provider_event_id",
            ]
            isOneToOne: false
            referencedRelation: "whatsapp_webhook_inbox"
            referencedColumns: [
              "id",
              "workspace_id",
              "channel_id",
              "environment",
              "provider",
              "provider_event_id",
            ]
          },
          {
            foreignKeyName: "whatsapp_channel_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_channels: {
        Row: {
          created_at: string
          created_by: string
          display_phone_number: string
          environment:
            | Database["public"]["Enums"]["whatsapp_environment"]
            | null
          id: string
          ingest_mode: string
          is_simulator: boolean
          label: string
          last_event_at: string | null
          phone_number_id: string | null
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          provider_account_ref: string | null
          provider_status_event_at: string | null
          routing_key: string
          send_enabled: boolean
          status: string
          status_changed_at: string | null
          updated_at: string
          webhook_route_id: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          display_phone_number: string
          environment?:
            | Database["public"]["Enums"]["whatsapp_environment"]
            | null
          id?: string
          ingest_mode?: string
          is_simulator?: boolean
          label: string
          last_event_at?: string | null
          phone_number_id?: string | null
          provider?: Database["public"]["Enums"]["whatsapp_provider"]
          provider_account_ref?: string | null
          provider_status_event_at?: string | null
          routing_key: string
          send_enabled?: boolean
          status?: string
          status_changed_at?: string | null
          updated_at?: string
          webhook_route_id?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          display_phone_number?: string
          environment?:
            | Database["public"]["Enums"]["whatsapp_environment"]
            | null
          id?: string
          ingest_mode?: string
          is_simulator?: boolean
          label?: string
          last_event_at?: string | null
          phone_number_id?: string | null
          provider?: Database["public"]["Enums"]["whatsapp_provider"]
          provider_account_ref?: string | null
          provider_status_event_at?: string | null
          routing_key?: string
          send_enabled?: boolean
          status?: string
          status_changed_at?: string | null
          updated_at?: string
          webhook_route_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_channels_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_effect_ledger: {
        Row: {
          channel_id: string
          effect: string
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          id: string
          inbox_id: string
          message_id: string | null
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          provider_event_id: string
          recorded_at: string
          workspace_id: string
        }
        Insert: {
          channel_id: string
          effect: string
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          id?: string
          inbox_id: string
          message_id?: string | null
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          provider_event_id: string
          recorded_at?: string
          workspace_id: string
        }
        Update: {
          channel_id?: string
          effect?: string
          environment?: Database["public"]["Enums"]["whatsapp_environment"]
          id?: string
          inbox_id?: string
          message_id?: string | null
          provider?: Database["public"]["Enums"]["whatsapp_provider"]
          provider_event_id?: string
          recorded_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_effect_ledger_channel_identity_fkey"
            columns: ["workspace_id", "channel_id", "environment", "provider"]
            isOneToOne: false
            referencedRelation: "whatsapp_channels"
            referencedColumns: ["workspace_id", "id", "environment", "provider"]
          },
          {
            foreignKeyName: "whatsapp_effect_ledger_inbox_fkey"
            columns: [
              "inbox_id",
              "workspace_id",
              "channel_id",
              "environment",
              "provider",
              "provider_event_id",
            ]
            isOneToOne: false
            referencedRelation: "whatsapp_webhook_inbox"
            referencedColumns: [
              "id",
              "workspace_id",
              "channel_id",
              "environment",
              "provider",
              "provider_event_id",
            ]
          },
          {
            foreignKeyName: "whatsapp_effect_ledger_message_fkey"
            columns: ["message_id", "workspace_id", "channel_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id", "workspace_id", "channel_id"]
          },
          {
            foreignKeyName: "whatsapp_effect_ledger_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_environment_keys: {
        Row: {
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          signing_key: string
          updated_at: string
        }
        Insert: {
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          signing_key: string
          updated_at?: string
        }
        Update: {
          environment?: Database["public"]["Enums"]["whatsapp_environment"]
          signing_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      whatsapp_identities: {
        Row: {
          bsuid_blind_index: string | null
          bsuid_ciphertext: string | null
          bsuid_key_version: string | null
          channel_id: string
          created_at: string
          environment:
            | Database["public"]["Enums"]["whatsapp_environment"]
            | null
          id: string
          phone_e164: string | null
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          updated_at: string
          workspace_id: string
        }
        Insert: {
          bsuid_blind_index?: string | null
          bsuid_ciphertext?: string | null
          bsuid_key_version?: string | null
          channel_id: string
          created_at?: string
          environment?:
            | Database["public"]["Enums"]["whatsapp_environment"]
            | null
          id?: string
          phone_e164?: string | null
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          bsuid_blind_index?: string | null
          bsuid_ciphertext?: string | null
          bsuid_key_version?: string | null
          channel_id?: string
          created_at?: string
          environment?:
            | Database["public"]["Enums"]["whatsapp_environment"]
            | null
          id?: string
          phone_e164?: string | null
          provider?: Database["public"]["Enums"]["whatsapp_provider"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_identities_channel_fkey"
            columns: ["workspace_id", "channel_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_channels"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "whatsapp_identities_channel_identity_fkey"
            columns: ["workspace_id", "channel_id", "environment", "provider"]
            isOneToOne: false
            referencedRelation: "whatsapp_channels"
            referencedColumns: ["workspace_id", "id", "environment", "provider"]
          },
          {
            foreignKeyName: "whatsapp_identities_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_internal_identities: {
        Row: {
          bsuid_blind_index: string | null
          bsuid_ciphertext: string | null
          bsuid_key_version: string | null
          channel_id: string
          created_at: string
          created_by: string
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          id: string
          is_active: boolean
          label: string
          phone_e164: string | null
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          updated_at: string
          workspace_id: string
        }
        Insert: {
          bsuid_blind_index?: string | null
          bsuid_ciphertext?: string | null
          bsuid_key_version?: string | null
          channel_id: string
          created_at?: string
          created_by: string
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          id?: string
          is_active?: boolean
          label: string
          phone_e164?: string | null
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          bsuid_blind_index?: string | null
          bsuid_ciphertext?: string | null
          bsuid_key_version?: string | null
          channel_id?: string
          created_at?: string
          created_by?: string
          environment?: Database["public"]["Enums"]["whatsapp_environment"]
          id?: string
          is_active?: boolean
          label?: string
          phone_e164?: string | null
          provider?: Database["public"]["Enums"]["whatsapp_provider"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_internal_identities_channel_identity_fkey"
            columns: ["workspace_id", "channel_id", "environment", "provider"]
            isOneToOne: false
            referencedRelation: "whatsapp_channels"
            referencedColumns: ["workspace_id", "id", "environment", "provider"]
          },
          {
            foreignKeyName: "whatsapp_internal_identities_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_outbox: {
        Row: {
          attempts: number
          channel_id: string
          client_dedupe_key: string
          conversation_id: string
          created_at: string
          created_by: string | null
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          error_code: string | null
          id: string
          kind: string
          lease_until: string | null
          message_id: string
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          provider_message_id: string | null
          sending_started_at: string | null
          state: string
          template_id: string | null
          template_params: string[] | null
          updated_at: string
          workspace_id: string
        }
        Insert: {
          attempts?: number
          channel_id: string
          client_dedupe_key: string
          conversation_id: string
          created_at?: string
          created_by?: string | null
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          error_code?: string | null
          id?: string
          kind: string
          lease_until?: string | null
          message_id: string
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          provider_message_id?: string | null
          sending_started_at?: string | null
          state?: string
          template_id?: string | null
          template_params?: string[] | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          attempts?: number
          channel_id?: string
          client_dedupe_key?: string
          conversation_id?: string
          created_at?: string
          created_by?: string | null
          environment?: Database["public"]["Enums"]["whatsapp_environment"]
          error_code?: string | null
          id?: string
          kind?: string
          lease_until?: string | null
          message_id?: string
          provider?: Database["public"]["Enums"]["whatsapp_provider"]
          provider_message_id?: string | null
          sending_started_at?: string | null
          state?: string
          template_id?: string | null
          template_params?: string[] | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_outbox_channel_identity_fkey"
            columns: ["workspace_id", "channel_id", "environment", "provider"]
            isOneToOne: false
            referencedRelation: "whatsapp_channels"
            referencedColumns: ["workspace_id", "id", "environment", "provider"]
          },
          {
            foreignKeyName: "whatsapp_outbox_conversation_fkey"
            columns: ["workspace_id", "conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "whatsapp_outbox_message_fkey"
            columns: ["message_id", "workspace_id", "channel_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id", "workspace_id", "channel_id"]
          },
          {
            foreignKeyName: "whatsapp_outbox_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_outbox_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_reconciler_runs: {
        Row: {
          candidates: number
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          failures: number
          finished_at: string
          id: string
          origin: string
          outcome: string
          published: number
          reserved: number
          skipped: number
          started_at: string
        }
        Insert: {
          candidates: number
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          failures: number
          finished_at: string
          id?: string
          origin: string
          outcome: string
          published: number
          reserved: number
          skipped: number
          started_at: string
        }
        Update: {
          candidates?: number
          environment?: Database["public"]["Enums"]["whatsapp_environment"]
          failures?: number
          finished_at?: string
          id?: string
          origin?: string
          outcome?: string
          published?: number
          reserved?: number
          skipped?: number
          started_at?: string
        }
        Relationships: []
      }
      whatsapp_templates: {
        Row: {
          body_text: string
          category: string
          channel_id: string
          created_at: string
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          id: string
          language: string
          name: string
          param_count: number
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          status: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          body_text: string
          category: string
          channel_id: string
          created_at?: string
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          id?: string
          language: string
          name: string
          param_count: number
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          status: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          body_text?: string
          category?: string
          channel_id?: string
          created_at?: string
          environment?: Database["public"]["Enums"]["whatsapp_environment"]
          id?: string
          language?: string
          name?: string
          param_count?: number
          provider?: Database["public"]["Enums"]["whatsapp_provider"]
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_templates_channel_identity_fkey"
            columns: ["workspace_id", "channel_id", "environment", "provider"]
            isOneToOne: false
            referencedRelation: "whatsapp_channels"
            referencedColumns: ["workspace_id", "id", "environment", "provider"]
          },
          {
            foreignKeyName: "whatsapp_templates_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_webhook_discards: {
        Row: {
          channel_id: string
          discard_count: number
          discard_day: string
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          last_discarded_at: string
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          reason: string
          workspace_id: string
        }
        Insert: {
          channel_id: string
          discard_count?: number
          discard_day: string
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          last_discarded_at: string
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          reason: string
          workspace_id: string
        }
        Update: {
          channel_id?: string
          discard_count?: number
          discard_day?: string
          environment?: Database["public"]["Enums"]["whatsapp_environment"]
          last_discarded_at?: string
          provider?: Database["public"]["Enums"]["whatsapp_provider"]
          reason?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_webhook_discards_channel_identity_fkey"
            columns: ["workspace_id", "channel_id", "environment", "provider"]
            isOneToOne: false
            referencedRelation: "whatsapp_channels"
            referencedColumns: ["workspace_id", "id", "environment", "provider"]
          },
          {
            foreignKeyName: "whatsapp_webhook_discards_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_webhook_inbox: {
        Row: {
          auth_tag: string | null
          body_sha256: string
          channel_id: string
          ciphertext: string | null
          claim_count: number
          claim_token: string | null
          claimed_at: string | null
          conflict_count: number
          disposition: string | null
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          error_code: string | null
          failed_at: string | null
          id: string
          ingest_mode: string
          key_version: string | null
          last_conflict_at: string | null
          last_conflict_sha256: string | null
          last_release_code: string | null
          last_released_at: string | null
          last_republish_error_code: string | null
          last_republished_at: string | null
          lease_until: string | null
          nonce: string | null
          processed_at: string | null
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          provider_event_id: string
          provider_event_type: string
          purged_at: string | null
          received_at: string
          reconcile_attempts: number
          reconcile_next_at: string | null
          reconcile_reserved_at: string | null
          reconcile_reserved_until: string | null
          reconcile_token: string | null
          retain_until: string
          state: string
          workspace_id: string
        }
        Insert: {
          auth_tag?: string | null
          body_sha256: string
          channel_id: string
          ciphertext?: string | null
          claim_count?: number
          claim_token?: string | null
          claimed_at?: string | null
          conflict_count?: number
          disposition?: string | null
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          error_code?: string | null
          failed_at?: string | null
          id?: string
          ingest_mode?: string
          key_version?: string | null
          last_conflict_at?: string | null
          last_conflict_sha256?: string | null
          last_release_code?: string | null
          last_released_at?: string | null
          last_republish_error_code?: string | null
          last_republished_at?: string | null
          lease_until?: string | null
          nonce?: string | null
          processed_at?: string | null
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          provider_event_id: string
          provider_event_type: string
          purged_at?: string | null
          received_at?: string
          reconcile_attempts?: number
          reconcile_next_at?: string | null
          reconcile_reserved_at?: string | null
          reconcile_reserved_until?: string | null
          reconcile_token?: string | null
          retain_until: string
          state?: string
          workspace_id: string
        }
        Update: {
          auth_tag?: string | null
          body_sha256?: string
          channel_id?: string
          ciphertext?: string | null
          claim_count?: number
          claim_token?: string | null
          claimed_at?: string | null
          conflict_count?: number
          disposition?: string | null
          environment?: Database["public"]["Enums"]["whatsapp_environment"]
          error_code?: string | null
          failed_at?: string | null
          id?: string
          ingest_mode?: string
          key_version?: string | null
          last_conflict_at?: string | null
          last_conflict_sha256?: string | null
          last_release_code?: string | null
          last_released_at?: string | null
          last_republish_error_code?: string | null
          last_republished_at?: string | null
          lease_until?: string | null
          nonce?: string | null
          processed_at?: string | null
          provider?: Database["public"]["Enums"]["whatsapp_provider"]
          provider_event_id?: string
          provider_event_type?: string
          purged_at?: string | null
          received_at?: string
          reconcile_attempts?: number
          reconcile_next_at?: string | null
          reconcile_reserved_at?: string | null
          reconcile_reserved_until?: string | null
          reconcile_token?: string | null
          retain_until?: string
          state?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_webhook_inbox_channel_identity_fkey"
            columns: ["workspace_id", "channel_id", "environment", "provider"]
            isOneToOne: false
            referencedRelation: "whatsapp_channels"
            referencedColumns: ["workspace_id", "id", "environment", "provider"]
          },
          {
            foreignKeyName: "whatsapp_webhook_inbox_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          cancelled_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          role: Database["public"]["Enums"]["membership_role"]
          status: Database["public"]["Enums"]["invitation_status"]
          token_hash: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          cancelled_at?: string | null
          created_at?: string
          email: string
          expires_at: string
          id?: string
          invited_by: string
          role: Database["public"]["Enums"]["membership_role"]
          status?: Database["public"]["Enums"]["invitation_status"]
          token_hash: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          cancelled_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          role?: Database["public"]["Enums"]["membership_role"]
          status?: Database["public"]["Enums"]["invitation_status"]
          token_hash?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_invitations_accepted_by_fkey"
            columns: ["accepted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_invitations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          address_city: string | null
          address_line: string | null
          address_uf: string | null
          address_zip: string | null
          cnpj: string | null
          created_at: string
          created_by: string
          id: string
          is_demo: boolean
          legal_name: string | null
          name: string
          oab_number: string | null
          oab_uf: string | null
          slug: string
          updated_at: string
        }
        Insert: {
          address_city?: string | null
          address_line?: string | null
          address_uf?: string | null
          address_zip?: string | null
          cnpj?: string | null
          created_at?: string
          created_by: string
          id?: string
          is_demo?: boolean
          legal_name?: string | null
          name: string
          oab_number?: string | null
          oab_uf?: string | null
          slug: string
          updated_at?: string
        }
        Update: {
          address_city?: string | null
          address_line?: string | null
          address_uf?: string | null
          address_zip?: string | null
          cnpj?: string | null
          created_at?: string
          created_by?: string
          id?: string
          is_demo?: boolean
          legal_name?: string | null
          name?: string
          oab_number?: string | null
          oab_uf?: string | null
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_workspace_invitation: {
        Args: { p_token: string }
        Returns: {
          created_at: string
          id: string
          invited_by: string | null
          role: Database["public"]["Enums"]["membership_role"]
          status: Database["public"]["Enums"]["membership_status"]
          updated_at: string
          user_id: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "memberships"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      activate_calendar_channel: {
        Args: {
          p_actor_user_id: string
          p_channel_id: string
          p_expires_at: string
          p_polling_only: boolean
          p_renew_at: string
          p_resource_id: string
        }
        Returns: undefined
      }
      add_case_note: {
        Args: {
          p_body: string
          p_idempotency_key: string
          p_opportunity_id: string
        }
        Returns: Json
      }
      add_contact_email: {
        Args: {
          p_contact_id: string
          p_is_primary?: boolean
          p_value_normalized: string
        }
        Returns: {
          contact_id: string
          created_at: string
          id: string
          is_primary: boolean
          source: string
          updated_at: string
          value_normalized: string
          verified_at: string | null
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "contact_emails"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      add_contact_phone: {
        Args: {
          p_contact_id: string
          p_is_primary?: boolean
          p_value_normalized: string
        }
        Returns: {
          contact_id: string
          created_at: string
          id: string
          is_primary: boolean
          source: string
          updated_at: string
          value_normalized: string
          verified_at: string | null
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "contact_phones"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      anonymize_privacy_contact: {
        Args: {
          p_actor_user_id: string
          p_contact_id: string
          p_workspace_id: string
        }
        Returns: Json
      }
      apply_case_service_plan: {
        Args: {
          p_current_step_position?: number
          p_expected_version: number
          p_idempotency_key?: string
          p_opportunity_id: string
          p_service_type_id: string
        }
        Returns: Json
      }
      apply_google_inbound_change: {
        Args: {
          p_actor_user_id: string
          p_conflicts: Json
          p_due_at: string
          p_expected_base_etag: string
          p_expected_version: number
          p_lease_id: string
          p_link_id: string
          p_state: Json
          p_title: string
        }
        Returns: Json
      }
      apply_google_values_to_activity: {
        Args: {
          p_activity_id: string
          p_actor_user_id: string
          p_conflicts?: Json
          p_due_at: string
          p_expected_version: number
          p_title: string
        }
        Returns: number
      }
      apply_message_status_event: {
        Args: {
          p_error_code?: string
          p_error_message?: string
          p_event_timestamp: string
          p_phone_number_id: string
          p_status: Database["public"]["Enums"]["message_status"]
          p_wa_message_id: string
        }
        Returns: Json
      }
      apply_status_track_automation: {
        Args: {
          p_change: string
          p_conversation_id: string
          p_evidence_message_ids: string[]
          p_expected_version: number
          p_extractor_ref?: string
          p_idempotency_key: string
          p_opportunity_id: string
          p_step_id: string
          p_to_status: string
          p_track: Database["public"]["Enums"]["status_track_kind"]
          p_workspace_id: string
        }
        Returns: Json
      }
      assign_lead: {
        Args: {
          p_assigned_to?: string
          p_expected_updated_at?: string
          p_lead_id: string
        }
        Returns: {
          archived_at: string | null
          assigned_to: string | null
          contact_id: string
          created_at: string
          created_by: string
          id: string
          legal_area: string
          priority: Database["public"]["Enums"]["lead_priority"]
          status: Database["public"]["Enums"]["lead_status"]
          summary: string | null
          tags: string[]
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "leads"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      assign_opportunity_case_number: {
        Args: { p_opportunity_id: string }
        Returns: Json
      }
      assistant_find_contact_matches: {
        Args: {
          p_email?: string
          p_name: string
          p_phone?: string
          p_workspace_id: string
        }
        Returns: Json
      }
      assistant_find_registration: {
        Args: {
          p_emails?: Json
          p_existing_contact_id?: string
          p_legal_area: string
          p_name: string
          p_phones?: Json
          p_request_id: string
          p_summary?: string
          p_workspace_id: string
        }
        Returns: Json
      }
      assistant_register_client: {
        Args: {
          p_emails?: Json
          p_existing_contact_id?: string
          p_legal_area: string
          p_name: string
          p_phones?: Json
          p_request_id: string
          p_summary?: string
          p_workspace_id: string
        }
        Returns: Json
      }
      assistant_reserve_model_call: {
        Args: {
          p_daily_limit: number
          p_user_id: string
          p_workspace_id: string
        }
        Returns: boolean
      }
      begin_calendar_channel: {
        Args: {
          p_actor_user_id: string
          p_calendar_id: string
          p_channel_id: string
          p_connection_id: string
          p_token_hash: string
        }
        Returns: string
      }
      begin_calendar_effect: {
        Args: {
          p_activity_id: string
          p_actor_user_id: string
          p_calendar_id?: string
          p_connection_id: string
          p_event_id?: string
          p_expected: Json
          p_operation: string
        }
        Returns: string
      }
      begin_calendar_oauth: {
        Args: {
          p_actor_user_id: string
          p_browser_hash: string
          p_key_version: string
          p_nonce_hash: string
          p_state_hash: string
          p_verifier_ciphertext: string
          p_workspace_id: string
        }
        Returns: string
      }
      begin_case_document: {
        Args: {
          p_actor_user_id: string
          p_declared_size: number
          p_declared_type: string
          p_idempotency_key: string
          p_name: string
          p_opportunity_id: string
        }
        Returns: Json
      }
      begin_case_document_abandon: {
        Args: {
          p_actor_user_id: string
          p_document_id: string
          p_error_code: string
        }
        Returns: Json
      }
      begin_case_document_removal: {
        Args: {
          p_actor_user_id: string
          p_document_id: string
          p_reason: string
        }
        Returns: Json
      }
      begin_proposal_document: {
        Args: { p_actor_user_id: string; p_proposal_id: string }
        Returns: {
          document_id: string
          storage_path: string
          version: number
        }[]
      }
      cancel_workspace_invitation: {
        Args: { p_invitation_id: string }
        Returns: undefined
      }
      case_document_cleanup_claim: { Args: { p_limit?: number }; Returns: Json }
      case_document_cleanup_complete: {
        Args: { p_cleanup_id: string }
        Returns: boolean
      }
      claim_calendar_channel_renewal: {
        Args: {
          p_actor_user_id: string
          p_channel_id: string
          p_lock_seconds?: number
        }
        Returns: boolean
      }
      claim_calendar_maintenance_batch: {
        Args: { p_limit?: number }
        Returns: Json
      }
      claim_calendar_scheduler_alert: {
        Args: {
          p_cooldown_minutes?: number
          p_kind: string
          p_scheduler: string
        }
        Returns: Json
      }
      claim_calendar_sync: {
        Args: {
          p_actor_user_id: string
          p_calendar_id: string
          p_connection_id: string
          p_lease_seconds?: number
        }
        Returns: Json
      }
      claim_outbox_batch: {
        Args: { p_limit?: number; p_lock_seconds?: number }
        Returns: Json
      }
      claim_status_extraction_batch: {
        Args: {
          p_candidate_count: number
          p_conversation_id: string
          p_extractor_ref: string
          p_latest_message_id: string
          p_workspace_id: string
        }
        Returns: Json
      }
      clear_contact_cpf_cnpj: {
        Args: { p_contact_id: string }
        Returns: undefined
      }
      complete_activity: {
        Args: { p_activity_id: string; p_lock_version: number }
        Returns: undefined
      }
      complete_case_service_step: {
        Args: {
          p_expected_version: number
          p_idempotency_key?: string
          p_next_current_step_id?: string
          p_opportunity_id: string
          p_step_id: string
        }
        Returns: Json
      }
      connect_calendar_account: {
        Args: {
          p_access_token_ciphertext: string
          p_access_token_expires_at: string
          p_actor_user_id: string
          p_google_account_email: string
          p_key_version: string
          p_refresh_token_ciphertext: string
          p_scopes: string[]
          p_workspace_id: string
        }
        Returns: string
      }
      connect_calendar_identity: {
        Args: {
          p_access_token_ciphertext: string
          p_access_token_expires_at: string
          p_actor_user_id: string
          p_google_account_email: string
          p_google_subject: string
          p_key_version: string
          p_oauth_client_id: string
          p_refresh_token_ciphertext: string
          p_scopes: string[]
          p_workspace_id: string
        }
        Returns: Json
      }
      consume_calendar_oauth: {
        Args: {
          p_actor_user_id: string
          p_browser_hash: string
          p_state_hash: string
          p_workspace_id: string
        }
        Returns: Json
      }
      contact_has_sensitive: {
        Args: { p_contact_id: string }
        Returns: boolean
      }
      correct_touchpoint_demand_link: {
        Args: {
          p_action: Database["public"]["Enums"]["touchpoint_link_action"]
          p_expected_current_link_id: string
          p_opportunity_id?: string
          p_reason?: string
          p_touchpoint_id: string
        }
        Returns: Json
      }
      create_activity: {
        Args: {
          p_assigned_to?: string
          p_due_date: string
          p_due_time?: string
          p_lead_id: string
          p_notes?: string
          p_opportunity_id?: string
          p_priority?: Database["public"]["Enums"]["lead_priority"]
          p_title: string
          p_type: Database["public"]["Enums"]["activity_type"]
        }
        Returns: string
      }
      create_automation_rule: {
        Args: {
          p_action_assignee_mode: string
          p_action_assignee_user_id?: string
          p_action_due_days: number
          p_action_priority: Database["public"]["Enums"]["lead_priority"]
          p_action_title: string
          p_cond_from_stage_id?: string
          p_cond_legal_area?: string
          p_cond_priority?: Database["public"]["Enums"]["lead_priority"]
          p_cond_to_stage_id?: string
          p_name: string
          p_trigger_type: string
          p_workspace_id: string
        }
        Returns: string
      }
      create_calendar_event_link: {
        Args: {
          p_activity_id: string
          p_actor_user_id: string
          p_connection_id: string
          p_event_id: string
        }
        Returns: string
      }
      create_contact: {
        Args: {
          p_city?: string
          p_cpf_blind_index_base64?: string
          p_cpf_ciphertext_base64?: string
          p_cpf_key_version?: string
          p_emails?: Json
          p_name: string
          p_phones?: Json
          p_preferred_channel?: Database["public"]["Enums"]["contact_channel"]
          p_type: Database["public"]["Enums"]["contact_type"]
          p_uf?: string
          p_workspace_id: string
        }
        Returns: {
          anonymized_at: string | null
          city: string | null
          created_at: string
          created_by: string
          id: string
          merged_into_contact_id: string | null
          name: string
          preferred_channel:
            | Database["public"]["Enums"]["contact_channel"]
            | null
          type: Database["public"]["Enums"]["contact_type"]
          uf: string | null
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "contacts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_custom_field: {
        Args: {
          p_entity_type: string
          p_field_type: string
          p_name: string
          p_options?: Json
          p_position?: number
          p_workspace_id: string
        }
        Returns: string
      }
      create_form_endpoint: {
        Args: {
          p_allowed_hostnames: string[]
          p_answers_config?: Json
          p_capture_mode: Database["public"]["Enums"]["form_capture_mode"]
          p_contract_version?: number
          p_initial_activity_due_minutes: number
          p_initial_activity_type: Database["public"]["Enums"]["activity_type"]
          p_legal_area: string
          p_name: string
          p_pipeline_id: string
          p_public_key: string
          p_stage_id: string
          p_turnstile_action: string
          p_workspace_id: string
        }
        Returns: Json
      }
      create_lead: {
        Args: {
          p_assigned_to?: string
          p_contact_id: string
          p_legal_area: string
          p_priority?: Database["public"]["Enums"]["lead_priority"]
          p_summary?: string
          p_tags?: string[]
          p_workspace_id: string
        }
        Returns: string
      }
      create_lead_note: {
        Args: { p_body: string; p_lead_id: string }
        Returns: string
      }
      create_lost_reason: {
        Args: { p_label: string; p_workspace_id: string }
        Returns: string
      }
      create_opportunity: {
        Args: {
          p_fee_model?: Database["public"]["Enums"]["fee_model"]
          p_forecast_date?: string
          p_lead_id: string
          p_pipeline_id?: string
          p_probability?: number
          p_stage_id?: string
          p_value_cents?: number
        }
        Returns: string
      }
      create_pipeline_stage: {
        Args: {
          p_color?: string
          p_name: string
          p_pipeline_id: string
          p_position?: number
        }
        Returns: string
      }
      create_privacy_legal_hold: {
        Args: {
          p_actor_user_id: string
          p_contact_id: string
          p_reason_code: string
          p_workspace_id: string
        }
        Returns: string
      }
      create_proposal: {
        Args: {
          p_fee_model: Database["public"]["Enums"]["fee_model"]
          p_opportunity_id: string
          p_value_cents: number
        }
        Returns: string
      }
      create_service_type: {
        Args: {
          p_name: string
          p_steps: string[]
          p_suggestion_code?: string
          p_workspace_id: string
        }
        Returns: Json
      }
      create_stage_requirement: {
        Args: {
          p_field_type: Database["public"]["Enums"]["stage_requirement_type"]
          p_hint?: string
          p_label: string
          p_position?: number
          p_required_for_win?: boolean
          p_stage_id: string
        }
        Returns: string
      }
      create_whatsapp_channel: {
        Args: {
          p_display_phone_number: string
          p_label: string
          p_phone_number_id: string
          p_workspace_id: string
        }
        Returns: {
          created_at: string
          created_by: string
          display_phone_number: string
          environment:
            | Database["public"]["Enums"]["whatsapp_environment"]
            | null
          id: string
          ingest_mode: string
          is_simulator: boolean
          label: string
          last_event_at: string | null
          phone_number_id: string | null
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          provider_account_ref: string | null
          provider_status_event_at: string | null
          routing_key: string
          send_enabled: boolean
          status: string
          status_changed_at: string | null
          updated_at: string
          webhook_route_id: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "whatsapp_channels"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_workspace_invitation: {
        Args: {
          p_email: string
          p_role: Database["public"]["Enums"]["membership_role"]
          p_workspace_id: string
        }
        Returns: {
          expires_at: string
          id: string
          token: string
        }[]
      }
      create_workspace_with_owner: {
        Args: { p_name: string; p_slug: string }
        Returns: {
          address_city: string | null
          address_line: string | null
          address_uf: string | null
          address_zip: string | null
          cnpj: string | null
          created_at: string
          created_by: string
          id: string
          is_demo: boolean
          legal_name: string | null
          name: string
          oab_number: string | null
          oab_uf: string | null
          slug: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "workspaces"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      deactivate_lost_reason: {
        Args: { p_lost_reason_id: string }
        Returns: undefined
      }
      decide_proposal: {
        Args: {
          p_decision: Database["public"]["Enums"]["proposal_status"]
          p_lock_version: number
          p_note?: string
          p_proposal_id: string
        }
        Returns: undefined
      }
      delete_activity: { Args: { p_activity_id: string }; Returns: undefined }
      delete_pipeline_stage: {
        Args: { p_stage_id: string }
        Returns: undefined
      }
      delete_stage_auto_activity_rule: {
        Args: { p_stage_id: string }
        Returns: undefined
      }
      delete_stage_requirement: {
        Args: { p_requirement_id: string }
        Returns: undefined
      }
      disconnect_calendar_connection: {
        Args: { p_actor_user_id: string; p_connection_id: string }
        Returns: undefined
      }
      dismiss_duplicate_candidate: {
        Args: { p_candidate_id: string }
        Returns: undefined
      }
      fail_proposal_document: {
        Args: {
          p_actor_user_id: string
          p_document_id: string
          p_error_code: string
        }
        Returns: undefined
      }
      finalize_case_document: {
        Args: {
          p_actor_user_id: string
          p_byte_size: number
          p_checksum_sha256: string
          p_content_type: string
          p_document_id: string
        }
        Returns: Json
      }
      finalize_case_document_abandon: {
        Args: { p_actor_user_id: string; p_document_id: string }
        Returns: boolean
      }
      finalize_case_document_removal: {
        Args: { p_actor_user_id: string; p_document_id: string }
        Returns: boolean
      }
      finalize_proposal_document: {
        Args: {
          p_actor_user_id: string
          p_byte_size: number
          p_checksum_sha256: string
          p_document_id: string
        }
        Returns: undefined
      }
      finish_calendar_link_recovery: {
        Args: {
          p_actor_user_id: string
          p_connection_id: string
          p_link_id: string
        }
        Returns: boolean
      }
      finish_calendar_scheduler_alert: {
        Args: { p_alert_id: string; p_error: string; p_status: string }
        Returns: undefined
      }
      finish_calendar_sync: {
        Args: {
          p_actor_user_id: string
          p_error: string
          p_full: boolean
          p_lease_id: string
          p_outcome: string
          p_sync_token: string
        }
        Returns: boolean
      }
      finish_privacy_export: {
        Args: {
          p_actor_user_id: string
          p_export_id: string
          p_failure_code?: string
          p_workspace_id: string
        }
        Returns: undefined
      }
      finish_status_extraction_batch: {
        Args: { p_batch_id: string; p_outcome: string; p_workspace_id: string }
        Returns: Json
      }
      flag_expiring_webhook_events: {
        Args: { p_days_before?: number; p_limit?: number }
        Returns: Json
      }
      flag_stuck_webhook_events: { Args: { p_limit?: number }; Returns: Json }
      get_activity: { Args: { p_activity_id: string }; Returns: Json }
      get_activity_counts: { Args: { p_workspace_id: string }; Returns: Json }
      get_calendar_channel_for_stop: {
        Args: { p_channel_id: string }
        Returns: Json
      }
      get_calendar_connection_secrets: {
        Args: { p_actor_user_id: string; p_connection_id: string }
        Returns: {
          access_token_ciphertext: string
          access_token_expires_at: string
          environment: Database["public"]["Enums"]["calendar_environment"]
          key_version: string
          refresh_token_ciphertext: string
          status: Database["public"]["Enums"]["calendar_connection_status"]
        }[]
      }
      get_calendar_link: {
        Args: { p_activity_id: string; p_actor_user_id: string }
        Returns: Json
      }
      get_calendar_sync_health: {
        Args: { p_workspace_id: string }
        Returns: Json
      }
      get_calendar_sync_overview: {
        Args: { p_workspace_id: string }
        Returns: Json
      }
      get_case_document_for_download: {
        Args: { p_document_id: string }
        Returns: Json
      }
      get_case_service: { Args: { p_opportunity_id: string }; Returns: Json }
      get_client: { Args: { p_client_id: string }; Returns: Json }
      get_conflict_check: { Args: { p_lead_id: string }; Returns: Json }
      get_contact_merge_history: {
        Args: { p_contact_id: string }
        Returns: {
          merge_id: string
          merged_at: string
          merged_contact_id: string
          merged_contact_name: string
          undone_at: string
        }[]
      }
      get_conversation: { Args: { p_conversation_id: string }; Returns: Json }
      get_conversation_case: {
        Args: { p_conversation_id: string; p_opportunity_id: string }
        Returns: Json
      }
      get_custom_field_values: {
        Args: { p_entity_type: string; p_record_id: string }
        Returns: Json
      }
      get_dashboard: {
        Args: {
          p_assigned_to?: string
          p_end_date?: string
          p_legal_area?: string
          p_only_unassigned?: boolean
          p_period_days?: number
          p_pipeline_id?: string
          p_start_date?: string
          p_workspace_id: string
        }
        Returns: Json
      }
      get_dashboard_attribution: {
        Args: {
          p_assigned_to?: string
          p_end_date?: string
          p_legal_area?: string
          p_model?: string
          p_only_unassigned?: boolean
          p_period_days?: number
          p_source?: string
          p_start_date?: string
          p_workspace_id: string
        }
        Returns: Json
      }
      get_last_completed_meeting: { Args: { p_lead_id: string }; Returns: Json }
      get_lead: { Args: { p_lead_id: string }; Returns: Json }
      get_lead_attribution: { Args: { p_lead_id: string }; Returns: Json }
      get_lead_timeline: {
        Args: {
          p_before?: string
          p_before_id?: string
          p_lead_id: string
          p_limit?: number
          p_types?: string[]
        }
        Returns: {
          has_more: boolean
          items: Json
        }[]
      }
      get_open_calendar_create: {
        Args: { p_activity_id: string; p_actor_user_id: string }
        Returns: Json
      }
      get_opportunity: { Args: { p_opportunity_id: string }; Returns: Json }
      get_pending_case_document: {
        Args: { p_document_id: string }
        Returns: Json
      }
      get_pipeline_board: { Args: { p_pipeline_id: string }; Returns: Json }
      get_privacy_export_payload: {
        Args: {
          p_actor_user_id: string
          p_export_id: string
          p_workspace_id: string
        }
        Returns: Json
      }
      get_privacy_retention_status: {
        Args: {
          p_actor_user_id: string
          p_contact_id: string
          p_workspace_id: string
        }
        Returns: Json
      }
      get_proposal: { Args: { p_proposal_id: string }; Returns: Json }
      get_proposal_document_for_download: {
        Args: { p_document_id: string }
        Returns: Json
      }
      get_stage_requirements_status: {
        Args: { p_opportunity_id: string; p_to_stage_id: string }
        Returns: Json
      }
      get_status_automation_context: {
        Args: {
          p_conversation_id: string
          p_limit?: number
          p_workspace_id: string
        }
        Returns: Json
      }
      get_status_track: {
        Args: {
          p_target_id: string
          p_track: Database["public"]["Enums"]["status_track_kind"]
        }
        Returns: Json
      }
      get_webhook_event_payload: {
        Args: { p_webhook_event_id: string }
        Returns: Json
      }
      get_win_requirements_status: {
        Args: { p_opportunity_id: string }
        Returns: Json
      }
      ingest_form_event: {
        Args: {
          p_answers_config_snapshot?: Json
          p_content_hash: string
          p_form_endpoint_id: string
          p_occurred_at: string
          p_payload_algorithm: string
          p_payload_auth_tag: string
          p_payload_ciphertext: string
          p_payload_iv: string
          p_payload_key_version: string
          p_payload_sanitized: Json
          p_public_protocol: string
          p_retention_days?: number
          p_source_event_id: string
          p_stuck_after_minutes?: number
        }
        Returns: Json
      }
      issue_continuity_reference: {
        Args: {
          p_lead_id: string
          p_opportunity_id?: string
          p_validity_hours?: number
        }
        Returns: Json
      }
      list_activities: {
        Args: {
          p_filter?: string
          p_lead_id?: string
          p_opportunity_id?: string
          p_page?: number
          p_page_size?: number
          p_sort?: string
          p_status?: Database["public"]["Enums"]["activity_status"]
          p_workspace_id: string
        }
        Returns: {
          counts: Json
          items: Json
          total_count: number
        }[]
      }
      list_activities_in_range: {
        Args: {
          p_from: string
          p_page?: number
          p_page_size?: number
          p_to: string
          p_workspace_id: string
        }
        Returns: {
          day_counts: Json
          items: Json
          total_count: number
        }[]
      }
      list_activity_calendar_links: {
        Args: { p_activity_ids: string[] }
        Returns: Json
      }
      list_audit_log: {
        Args: {
          p_action?: string
          p_actor_user_id?: string
          p_before?: string
          p_before_id?: string
          p_from?: string
          p_limit?: number
          p_to?: string
          p_workspace_id: string
        }
        Returns: {
          has_more: boolean
          items: Json
        }[]
      }
      list_automation_executions: {
        Args: { p_limit?: number; p_rule_id?: string; p_workspace_id: string }
        Returns: Json
      }
      list_automation_rules: { Args: { p_workspace_id: string }; Returns: Json }
      list_calendar_connections: {
        Args: { p_workspace_id: string }
        Returns: Json
      }
      list_calendar_links_for_sync: {
        Args: {
          p_actor_user_id: string
          p_calendar_id: string
          p_connection_id: string
        }
        Returns: Json
      }
      list_calendar_scheduler_heartbeats: { Args: never; Returns: Json }
      list_case_documents: { Args: { p_opportunity_id: string }; Returns: Json }
      list_case_notes: {
        Args: {
          p_before?: string
          p_before_id?: string
          p_limit?: number
          p_opportunity_id: string
        }
        Returns: {
          has_more: boolean
          items: Json
        }[]
      }
      list_case_service_history: {
        Args: {
          p_before?: string
          p_before_id?: string
          p_limit?: number
          p_opportunity_id: string
        }
        Returns: {
          has_more: boolean
          items: Json
        }[]
      }
      list_clients: {
        Args: {
          p_page?: number
          p_page_size?: number
          p_search?: string
          p_sort?: string
          p_status?: Database["public"]["Enums"]["client_status"]
          p_workspace_id: string
        }
        Returns: {
          items: Json
          total_count: number
        }[]
      }
      list_conversation_case_options: {
        Args: { p_conversation_id: string }
        Returns: Json
      }
      list_conversation_inbox: {
        Args: {
          p_page?: number
          p_page_size?: number
          p_search?: string
          p_status?: string
          p_workspace_id: string
        }
        Returns: {
          items: Json
          status_counts: Json
          total_count: number
        }[]
      }
      list_conversation_messages: {
        Args: {
          p_before?: string
          p_before_id?: string
          p_conversation_id: string
          p_limit?: number
        }
        Returns: {
          has_more: boolean
          items: Json
        }[]
      }
      list_conversations: {
        Args: {
          p_lead_id?: string
          p_page?: number
          p_page_size?: number
          p_workspace_id: string
        }
        Returns: {
          items: Json
          total_count: number
        }[]
      }
      list_custom_field_definitions: {
        Args: { p_workspace_id: string }
        Returns: Json
      }
      list_form_endpoints: { Args: { p_workspace_id: string }; Returns: Json }
      list_leads: {
        Args: {
          p_assigned_to?: string
          p_legal_area?: string
          p_page?: number
          p_page_size?: number
          p_priority?: Database["public"]["Enums"]["lead_priority"]
          p_search?: string
          p_sort?: string
          p_status?: Database["public"]["Enums"]["lead_status"]
          p_workspace_id: string
        }
        Returns: {
          items: Json
          total_count: number
        }[]
      }
      list_opportunities: {
        Args: {
          p_lead_id?: string
          p_page?: number
          p_page_size?: number
          p_pipeline_id?: string
          p_search?: string
          p_sort?: string
          p_stage_id?: string
          p_status?: Database["public"]["Enums"]["opportunity_status"]
          p_workspace_id: string
        }
        Returns: {
          items: Json
          total_count: number
        }[]
      }
      list_own_calendar_channels: {
        Args: { p_actor_user_id: string; p_connection_id: string }
        Returns: Json
      }
      list_own_calendar_sync_targets: {
        Args: { p_actor_user_id: string; p_connection_id: string }
        Returns: Json
      }
      list_pending_calendar_recoveries: {
        Args: { p_actor_user_id: string; p_connection_id: string }
        Returns: Json
      }
      list_proposal_documents: {
        Args: { p_proposal_id: string }
        Returns: Json
      }
      list_proposal_email_sends: {
        Args: { p_proposal_id: string }
        Returns: Json
      }
      list_proposals_for_lead: { Args: { p_lead_id: string }; Returns: Json }
      list_recoverable_calendar_links: {
        Args: { p_actor_user_id: string; p_connection_id: string }
        Returns: Json
      }
      list_service_types: { Args: { p_workspace_id: string }; Returns: Json }
      list_status_track_history: {
        Args: {
          p_before?: string
          p_before_id?: string
          p_limit?: number
          p_target_id: string
          p_track: Database["public"]["Enums"]["status_track_kind"]
        }
        Returns: {
          has_more: boolean
          items: Json
        }[]
      }
      lose_opportunity: {
        Args: {
          p_followup_date?: string
          p_lock_version: number
          p_lost_note?: string
          p_lost_reason_id: string
          p_opportunity_id: string
        }
        Returns: Json
      }
      mark_calendar_connection_needs_reauth: {
        Args: {
          p_actor_user_id: string
          p_connection_id: string
          p_reason: string
        }
        Returns: undefined
      }
      mark_calendar_connection_needs_reauth_if_current: {
        Args: {
          p_actor_user_id: string
          p_connection_id: string
          p_reason: string
          p_refresh_fingerprint: string
          p_workspace_id: string
        }
        Returns: string
      }
      mark_calendar_link_pending: {
        Args: {
          p_activity_id: string
          p_actor_user_id: string
          p_reason: string
        }
        Returns: boolean
      }
      mark_outbox_failed: {
        Args: {
          p_error_code: string
          p_outbox_id: string
          p_retry_in_seconds?: number
        }
        Returns: undefined
      }
      mark_outbox_published: {
        Args: { p_outbox_id: string }
        Returns: undefined
      }
      mark_proposal_email_failed: {
        Args: { p_error_code: string; p_send_id: string }
        Returns: undefined
      }
      mark_proposal_email_sent: {
        Args: { p_provider_message_id: string; p_send_id: string }
        Returns: undefined
      }
      mark_webhook_event_failed: {
        Args: { p_error_code: string; p_webhook_event_id: string }
        Returns: undefined
      }
      merge_contacts: {
        Args: {
          p_candidate_id?: string
          p_field_resolutions?: Json
          p_kept_contact_id: string
          p_merged_contact_id: string
        }
        Returns: {
          anonymized_at: string | null
          city: string | null
          created_at: string
          created_by: string
          id: string
          merged_into_contact_id: string | null
          name: string
          preferred_channel:
            | Database["public"]["Enums"]["contact_channel"]
            | null
          type: Database["public"]["Enums"]["contact_type"]
          uf: string | null
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "contacts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      move_opportunity_stage: {
        Args: {
          p_from_stage_id: string
          p_lock_version: number
          p_opportunity_id: string
          p_requirement_values?: Json
          p_to_stage_id: string
        }
        Returns: Json
      }
      preview_workspace_invitation: {
        Args: { p_token: string }
        Returns: {
          email: string
          expires_at: string
          invited_by_name: string
          role: Database["public"]["Enums"]["membership_role"]
          status: Database["public"]["Enums"]["invitation_status"]
          workspace_name: string
        }[]
      }
      process_automation_events: {
        Args: { p_limit?: number; p_workspace_id: string }
        Returns: Json
      }
      process_automation_events_system: {
        Args: { p_limit?: number }
        Returns: Json
      }
      process_form_event: {
        Args: { p_input: Json; p_webhook_event_id: string }
        Returns: Json
      }
      purge_expired_webhook_events: {
        Args: { p_limit?: number }
        Returns: Json
      }
      queue_proposal_email: {
        Args: {
          p_actor_user_id: string
          p_document_id: string
          p_idempotency_key: string
          p_proposal_id: string
          p_to_email: string
        }
        Returns: {
          is_new: boolean
          send_id: string
          status: Database["public"]["Enums"]["proposal_email_send_status"]
        }[]
      }
      reassign_activity: {
        Args: {
          p_activity_id: string
          p_assigned_to?: string
          p_lock_version: number
        }
        Returns: undefined
      }
      record_calendar_conflict: {
        Args: {
          p_actor_user_id: string
          p_crm_value: Json
          p_field: string
          p_google_value: Json
          p_link_id: string
          p_resolution: string
        }
        Returns: string
      }
      record_calendar_notification: {
        Args: {
          p_channel_id: string
          p_expires_at: string
          p_message_number: number
          p_resource_id: string
          p_resource_state: string
          p_token_hash: string
        }
        Returns: string
      }
      record_calendar_scheduler_heartbeat: {
        Args: { p_outcome: string; p_report: Json; p_scheduler: string }
        Returns: undefined
      }
      register_contact_consent: {
        Args: {
          p_accepted_text?: string
          p_channel: Database["public"]["Enums"]["contact_channel"]
          p_contact_id: string
          p_evidence_source?: string
          p_legal_basis: Database["public"]["Enums"]["consent_legal_basis"]
          p_purpose: string
          p_purpose_code?: Database["public"]["Enums"]["consent_purpose"]
        }
        Returns: string
      }
      release_privacy_legal_hold: {
        Args: {
          p_actor_user_id: string
          p_hold_id: string
          p_workspace_id: string
        }
        Returns: undefined
      }
      relink_recovered_calendar_link: {
        Args: {
          p_actor_user_id: string
          p_connection_id: string
          p_link_id: string
        }
        Returns: string
      }
      remove_case_service_plan: {
        Args: {
          p_acknowledge_records?: boolean
          p_expected_version: number
          p_idempotency_key?: string
          p_opportunity_id: string
        }
        Returns: Json
      }
      remove_contact_email: { Args: { p_email_id: string }; Returns: undefined }
      remove_contact_phone: { Args: { p_phone_id: string }; Returns: undefined }
      remove_membership: {
        Args: { p_membership_id: string }
        Returns: undefined
      }
      reopen_case_service_step: {
        Args: {
          p_expected_version: number
          p_idempotency_key?: string
          p_make_current?: boolean
          p_opportunity_id: string
          p_progress_status?: Database["public"]["Enums"]["case_progress_status"]
          p_step_id: string
        }
        Returns: Json
      }
      reorder_pipeline_stages: {
        Args: { p_ordered_stage_ids: string[]; p_pipeline_id: string }
        Returns: undefined
      }
      replace_case_service_plan: {
        Args: {
          p_acknowledge_records?: boolean
          p_current_step_position?: number
          p_expected_version: number
          p_idempotency_key?: string
          p_opportunity_id: string
          p_service_type_id: string
        }
        Returns: Json
      }
      request_privacy_export: {
        Args: {
          p_actor_user_id: string
          p_contact_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      reschedule_activity: {
        Args: {
          p_activity_id: string
          p_due_date: string
          p_due_time?: string
          p_lock_version: number
        }
        Returns: undefined
      }
      reset_calendar_sync_token: {
        Args: { p_actor_user_id: string; p_lease_id: string }
        Returns: boolean
      }
      resolve_calendar_effect: {
        Args: {
          p_actor_user_id: string
          p_error_code: string
          p_intent_id: string
          p_state: Json
          p_status: string
        }
        Returns: string
      }
      resolve_conversation_link: {
        Args: {
          p_contact_id?: string
          p_conversation_id: string
          p_lead_id?: string
          p_opportunity_id?: string
        }
        Returns: Json
      }
      resolve_form_endpoint: { Args: { p_public_key: string }; Returns: Json }
      resolve_stale_outbox_batch: { Args: { p_limit?: number }; Returns: Json }
      restore_calendar_conflict: {
        Args: { p_actor_user_id: string; p_conflict_id: string }
        Returns: Json
      }
      reveal_contact_cpf_cnpj: {
        Args: { p_contact_id: string; p_reason?: string }
        Returns: {
          ciphertext_base64: string
          key_version: string
        }[]
      }
      revoke_contact_consent: {
        Args: { p_consent_id: string }
        Returns: undefined
      }
      revoke_continuity_reference: {
        Args: { p_continuity_reference_id: string }
        Returns: Json
      }
      rotate_form_endpoint_key: {
        Args: { p_form_endpoint_id: string; p_new_public_key: string }
        Returns: Json
      }
      run_privacy_retention_batch: { Args: { p_limit?: number }; Returns: Json }
      search_contacts_by_cpf_cnpj: {
        Args: { p_blind_indexes_base64: string[]; p_workspace_id: string }
        Returns: {
          anonymized_at: string | null
          city: string | null
          created_at: string
          created_by: string
          id: string
          merged_into_contact_id: string | null
          name: string
          preferred_channel:
            | Database["public"]["Enums"]["contact_channel"]
            | null
          type: Database["public"]["Enums"]["contact_type"]
          uf: string | null
          updated_at: string
          workspace_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "contacts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      send_message: {
        Args: {
          p_body_text: string
          p_client_dedupe_key: string
          p_conversation_id: string
        }
        Returns: Json
      }
      send_proposal: {
        Args: {
          p_channels: Database["public"]["Enums"]["proposal_channel"][]
          p_lock_version: number
          p_proposal_id: string
        }
        Returns: undefined
      }
      set_automation_rule_status: {
        Args: { p_rule_id: string; p_status: string }
        Returns: undefined
      }
      set_calendar_connection_calendar: {
        Args: {
          p_actor_user_id: string
          p_calendar_id: string
          p_calendar_summary: string
          p_connection_id: string
        }
        Returns: undefined
      }
      set_case_document_review: {
        Args: {
          p_document_id: string
          p_expected_version: number
          p_note: string
          p_review_status: string
        }
        Returns: Json
      }
      set_case_service_current_step: {
        Args: {
          p_expected_version: number
          p_idempotency_key?: string
          p_opportunity_id: string
          p_step_id: string
        }
        Returns: Json
      }
      set_contact_cpf_cnpj: {
        Args: {
          p_blind_index_base64: string
          p_ciphertext_base64: string
          p_contact_id: string
          p_key_version: string
        }
        Returns: undefined
      }
      set_conversation_attendance_status: {
        Args: {
          p_conversation_id: string
          p_evidence_message_ids?: string[]
          p_expected_version: number
          p_idempotency_key?: string
          p_status: Database["public"]["Enums"]["conversation_attendance_status"]
        }
        Returns: Json
      }
      set_custom_field_archived: {
        Args: { p_archived: boolean; p_definition_id: string }
        Returns: undefined
      }
      set_custom_field_values: {
        Args: { p_entity_type: string; p_record_id: string; p_values: Json }
        Returns: number
      }
      set_form_endpoint_status: {
        Args: {
          p_form_endpoint_id: string
          p_status: Database["public"]["Enums"]["form_endpoint_status"]
        }
        Returns: Json
      }
      set_lead_status: {
        Args: {
          p_expected_updated_at?: string
          p_lead_id: string
          p_status: Database["public"]["Enums"]["lead_status"]
        }
        Returns: {
          archived_at: string | null
          assigned_to: string | null
          contact_id: string
          created_at: string
          created_by: string
          id: string
          legal_area: string
          priority: Database["public"]["Enums"]["lead_priority"]
          status: Database["public"]["Enums"]["lead_status"]
          summary: string | null
          tags: string[]
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "leads"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_lead_value: {
        Args: {
          p_estimated_value_cents?: number
          p_expected_updated_at?: string
          p_lead_id: string
        }
        Returns: undefined
      }
      set_opportunity_case_progress: {
        Args: {
          p_evidence_message_ids?: string[]
          p_expected_version: number
          p_idempotency_key?: string
          p_opportunity_id: string
          p_status: Database["public"]["Enums"]["case_progress_status"]
        }
        Returns: Json
      }
      set_service_type_archived: {
        Args: {
          p_archived: boolean
          p_expected_version: number
          p_service_type_id: string
        }
        Returns: Json
      }
      set_stage_auto_activity_rule: {
        Args: {
          p_activity_type: Database["public"]["Enums"]["activity_type"]
          p_assignee_rule?: Database["public"]["Enums"]["activity_assignee_rule"]
          p_due_offset_hours?: number
          p_stage_id: string
          p_title: string
        }
        Returns: string
      }
      set_status_track_automation: {
        Args: {
          p_expected_version: number
          p_paused: boolean
          p_target_id: string
          p_track: Database["public"]["Enums"]["status_track_kind"]
        }
        Returns: Json
      }
      simulate_automation_rule: { Args: { p_rule_id: string }; Returns: Json }
      simulate_inbound_whatsapp_message: {
        Args: {
          p_body_text: string
          p_event_timestamp: string
          p_from_e164: string
          p_from_wa_id_raw: string
          p_phone_number_id: string
          p_profile_name?: string
          p_wa_message_id: string
        }
        Returns: Json
      }
      stop_calendar_channel: {
        Args: {
          p_actor_user_id: string
          p_channel_id: string
          p_reason: string
        }
        Returns: undefined
      }
      store_calendar_access_token: {
        Args: {
          p_access_token_ciphertext: string
          p_access_token_expires_at: string
          p_actor_user_id: string
          p_connection_id: string
          p_key_version: string
        }
        Returns: undefined
      }
      transfer_client_owner: {
        Args: {
          p_client_id: string
          p_lock_version: number
          p_owner_user_id?: string
        }
        Returns: Json
      }
      transfer_workspace_ownership: {
        Args: { p_target_membership_id: string; p_workspace_id: string }
        Returns: undefined
      }
      unmerge_contact: {
        Args: { p_merge_id: string }
        Returns: {
          anonymized_at: string | null
          city: string | null
          created_at: string
          created_by: string
          id: string
          merged_into_contact_id: string | null
          name: string
          preferred_channel:
            | Database["public"]["Enums"]["contact_channel"]
            | null
          type: Database["public"]["Enums"]["contact_type"]
          uf: string | null
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "contacts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_activity: {
        Args: {
          p_activity_id: string
          p_clear_notes?: boolean
          p_lock_version: number
          p_notes?: string
          p_priority?: Database["public"]["Enums"]["lead_priority"]
          p_title?: string
          p_type?: Database["public"]["Enums"]["activity_type"]
        }
        Returns: undefined
      }
      update_automation_rule: {
        Args: {
          p_action_assignee_mode: string
          p_action_assignee_user_id?: string
          p_action_due_days: number
          p_action_priority: Database["public"]["Enums"]["lead_priority"]
          p_action_title: string
          p_cond_from_stage_id?: string
          p_cond_legal_area?: string
          p_cond_priority?: Database["public"]["Enums"]["lead_priority"]
          p_cond_to_stage_id?: string
          p_name: string
          p_rule_id: string
          p_trigger_type: string
        }
        Returns: undefined
      }
      update_client_status: {
        Args: {
          p_client_id: string
          p_lock_version: number
          p_status: Database["public"]["Enums"]["client_status"]
        }
        Returns: Json
      }
      update_contact_basic_fields: {
        Args: {
          p_city?: string
          p_contact_id: string
          p_name: string
          p_preferred_channel?: Database["public"]["Enums"]["contact_channel"]
          p_uf?: string
        }
        Returns: {
          anonymized_at: string | null
          city: string | null
          created_at: string
          created_by: string
          id: string
          merged_into_contact_id: string | null
          name: string
          preferred_channel:
            | Database["public"]["Enums"]["contact_channel"]
            | null
          type: Database["public"]["Enums"]["contact_type"]
          uf: string | null
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "contacts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_contact_email: {
        Args: {
          p_email_id: string
          p_is_primary?: boolean
          p_value_normalized: string
        }
        Returns: {
          contact_id: string
          created_at: string
          id: string
          is_primary: boolean
          source: string
          updated_at: string
          value_normalized: string
          verified_at: string | null
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "contact_emails"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_contact_phone: {
        Args: {
          p_is_primary?: boolean
          p_phone_id: string
          p_value_normalized: string
        }
        Returns: {
          contact_id: string
          created_at: string
          id: string
          is_primary: boolean
          source: string
          updated_at: string
          value_normalized: string
          verified_at: string | null
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "contact_phones"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_custom_field: {
        Args: {
          p_definition_id: string
          p_name: string
          p_options?: Json
          p_position?: number
        }
        Returns: undefined
      }
      update_form_endpoint: {
        Args: {
          p_allowed_hostnames: string[]
          p_answers_config?: Json
          p_capture_mode: Database["public"]["Enums"]["form_capture_mode"]
          p_form_endpoint_id: string
          p_initial_activity_due_minutes: number
          p_initial_activity_type: Database["public"]["Enums"]["activity_type"]
          p_legal_area: string
          p_name: string
          p_pipeline_id: string
          p_stage_id: string
          p_turnstile_action: string
        }
        Returns: Json
      }
      update_lead_basic_fields: {
        Args: {
          p_expected_updated_at?: string
          p_lead_id: string
          p_legal_area: string
          p_priority?: Database["public"]["Enums"]["lead_priority"]
          p_summary?: string
          p_tags?: string[]
        }
        Returns: {
          archived_at: string | null
          assigned_to: string | null
          contact_id: string
          created_at: string
          created_by: string
          id: string
          legal_area: string
          priority: Database["public"]["Enums"]["lead_priority"]
          status: Database["public"]["Enums"]["lead_status"]
          summary: string | null
          tags: string[]
          updated_at: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "leads"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_membership_role: {
        Args: {
          p_membership_id: string
          p_new_role: Database["public"]["Enums"]["membership_role"]
        }
        Returns: {
          created_at: string
          id: string
          invited_by: string | null
          role: Database["public"]["Enums"]["membership_role"]
          status: Database["public"]["Enums"]["membership_status"]
          updated_at: string
          user_id: string
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "memberships"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_pipeline_stage: {
        Args: {
          p_color?: string
          p_is_lost?: boolean
          p_is_won?: boolean
          p_name?: string
          p_stage_id: string
        }
        Returns: undefined
      }
      update_service_type: {
        Args: {
          p_expected_version: number
          p_name: string
          p_service_type_id: string
          p_steps: string[]
        }
        Returns: Json
      }
      update_stage_requirement: {
        Args: { p_required_for_win: boolean; p_requirement_id: string }
        Returns: undefined
      }
      upsert_conflict_check: {
        Args: {
          p_lead_id: string
          p_lock_version?: number
          p_note?: string
          p_status: Database["public"]["Enums"]["conflict_check_status"]
        }
        Returns: Json
      }
      whatsapp_create_internal_identity: {
        Args: {
          p_actor_user_id: string
          p_bsuid_blind_index: string
          p_bsuid_ciphertext: string
          p_bsuid_key_version: string
          p_channel_id: string
          p_label: string
          p_phone_e164: string
          p_workspace_id: string
        }
        Returns: Json
      }
      whatsapp_create_simulated_channel: {
        Args: {
          p_actor_user_id: string
          p_channel_id: string
          p_display_phone_number: string
          p_key_version: string
          p_label: string
          p_routing_key: string
          p_webhook_secret_ciphertext: string
          p_workspace_id: string
        }
        Returns: Json
      }
      whatsapp_create_ycloud_channel: {
        Args: {
          p_actor_user_id: string
          p_api_key_ciphertext: string
          p_api_key_key_version: string
          p_channel_id: string
          p_display_phone_number: string
          p_label: string
          p_routing_key: string
          p_webhook_secret_ciphertext: string
          p_webhook_secret_key_version: string
          p_workspace_id: string
        }
        Returns: Json
      }
      whatsapp_disable_channel_send: {
        Args: {
          p_actor_user_id: string
          p_channel_id: string
          p_workspace_id: string
        }
        Returns: Json
      }
      whatsapp_effect_account_event: {
        Args: {
          p_claim_token: string
          p_code: string
          p_inbox_id: string
          p_occurred_at: string
          p_provider_account_ref: string
          p_provider_type: string
          p_routing_key: string
          p_scope: string
        }
        Returns: Json
      }
      whatsapp_effect_identity_change: {
        Args: {
          p_change: string
          p_claim_token: string
          p_inbox_id: string
          p_next_bsuid_ciphertext: string
          p_next_bsuid_key_version: string
          p_next_bsuid_lookup: Json
          p_next_phone_e164: string
          p_occurred_at: string
          p_previous_bsuid_key_version: string
          p_previous_bsuid_lookup: Json
          p_previous_phone_e164: string
        }
        Returns: Json
      }
      whatsapp_effect_inbound_message: {
        Args: {
          p_body_text: string
          p_bsuid_ciphertext: string
          p_bsuid_key_version: string
          p_bsuid_lookup: Json
          p_claim_token: string
          p_content_kind: string
          p_inbox_id: string
          p_occurred_at: string
          p_phone_e164: string
          p_profile_name: string
          p_provider_message_id: string
        }
        Returns: Json
      }
      whatsapp_effect_message_status: {
        Args: {
          p_bsuid_ciphertext: string
          p_bsuid_key_version: string
          p_bsuid_lookup: Json
          p_claim_token: string
          p_cost_amount: number
          p_cost_category: string
          p_cost_currency: string
          p_cost_finality: string
          p_error_code: string
          p_external_id: string
          p_inbox_id: string
          p_occurred_at: string
          p_phone_e164: string
          p_provider_message_id: string
          p_status: string
          p_wa_message_id: string
        }
        Returns: Json
      }
      whatsapp_effect_outbound_observed: {
        Args: {
          p_body_text: string
          p_bsuid_ciphertext: string
          p_bsuid_key_version: string
          p_bsuid_lookup: Json
          p_claim_token: string
          p_content_kind: string
          p_inbox_id: string
          p_occurred_at: string
          p_phone_e164: string
          p_provider_message_id: string
          p_wa_message_id: string
        }
        Returns: Json
      }
      whatsapp_enable_channel_send: {
        Args: {
          p_actor_user_id: string
          p_channel_id: string
          p_workspace_id: string
        }
        Returns: Json
      }
      whatsapp_get_channel_credential: {
        Args: {
          p_channel_id: string
          p_provider: Database["public"]["Enums"]["whatsapp_provider"]
          p_purpose: Database["public"]["Enums"]["whatsapp_credential_purpose"]
          p_routing_key: string
          p_workspace_id: string
        }
        Returns: {
          channel_id: string
          ciphertext: string
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          key_version: string
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          purpose: Database["public"]["Enums"]["whatsapp_credential_purpose"]
          routing_key: string
          workspace_id: string
        }[]
      }
      whatsapp_get_channel_state: {
        Args: {
          p_actor_user_id: string
          p_channel_id: string
          p_workspace_id: string
        }
        Returns: Json
      }
      whatsapp_inbox_claim: {
        Args: { p_inbox_id: string; p_lease_seconds: number }
        Returns: Json
      }
      whatsapp_inbox_complete: {
        Args: { p_claim_token: string; p_inbox_id: string }
        Returns: Json
      }
      whatsapp_inbox_dispose: {
        Args: {
          p_claim_token: string
          p_disposition: string
          p_inbox_id: string
        }
        Returns: Json
      }
      whatsapp_inbox_fail: {
        Args: {
          p_claim_token: string
          p_error_code: string
          p_inbox_id: string
        }
        Returns: Json
      }
      whatsapp_inbox_list: {
        Args: {
          p_channel_id: string
          p_limit: number
          p_provider: Database["public"]["Enums"]["whatsapp_provider"]
          p_routing_key: string
          p_workspace_id: string
        }
        Returns: Json
      }
      whatsapp_inbox_purge_expired: { Args: { p_limit: number }; Returns: Json }
      whatsapp_inbox_reconcile_confirm: {
        Args: { p_inbox_id: string; p_reservation_token: string }
        Returns: Json
      }
      whatsapp_inbox_reconcile_fail: {
        Args: {
          p_code: string
          p_inbox_id: string
          p_reservation_token: string
        }
        Returns: Json
      }
      whatsapp_inbox_reconcile_reserve: {
        Args: { p_limit: number; p_reservation_seconds: number }
        Returns: Json
      }
      whatsapp_inbox_record_discard: {
        Args: {
          p_channel_id: string
          p_provider: Database["public"]["Enums"]["whatsapp_provider"]
          p_reason: string
          p_routing_key: string
          p_workspace_id: string
        }
        Returns: Json
      }
      whatsapp_inbox_release: {
        Args: {
          p_claim_token: string
          p_error_code: string
          p_inbox_id: string
        }
        Returns: Json
      }
      whatsapp_inbox_store: {
        Args: {
          p_auth_tag: string
          p_body_sha256: string
          p_channel_id: string
          p_ciphertext: string
          p_conversation_event?: boolean
          p_key_version: string
          p_nonce: string
          p_provider: Database["public"]["Enums"]["whatsapp_provider"]
          p_provider_event_id: string
          p_provider_event_type: string
          p_retention_seconds: number
          p_routing_key: string
          p_workspace_id: string
        }
        Returns: Json
      }
      whatsapp_list_channels: {
        Args: { p_actor_user_id: string; p_workspace_id: string }
        Returns: Json
      }
      whatsapp_list_internal_identities: {
        Args: {
          p_actor_user_id: string
          p_channel_id: string
          p_workspace_id: string
        }
        Returns: Json
      }
      whatsapp_outbox_begin: {
        Args: { p_lease_seconds?: number; p_outbox_id: string }
        Returns: Json
      }
      whatsapp_outbox_finish: {
        Args: {
          p_error_code?: string
          p_outbox_id: string
          p_outcome: string
          p_provider_message_id?: string
        }
        Returns: Json
      }
      whatsapp_pause_channel: {
        Args: {
          p_actor_user_id: string
          p_channel_id: string
          p_workspace_id: string
        }
        Returns: Json
      }
      whatsapp_reactivate_channel: {
        Args: {
          p_actor_user_id: string
          p_channel_id: string
          p_workspace_id: string
        }
        Returns: Json
      }
      whatsapp_reconciler_record_run: {
        Args: {
          p_candidates: number
          p_failures: number
          p_origin: string
          p_outcome: string
          p_published: number
          p_reserved: number
          p_skipped: number
          p_started_at: string
        }
        Returns: Json
      }
      whatsapp_record_message_origin_time: {
        Args: {
          p_inbox_id: string
          p_origin_at: string
          p_origin_issue?: string
        }
        Returns: Json
      }
      whatsapp_reserve_send: {
        Args: {
          p_actor_user_id: string
          p_body_text?: string
          p_client_dedupe_key: string
          p_conversation_id: string
          p_kind: string
          p_template_id?: string
          p_template_params?: string[]
          p_workspace_id: string
        }
        Returns: Json
      }
      whatsapp_resolve_webhook_channel: {
        Args: {
          p_provider: Database["public"]["Enums"]["whatsapp_provider"]
          p_routing_key: string
        }
        Returns: {
          channel_id: string
          ciphertext: string
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          key_version: string
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          routing_key: string
          status: string
          workspace_id: string
        }[]
      }
      whatsapp_resolve_webhook_route: {
        Args: {
          p_provider: Database["public"]["Enums"]["whatsapp_provider"]
          p_webhook_route_id: string
        }
        Returns: {
          channel_id: string
          environment: Database["public"]["Enums"]["whatsapp_environment"]
          provider: Database["public"]["Enums"]["whatsapp_provider"]
          routing_key: string
          status: string
          workspace_id: string
        }[]
      }
      whatsapp_send_context: {
        Args: {
          p_actor_user_id: string
          p_conversation_id: string
          p_workspace_id: string
        }
        Returns: Json
      }
      whatsapp_set_channel_ingest_mode: {
        Args: {
          p_actor_user_id: string
          p_channel_id: string
          p_mode: string
          p_workspace_id: string
        }
        Returns: Json
      }
      whatsapp_set_internal_identity_active: {
        Args: {
          p_active: boolean
          p_actor_user_id: string
          p_identity_id: string
          p_workspace_id: string
        }
        Returns: Json
      }
      whatsapp_store_channel_credential: {
        Args: {
          p_actor_user_id: string
          p_channel_id: string
          p_ciphertext: string
          p_key_version: string
          p_purpose: Database["public"]["Enums"]["whatsapp_credential_purpose"]
          p_workspace_id: string
        }
        Returns: Json
      }
      whatsapp_update_channel_settings: {
        Args: {
          p_actor_user_id: string
          p_channel_id: string
          p_display_phone_number: string
          p_label: string
          p_workspace_id: string
        }
        Returns: Json
      }
      whatsapp_upsert_template: {
        Args: {
          p_actor_user_id: string
          p_body_text: string
          p_category: string
          p_channel_id: string
          p_language: string
          p_name: string
          p_param_count: number
          p_status: string
          p_workspace_id: string
        }
        Returns: Json
      }
      win_opportunity: {
        Args: {
          p_fee_model: Database["public"]["Enums"]["fee_model"]
          p_lock_version: number
          p_opportunity_id: string
          p_requirement_values?: Json
          p_signed_at?: string
          p_value_cents: number
        }
        Returns: Json
      }
    }
    Enums: {
      activity_assignee_rule: "unassigned" | "lead_owner"
      activity_source:
        | "manual"
        | "stage_rule"
        | "whatsapp_inbound"
        | "form_intake"
        | "automation"
      activity_status: "pending" | "done"
      activity_type: "call" | "meeting" | "task" | "email" | "deadline"
      calendar_connection_status: "active" | "needs_reauth" | "disconnected"
      calendar_environment: "production" | "preview"
      calendar_link_status:
        | "linked"
        | "missing_in_google"
        | "cancelled_in_google"
        | "unlinked"
        | "needs_attention"
      case_progress_status:
        | "nao_informado"
        | "aguardando_documentos"
        | "documentos_recebidos"
        | "em_analise"
        | "aguardando_cliente"
        | "aguardando_terceiros"
        | "em_execucao"
        | "concluido"
        | "suspenso"
      client_status: "ativo" | "encerrado" | "suspenso"
      conflict_check_status:
        | "nao_verificado"
        | "sem_conflito"
        | "conflito_identificado"
        | "em_analise"
      consent_decision: "granted" | "refused"
      consent_legal_basis:
        | "consentimento"
        | "legitimo_interesse"
        | "execucao_de_contrato"
        | "obrigacao_legal"
        | "outro"
      consent_purpose:
        | "whatsapp_atendimento"
        | "whatsapp_marketing"
        | "formulario_contato"
      contact_channel: "whatsapp" | "email" | "telefone" | "presencial"
      contact_type: "pf" | "pj"
      conversation_attendance_status:
        | "nao_informado"
        | "novo"
        | "aguardando_escritorio"
        | "aguardando_cliente"
        | "encerrado"
      duplicate_status: "pending" | "merged" | "dismissed"
      duplicate_tier: "strong" | "review" | "low"
      fee_model: "fixed" | "contingency" | "fixed_contingency"
      form_capture_mode: "new_intake" | "continuity"
      form_endpoint_status: "active" | "disabled"
      handoff_status: "pendente" | "concluido" | "falhou"
      invitation_status: "pending" | "accepted" | "cancelled" | "expired"
      lead_priority: "baixa" | "media" | "alta"
      lead_status: "ativo" | "arquivado"
      membership_role:
        | "owner"
        | "admin"
        | "manager"
        | "lawyer"
        | "sales"
        | "viewer"
      membership_status: "active" | "suspended"
      message_direction: "inbound" | "outbound"
      message_status:
        | "queued"
        | "accepted"
        | "sent"
        | "delivered"
        | "read"
        | "failed"
      opportunity_status: "open" | "won" | "lost"
      outbox_state:
        | "pending"
        | "publishing"
        | "published"
        | "failed"
        | "abandoned"
        | "resolved"
      proposal_channel: "email" | "whatsapp"
      proposal_document_status: "pending" | "ready" | "failed"
      proposal_email_send_status: "queued" | "accepted" | "failed"
      proposal_status: "rascunho" | "enviada" | "aceita" | "recusada"
      stage_requirement_type: "text" | "textarea" | "date" | "checkbox"
      status_track_kind: "attendance" | "case_progress" | "commercial_stage"
      touchpoint_link_action: "assign" | "unassign"
      webhook_event_status:
        | "received"
        | "processing"
        | "processed"
        | "failed"
        | "dead"
        | "expired_unprocessed"
        | "purged"
      whatsapp_credential_purpose: "api_key" | "webhook_secret"
      whatsapp_environment: "production" | "preview"
      whatsapp_message_origin:
        | "inbound"
        | "crm"
        | "business_app"
        | "chatbot"
        | "external_api"
        | "history"
      whatsapp_provider: "simulated" | "ycloud" | "meta"
      whatsapp_sender_classification:
        | "external"
        | "internal"
        | "automation"
        | "unresolved"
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
    Enums: {
      activity_assignee_rule: ["unassigned", "lead_owner"],
      activity_source: [
        "manual",
        "stage_rule",
        "whatsapp_inbound",
        "form_intake",
        "automation",
      ],
      activity_status: ["pending", "done"],
      activity_type: ["call", "meeting", "task", "email", "deadline"],
      calendar_connection_status: ["active", "needs_reauth", "disconnected"],
      calendar_environment: ["production", "preview"],
      calendar_link_status: [
        "linked",
        "missing_in_google",
        "cancelled_in_google",
        "unlinked",
        "needs_attention",
      ],
      case_progress_status: [
        "nao_informado",
        "aguardando_documentos",
        "documentos_recebidos",
        "em_analise",
        "aguardando_cliente",
        "aguardando_terceiros",
        "em_execucao",
        "concluido",
        "suspenso",
      ],
      client_status: ["ativo", "encerrado", "suspenso"],
      conflict_check_status: [
        "nao_verificado",
        "sem_conflito",
        "conflito_identificado",
        "em_analise",
      ],
      consent_decision: ["granted", "refused"],
      consent_legal_basis: [
        "consentimento",
        "legitimo_interesse",
        "execucao_de_contrato",
        "obrigacao_legal",
        "outro",
      ],
      consent_purpose: [
        "whatsapp_atendimento",
        "whatsapp_marketing",
        "formulario_contato",
      ],
      contact_channel: ["whatsapp", "email", "telefone", "presencial"],
      contact_type: ["pf", "pj"],
      conversation_attendance_status: [
        "nao_informado",
        "novo",
        "aguardando_escritorio",
        "aguardando_cliente",
        "encerrado",
      ],
      duplicate_status: ["pending", "merged", "dismissed"],
      duplicate_tier: ["strong", "review", "low"],
      fee_model: ["fixed", "contingency", "fixed_contingency"],
      form_capture_mode: ["new_intake", "continuity"],
      form_endpoint_status: ["active", "disabled"],
      handoff_status: ["pendente", "concluido", "falhou"],
      invitation_status: ["pending", "accepted", "cancelled", "expired"],
      lead_priority: ["baixa", "media", "alta"],
      lead_status: ["ativo", "arquivado"],
      membership_role: [
        "owner",
        "admin",
        "manager",
        "lawyer",
        "sales",
        "viewer",
      ],
      membership_status: ["active", "suspended"],
      message_direction: ["inbound", "outbound"],
      message_status: [
        "queued",
        "accepted",
        "sent",
        "delivered",
        "read",
        "failed",
      ],
      opportunity_status: ["open", "won", "lost"],
      outbox_state: [
        "pending",
        "publishing",
        "published",
        "failed",
        "abandoned",
        "resolved",
      ],
      proposal_channel: ["email", "whatsapp"],
      proposal_document_status: ["pending", "ready", "failed"],
      proposal_email_send_status: ["queued", "accepted", "failed"],
      proposal_status: ["rascunho", "enviada", "aceita", "recusada"],
      stage_requirement_type: ["text", "textarea", "date", "checkbox"],
      status_track_kind: ["attendance", "case_progress", "commercial_stage"],
      touchpoint_link_action: ["assign", "unassign"],
      webhook_event_status: [
        "received",
        "processing",
        "processed",
        "failed",
        "dead",
        "expired_unprocessed",
        "purged",
      ],
      whatsapp_credential_purpose: ["api_key", "webhook_secret"],
      whatsapp_environment: ["production", "preview"],
      whatsapp_message_origin: [
        "inbound",
        "crm",
        "business_app",
        "chatbot",
        "external_api",
        "history",
      ],
      whatsapp_provider: ["simulated", "ycloud", "meta"],
      whatsapp_sender_classification: [
        "external",
        "internal",
        "automation",
        "unresolved",
      ],
    },
  },
} as const

