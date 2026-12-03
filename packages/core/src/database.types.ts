
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "admins": {
                  Row: {
                    "created_at": string,"person_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"person_id": string
                  }
                  Update: {
                    "created_at"?: string,"person_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "admins_person_id_fkey"
      columns: ["person_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_keys": {
                  Row: {
                    "created_at": string,"person_id": string,"provider": string,"secret": string,"shared_household_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"person_id": string,"provider": string,"secret": string,"shared_household_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"person_id"?: string,"provider"?: string,"secret"?: string,"shared_household_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_keys_person_id_fkey"
      columns: ["person_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_keys_shared_household_id_fkey"
      columns: ["shared_household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"alert_log": {
                  Row: {
                    "delivered": number,"fire_at": string,"key": string,"person_id": string | null,"reminder_id": string | null,"sent_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "delivered"?: number,"fire_at": string,"key": string,"person_id"?: string | null,"reminder_id"?: string | null,"sent_at"?: string
                  }
                  Update: {
                    "delivered"?: number,"fire_at"?: string,"key"?: string,"person_id"?: string | null,"reminder_id"?: string | null,"sent_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "alert_log_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "alert_log_reminder_id_fkey"
      columns: ["reminder_id"]
isOneToOne: false
      referencedRelation: "reminders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "alert_log_reminder_id_fkey"
      columns: ["reminder_id"]
isOneToOne: false
      referencedRelation: "reminders_with_rules"
      referencedColumns: ["id"]
    }
                  ]
                },"alert_snoozes": {
                  Row: {
                    "created_at": string,"id": string,"occurrence": string | null,"person_id": string,"reminder_id": string,"until": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"occurrence"?: string | null,"person_id"?: string,"reminder_id": string,"until": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"occurrence"?: string | null,"person_id"?: string,"reminder_id"?: string,"until"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "alert_snoozes_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "alert_snoozes_reminder_id_fkey"
      columns: ["reminder_id"]
isOneToOne: false
      referencedRelation: "reminders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "alert_snoozes_reminder_id_fkey"
      columns: ["reminder_id"]
isOneToOne: false
      referencedRelation: "reminders_with_rules"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "alert_offsets": NonNullable<Json>,"created_at": string,"created_by": string | null,"household_id": string,"id": string,"important": boolean,"name": string,"updated_at": string,"when_not_done": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alert_offsets"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"household_id": string,"id"?: string,"important"?: boolean,"name": string,"updated_at"?: string,"when_not_done": string
                  }
                  Update: {
                    "alert_offsets"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"household_id"?: string,"id"?: string,"important"?: boolean,"name"?: string,"updated_at"?: string,"when_not_done"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "categories_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"documents": {
                  Row: {
                    "ai_text": string | null,"created_at": string,"created_by": string | null,"file_name": string,"file_path": string,"household_id": string,"id": string,"item_id": string | null,"mime_type": string,"reminder_id": string | null,"search": unknown,"size_bytes": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_text"?: string | null,"created_at"?: string,"created_by"?: string | null,"file_name": string,"file_path": string,"household_id": string,"id"?: string,"item_id"?: string | null,"mime_type": string,"reminder_id"?: string | null,"search"?: never,"size_bytes": number
                  }
                  Update: {
                    "ai_text"?: string | null,"created_at"?: string,"created_by"?: string | null,"file_name"?: string,"file_path"?: string,"household_id"?: string,"id"?: string,"item_id"?: string | null,"mime_type"?: string,"reminder_id"?: string | null,"search"?: never,"size_bytes"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_reminder_id_fkey"
      columns: ["reminder_id"]
isOneToOne: false
      referencedRelation: "reminders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_reminder_id_fkey"
      columns: ["reminder_id"]
isOneToOne: false
      referencedRelation: "reminders_with_rules"
      referencedColumns: ["id"]
    }
                  ]
                },"household_members": {
                  Row: {
                    "household_id": string,"joined_at": string,"person_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "household_id": string,"joined_at"?: string,"person_id": string
                  }
                  Update: {
                    "household_id"?: string,"joined_at"?: string,"person_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "household_members_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "household_members_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"household_requests": {
                  Row: {
                    "answered_at": string | null,"created_at": string,"household_id": string,"id": string,"person_id": string,"requested_by": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answered_at"?: string | null,"created_at"?: string,"household_id": string,"id"?: string,"person_id": string,"requested_by"?: string | null,"status"?: string
                  }
                  Update: {
                    "answered_at"?: string | null,"created_at"?: string,"household_id"?: string,"id"?: string,"person_id"?: string,"requested_by"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "household_requests_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "household_requests_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "household_requests_requested_by_fkey"
      columns: ["requested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"households": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "households_created_by_fkey"
      columns: ["created_by"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"invites": {
                  Row: {
                    "created_at": string,"created_by": string | null,"expires_at": string,"id": string,"revoked_at": string | null,"token_hash": string,"used_at": string | null,"used_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"id"?: string,"revoked_at"?: string | null,"token_hash": string,"used_at"?: string | null,"used_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"id"?: string,"revoked_at"?: string | null,"token_hash"?: string,"used_at"?: string | null,"used_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "invites_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"items": {
                  Row: {
                    "brand": string | null,"created_at": string,"created_by": string | null,"household_id": string,"id": string,"is_private": boolean,"kind": string,"model": string | null,"name": string,"notes": string | null,"policy_number": string | null,"purchase_date": string | null,"search": unknown,"updated_at": string,"warranty_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "brand"?: string | null,"created_at"?: string,"created_by"?: string | null,"household_id": string,"id"?: string,"is_private"?: boolean,"kind": string,"model"?: string | null,"name": string,"notes"?: string | null,"policy_number"?: string | null,"purchase_date"?: string | null,"search"?: never,"updated_at"?: string,"warranty_until"?: string | null
                  }
                  Update: {
                    "brand"?: string | null,"created_at"?: string,"created_by"?: string | null,"household_id"?: string,"id"?: string,"is_private"?: boolean,"kind"?: string,"model"?: string | null,"name"?: string,"notes"?: string | null,"policy_number"?: string | null,"purchase_date"?: string | null,"search"?: never,"updated_at"?: string,"warranty_until"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "items_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "items_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"member_labels": {
                  Row: {
                    "label": string,"owner_id": string,"person_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "label": string,"owner_id": string,"person_id": string,"updated_at"?: string
                  }
                  Update: {
                    "label"?: string,"owner_id"?: string,"person_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_labels_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "member_labels_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "colour": string,"created_at": string,"id": string,"name": string,"quiet_end": string,"quiet_on": boolean,"quiet_start": string,"summary_on": boolean,"summary_time": string,"time_zone": string,"updated_at": string,"username": string,"week_start": number
                  }
                  ComputedFields: never
                  Insert: {
                    "colour": string,"created_at"?: string,"id": string,"name": string,"quiet_end"?: string,"quiet_on"?: boolean,"quiet_start"?: string,"summary_on"?: boolean,"summary_time"?: string,"time_zone"?: string,"updated_at"?: string,"username": string,"week_start"?: number
                  }
                  Update: {
                    "colour"?: string,"created_at"?: string,"id"?: string,"name"?: string,"quiet_end"?: string,"quiet_on"?: boolean,"quiet_start"?: string,"summary_on"?: boolean,"summary_time"?: string,"time_zone"?: string,"updated_at"?: string,"username"?: string,"week_start"?: number
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"id": string,"p256dh": string,"person_id": string,"user_agent": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"id"?: string,"p256dh": string,"person_id"?: string,"user_agent"?: string | null
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"id"?: string,"p256dh"?: string,"person_id"?: string,"user_agent"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reminder_history": {
                  Row: {
                    "at": string,"by": string | null,"due_date": string,"due_time": string | null,"id": string,"outcome": string,"reminder_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "at"?: string,"by"?: string | null,"due_date": string,"due_time"?: string | null,"id"?: string,"outcome": string,"reminder_id": string
                  }
                  Update: {
                    "at"?: string,"by"?: string | null,"due_date"?: string,"due_time"?: string | null,"id"?: string,"outcome"?: string,"reminder_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reminder_history_by_fkey"
      columns: ["by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminder_history_reminder_id_fkey"
      columns: ["reminder_id"]
isOneToOne: false
      referencedRelation: "reminders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminder_history_reminder_id_fkey"
      columns: ["reminder_id"]
isOneToOne: false
      referencedRelation: "reminders_with_rules"
      referencedColumns: ["id"]
    }
                  ]
                },"reminders": {
                  Row: {
                    "alert_offsets": Json | null,"amount": number | null,"assignee_id": string | null,"category": string,"created_at": string,"created_by": string | null,"currency": string | null,"custom_category_id": string | null,"done_at": string | null,"done_by": string | null,"dose": string | null,"dose_times": (string)[] | null,"due_date": string | null,"due_time": string | null,"first_dose_after": string | null,"household_id": string,"id": string,"important": boolean,"is_private": boolean,"item_id": string | null,"notes": string | null,"repeat_anchor": string | null,"repeat_every": number | null,"repeat_kind": string | null,"repeat_unit": string | null,"repeat_until": string | null,"search": unknown,"stock": number | null,"stock_set_at": string | null,"title": string,"updated_at": string,"when_not_done": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "alert_offsets"?: Json | null,"amount"?: number | null,"assignee_id"?: string | null,"category": string,"created_at"?: string,"created_by"?: string | null,"currency"?: string | null,"custom_category_id"?: string | null,"done_at"?: string | null,"done_by"?: string | null,"dose"?: string | null,"dose_times"?: (string)[] | null,"due_date"?: string | null,"due_time"?: string | null,"first_dose_after"?: string | null,"household_id": string,"id"?: string,"important": boolean,"is_private"?: boolean,"item_id"?: string | null,"notes"?: string | null,"repeat_anchor"?: string | null,"repeat_every"?: number | null,"repeat_kind"?: string | null,"repeat_unit"?: string | null,"repeat_until"?: string | null,"search"?: never,"stock"?: number | null,"stock_set_at"?: string | null,"title": string,"updated_at"?: string,"when_not_done"?: string | null
                  }
                  Update: {
                    "alert_offsets"?: Json | null,"amount"?: number | null,"assignee_id"?: string | null,"category"?: string,"created_at"?: string,"created_by"?: string | null,"currency"?: string | null,"custom_category_id"?: string | null,"done_at"?: string | null,"done_by"?: string | null,"dose"?: string | null,"dose_times"?: (string)[] | null,"due_date"?: string | null,"due_time"?: string | null,"first_dose_after"?: string | null,"household_id"?: string,"id"?: string,"important"?: boolean,"is_private"?: boolean,"item_id"?: string | null,"notes"?: string | null,"repeat_anchor"?: string | null,"repeat_every"?: number | null,"repeat_kind"?: string | null,"repeat_unit"?: string | null,"repeat_until"?: string | null,"search"?: never,"stock"?: number | null,"stock_set_at"?: string | null,"title"?: string,"updated_at"?: string,"when_not_done"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "reminders_assignee_id_fkey"
      columns: ["assignee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminders_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminders_custom_category_id_fkey"
      columns: ["custom_category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminders_done_by_fkey"
      columns: ["done_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminders_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminders_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "items"
      referencedColumns: ["id"]
    }
                  ]
                },"suggestions": {
                  Row: {
                    "created_at": string,"created_by": string,"document_id": string | null,"household_id": string,"id": string,"problem": string | null,"proposal": Json | null,"provider": string | null,"source_url": string | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string,"document_id"?: string | null,"household_id": string,"id"?: string,"problem"?: string | null,"proposal"?: Json | null,"provider"?: string | null,"source_url"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"document_id"?: string | null,"household_id"?: string,"id"?: string,"problem"?: string | null,"proposal"?: Json | null,"provider"?: string | null,"source_url"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "suggestions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "suggestions_document_id_fkey"
      columns: ["document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "suggestions_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "current_history": {
                  Row: {
                    "at": string,"by": string | null,"due_date": string,"due_time": string | null,"id": string,"outcome": string,"reminder_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "reminder_history_by_fkey"
      columns: ["by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminder_history_reminder_id_fkey"
      columns: ["reminder_id"]
isOneToOne: false
      referencedRelation: "reminders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminder_history_reminder_id_fkey"
      columns: ["reminder_id"]
isOneToOne: false
      referencedRelation: "reminders_with_rules"
      referencedColumns: ["id"]
    }
                  ]
                },"reminders_with_rules": {
                  Row: {
                    "alert_offsets": Json | null,"amount": number | null,"assignee_id": string | null,"category": string,"category_name": string | null,"created_at": string,"created_by": string | null,"currency": string | null,"custom_category_id": string | null,"done_at": string | null,"done_by": string | null,"dose": string | null,"dose_times": (string)[] | null,"due_date": string | null,"due_time": string | null,"first_dose_after": string | null,"household_id": string,"id": string,"important": boolean,"is_private": boolean,"item_id": string | null,"notes": string | null,"repeat_anchor": string | null,"repeat_every": number | null,"repeat_kind": string | null,"repeat_unit": string | null,"repeat_until": string | null,"rule_alerts": Json | null,"rule_when_not_done": string | null,"search": unknown,"stock": number | null,"stock_set_at": string | null,"title": string,"updated_at": string,"when_not_done": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "reminders_assignee_id_fkey"
      columns: ["assignee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminders_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminders_custom_category_id_fkey"
      columns: ["custom_category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminders_done_by_fkey"
      columns: ["done_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminders_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminders_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "items"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "alerts_tick":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"answer_household_request":
{ Args: { "accept": boolean,"request": string }; Returns: undefined
                           },
"approve_suggestion":
{ Args: { "p_item"?: string,"p_reminder"?: string,"p_suggestion": string }; Returns: undefined
                           },
"category_uses":
{ Args: { "p_category": string }; Returns: number
                           },
"create_household":
{ Args: { "household_name": string }; Returns: string
                           },
"create_invite":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"household_pending_requests":
{ Args: { "target": string }; Returns: {
              "created_at": string,"id": string,"name": string,"username": string
            }[]
                           },
"invite_hash":
{ Args: { "token": string }; Returns: string
                           },
"invite_status":
{ Args: { "token": string }; Returns: string
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_member":
{ Args: { "target": string }; Returns: boolean
                           },
"is_member_of":
{ Args: { "person": string,"target": string }; Returns: boolean
                           },
"issue_invite":
{ Args: { "by_person": string }; Returns: string
                           },
"list_invites":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,"expires_at": string,"id": string,"revoked_at": string,"used_at": string,"used_by_name": string,"used_by_username": string
            }[]
                           },
"may_join":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"my_household_requests":
{ Args: Record<PropertyKey, never>; Returns: {
              "asked_by_name": string,"asked_by_username": string,"created_at": string,"household_id": string,"household_name": string,"id": string
            }[]
                           },
"redeem_invite":
{ Args: { "token": string }; Returns: string
                           },
"remove_category":
{ Args: { "p_category": string,"p_move_to"?: string,"p_move_to_custom"?: string }; Returns: number
                           },
"request_household_member":
{ Args: { "target": string,"who": string }; Returns: string
                           },
"resolve_occurrences":
{ Args: { "entries": Json,"expected_due": string,"new_due": string,"one_off"?: Json,"reminder": string }; Returns: undefined
                           },
"revoke_invite":
{ Args: { "invite": string }; Returns: undefined
                           },
"save_push_subscription":
{ Args: { "auth": string,"endpoint": string,"p256dh": string,"user_agent": string }; Returns: undefined
                           },
"save_suggestion":
{ Args: { "p_household": string,"p_item": Json,"p_reminders": Json,"p_suggestion": string }; Returns: string
                           },
"search_everything":
{ Args: { "p_household"?: string,"p_mine"?: boolean,"p_terms": (string)[] }; Returns: {
              "detail": string,"due_date": string,"household_id": string,"id": string,"item_id": string,"kind": string,"rank": number,"reminder_id": string,"snippet": string,"title": string
            }[]
                           },
"shared_ai_keys":
{ Args: Record<PropertyKey, never>; Returns: {
              "household_id": string,"owner_id": string,"owner_name": string,"provider": string
            }[]
                           },
"shares_household_with":
{ Args: { "person": string }; Returns: boolean
                           },
"undo_occurrence":
{ Args: { "entry": string }; Returns: undefined
                           },
"username_available":
{ Args: { "candidate": string }; Returns: boolean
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
