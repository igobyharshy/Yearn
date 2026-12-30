
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "answers": {
                  Row: {
                    "answered_at": string,"author_id": string,"body": string | null,"choice": string | null,"choices": (string)[] | null,"edited_at": string | null,"id": string,"media_kind": string | null,"media_path": string | null,"on_time": boolean,"passed": boolean,"saved_at": string,"thread_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answered_at": string,"author_id": string,"body"?: string | null,"choice"?: string | null,"choices"?: (string)[] | null,"edited_at"?: string | null,"id": string,"media_kind"?: string | null,"media_path"?: string | null,"on_time"?: boolean,"passed"?: boolean,"saved_at"?: string,"thread_id": string
                  }
                  Update: {
                    "answered_at"?: string,"author_id"?: string,"body"?: string | null,"choice"?: string | null,"choices"?: (string)[] | null,"edited_at"?: string | null,"id"?: string,"media_kind"?: string | null,"media_path"?: string | null,"on_time"?: boolean,"passed"?: boolean,"saved_at"?: string,"thread_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "answers_thread_id_fkey"
      columns: ["thread_id"]
isOneToOne: false
      referencedRelation: "threads"
      referencedColumns: ["id"]
    }
                  ]
                },"bucket_items": {
                  Row: {
                    "couple_id": string,"created_at": string,"created_by": string,"done_at": string | null,"id": string,"note": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "couple_id": string,"created_at"?: string,"created_by"?: string,"done_at"?: string | null,"id"?: string,"note"?: string | null,"title": string
                  }
                  Update: {
                    "couple_id"?: string,"created_at"?: string,"created_by"?: string,"done_at"?: string | null,"id"?: string,"note"?: string | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bucket_items_couple_id_fkey"
      columns: ["couple_id"]
isOneToOne: false
      referencedRelation: "couples"
      referencedColumns: ["id"]
    }
                  ]
                },"busy_blocks": {
                  Row: {
                    "ends_at": string,"id": number,"source_id": string | null,"starts_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ends_at": string,"id"?: never,"source_id"?: string | null,"starts_at": string,"user_id": string
                  }
                  Update: {
                    "ends_at"?: string,"id"?: never,"source_id"?: string | null,"starts_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "busy_blocks_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "calendar_sources"
      referencedColumns: ["id"]
    }
                  ]
                },"calendar_sources": {
                  Row: {
                    "created_at": string,"id": string,"label": string,"last_error": string | null,"last_synced_at": string | null,"url": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"label": string,"last_error"?: string | null,"last_synced_at"?: string | null,"url": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"label"?: string,"last_error"?: string | null,"last_synced_at"?: string | null,"url"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"checkins": {
                  Row: {
                    "closeness": number,"couple_id": string,"created_at": string,"energy": number,"user_id": string,"want_more": string | null,"week": string,"went_well": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "closeness": number,"couple_id": string,"created_at"?: string,"energy": number,"user_id"?: string,"want_more"?: string | null,"week": string,"went_well"?: string | null
                  }
                  Update: {
                    "closeness"?: number,"couple_id"?: string,"created_at"?: string,"energy"?: number,"user_id"?: string,"want_more"?: string | null,"week"?: string,"went_well"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "checkins_couple_id_fkey"
      columns: ["couple_id"]
isOneToOne: false
      referencedRelation: "couples"
      referencedColumns: ["id"]
    }
                  ]
                },"couple_members": {
                  Row: {
                    "couple_id": string,"joined_at": string,"left_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "couple_id": string,"joined_at"?: string,"left_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "couple_id"?: string,"joined_at"?: string,"left_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "couple_members_couple_id_fkey"
      columns: ["couple_id"]
isOneToOne: false
      referencedRelation: "couples"
      referencedColumns: ["id"]
    }
                  ]
                },"couple_pulse": {
                  Row: {
                    "area": string,"at": string,"couple_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area": string,"at"?: string,"couple_id": string
                  }
                  Update: {
                    "area"?: string,"at"?: string,"couple_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "couple_pulse_couple_id_fkey"
      columns: ["couple_id"]
isOneToOne: false
      referencedRelation: "couples"
      referencedColumns: ["id"]
    }
                  ]
                },"couples": {
                  Row: {
                    "created_at": string,"depth": string,"ended_at": string | null,"id": string,"living": string | null,"stage": string | null,"together_since": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"depth"?: string,"ended_at"?: string | null,"id"?: string,"living"?: string | null,"stage"?: string | null,"together_since"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"depth"?: string,"ended_at"?: string | null,"id"?: string,"living"?: string | null,"stage"?: string | null,"together_since"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"events": {
                  Row: {
                    "couple_id": string,"created_at": string,"created_by": string,"ends_at": string | null,"id": string,"kind": string,"note": string | null,"on_date": string | null,"place": string | null,"starts_at": string | null,"title": string,"yearly": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "couple_id": string,"created_at"?: string,"created_by"?: string,"ends_at"?: string | null,"id"?: string,"kind"?: string,"note"?: string | null,"on_date"?: string | null,"place"?: string | null,"starts_at"?: string | null,"title": string,"yearly"?: boolean
                  }
                  Update: {
                    "couple_id"?: string,"created_at"?: string,"created_by"?: string,"ends_at"?: string | null,"id"?: string,"kind"?: string,"note"?: string | null,"on_date"?: string | null,"place"?: string | null,"starts_at"?: string | null,"title"?: string,"yearly"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_couple_id_fkey"
      columns: ["couple_id"]
isOneToOne: false
      referencedRelation: "couples"
      referencedColumns: ["id"]
    }
                  ]
                },"invites": {
                  Row: {
                    "code": string,"couple_id": string,"created_at": string,"created_by": string,"expires_at": string,"used_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"couple_id": string,"created_at"?: string,"created_by": string,"expires_at"?: string,"used_at"?: string | null
                  }
                  Update: {
                    "code"?: string,"couple_id"?: string,"created_at"?: string,"created_by"?: string,"expires_at"?: string,"used_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "invites_couple_id_fkey"
      columns: ["couple_id"]
isOneToOne: false
      referencedRelation: "couples"
      referencedColumns: ["id"]
    }
                  ]
                },"memories": {
                  Row: {
                    "body": string | null,"bucket_item_id": string | null,"couple_id": string,"created_at": string,"created_by": string,"happened_on": string,"id": string,"media_path": string | null,"thread_id": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"bucket_item_id"?: string | null,"couple_id": string,"created_at"?: string,"created_by"?: string,"happened_on"?: string,"id"?: string,"media_path"?: string | null,"thread_id"?: string | null,"title": string
                  }
                  Update: {
                    "body"?: string | null,"bucket_item_id"?: string | null,"couple_id"?: string,"created_at"?: string,"created_by"?: string,"happened_on"?: string,"id"?: string,"media_path"?: string | null,"thread_id"?: string | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "memories_bucket_item_id_fkey"
      columns: ["bucket_item_id"]
isOneToOne: false
      referencedRelation: "bucket_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "memories_couple_id_fkey"
      columns: ["couple_id"]
isOneToOne: false
      referencedRelation: "couples"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "memories_thread_id_fkey"
      columns: ["thread_id"]
isOneToOne: false
      referencedRelation: "threads"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "author_id": string,"body": string,"created_at": string,"id": string,"thread_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string,"body": string,"created_at"?: string,"id": string,"thread_id": string
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"created_at"?: string,"id"?: string,"thread_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_thread_id_fkey"
      columns: ["thread_id"]
isOneToOne: false
      referencedRelation: "threads"
      referencedColumns: ["id"]
    }
                  ]
                },"nudge_settings": {
                  Row: {
                    "answers": boolean,"checkins": boolean,"messages": boolean,"plans": boolean,"quiet": boolean,"quiet_from": string,"quiet_to": string,"reminder": boolean,"reminder_at": string,"repair": boolean,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answers"?: boolean,"checkins"?: boolean,"messages"?: boolean,"plans"?: boolean,"quiet"?: boolean,"quiet_from"?: string,"quiet_to"?: string,"reminder"?: boolean,"reminder_at"?: string,"repair"?: boolean,"user_id"?: string
                  }
                  Update: {
                    "answers"?: boolean,"checkins"?: boolean,"messages"?: boolean,"plans"?: boolean,"quiet"?: boolean,"quiet_from"?: string,"quiet_to"?: string,"reminder"?: boolean,"reminder_at"?: string,"repair"?: boolean,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"packs": {
                  Row: {
                    "active": boolean,"description": string,"id": string,"kind": string,"position": number,"shelf": string | null,"title": string,"topic": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"description": string,"id": string,"kind": string,"position"?: number,"shelf"?: string | null,"title": string,"topic": string
                  }
                  Update: {
                    "active"?: boolean,"description"?: string,"id"?: string,"kind"?: string,"position"?: number,"shelf"?: string | null,"title"?: string,"topic"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "packs_topic_fkey"
      columns: ["topic"]
isOneToOne: false
      referencedRelation: "topics"
      referencedColumns: ["slug"]
    }
                  ]
                },"pet_places": {
                  Row: {
                    "couple_id": string,"spot": string,"thing": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "couple_id": string,"spot": string,"thing"?: string | null
                  }
                  Update: {
                    "couple_id"?: string,"spot"?: string,"thing"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pet_places_couple_id_fkey"
      columns: ["couple_id"]
isOneToOne: false
      referencedRelation: "couples"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pet_places_thing_fkey"
      columns: ["thing"]
isOneToOne: false
      referencedRelation: "pet_shop"
      referencedColumns: ["id"]
    }
                  ]
                },"pet_shop": {
                  Row: {
                    "id": string,"price": number,"spot": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string,"price": number,"spot"?: string | null
                  }
                  Update: {
                    "id"?: string,"price"?: number,"spot"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"pet_things": {
                  Row: {
                    "cost": number,"couple_id": string,"created_at": string,"thing": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cost": number,"couple_id": string,"created_at"?: string,"thing": string
                  }
                  Update: {
                    "cost"?: number,"couple_id"?: string,"created_at"?: string,"thing"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pet_things_couple_id_fkey"
      columns: ["couple_id"]
isOneToOne: false
      referencedRelation: "couples"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pet_things_thing_fkey"
      columns: ["thing"]
isOneToOne: false
      referencedRelation: "pet_shop"
      referencedColumns: ["id"]
    }
                  ]
                },"pet_treats": {
                  Row: {
                    "cost": number,"couple_id": string,"created_at": string,"food": string,"id": string,"pet_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cost": number,"couple_id": string,"created_at"?: string,"food": string,"id": string,"pet_id": string
                  }
                  Update: {
                    "cost"?: number,"couple_id"?: string,"created_at"?: string,"food"?: string,"id"?: string,"pet_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pet_treats_couple_id_fkey"
      columns: ["couple_id"]
isOneToOne: false
      referencedRelation: "couples"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pet_treats_food_fkey"
      columns: ["food"]
isOneToOne: false
      referencedRelation: "pet_shop"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pet_treats_pet_id_fkey"
      columns: ["pet_id"]
isOneToOne: false
      referencedRelation: "pets"
      referencedColumns: ["id"]
    }
                  ]
                },"pet_types": {
                  Row: {
                    "in_water": boolean,"kind": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "in_water": boolean,"kind": string,"type": string
                  }
                  Update: {
                    "in_water"?: boolean,"kind"?: string,"type"?: string
                  }
                  Relationships: [
                    
                  ]
                },"pets": {
                  Row: {
                    "cleaned_at": string | null,"cost": number,"couple_id": string,"created_at": string,"created_by": string,"eyes": string | null,"fed_at": string | null,"head": string | null,"id": string,"kind": string,"name": string,"neck": string | null,"petted_at": string | null,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cleaned_at"?: string | null,"cost": number,"couple_id": string,"created_at"?: string,"created_by": string,"eyes"?: string | null,"fed_at"?: string | null,"head"?: string | null,"id": string,"kind": string,"name": string,"neck"?: string | null,"petted_at"?: string | null,"type": string
                  }
                  Update: {
                    "cleaned_at"?: string | null,"cost"?: number,"couple_id"?: string,"created_at"?: string,"created_by"?: string,"eyes"?: string | null,"fed_at"?: string | null,"head"?: string | null,"id"?: string,"kind"?: string,"name"?: string,"neck"?: string | null,"petted_at"?: string | null,"type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pets_couple_id_fkey"
      columns: ["couple_id"]
isOneToOne: false
      referencedRelation: "couples"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pets_eyes_fkey"
      columns: ["eyes"]
isOneToOne: false
      referencedRelation: "pet_shop"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pets_head_fkey"
      columns: ["head"]
isOneToOne: false
      referencedRelation: "pet_shop"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pets_kind_type_fkey"
      columns: ["kind","type"]
isOneToOne: false
      referencedRelation: "pet_types"
      referencedColumns: ["kind","type"]
    },{
      foreignKeyName: "pets_neck_fkey"
      columns: ["neck"]
isOneToOne: false
      referencedRelation: "pet_shop"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "birthday": string | null,"created_at": string,"display_name": string,"face": string,"fruit": string,"fruit_color": string,"id": string,"onboarded_at": string | null,"shape": string,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "birthday"?: string | null,"created_at"?: string,"display_name": string,"face"?: string,"fruit"?: string,"fruit_color"?: string,"id": string,"onboarded_at"?: string | null,"shape"?: string,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "birthday"?: string | null,"created_at"?: string,"display_name"?: string,"face"?: string,"fruit"?: string,"fruit_color"?: string,"id"?: string,"onboarded_at"?: string | null,"shape"?: string,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"prompt_feedback": {
                  Row: {
                    "couple_id": string | null,"created_at": string,"id": string,"prompt_id": string,"reason": string,"skipped": boolean,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "couple_id"?: string | null,"created_at"?: string,"id"?: string,"prompt_id": string,"reason": string,"skipped"?: boolean,"user_id": string
                  }
                  Update: {
                    "couple_id"?: string | null,"created_at"?: string,"id"?: string,"prompt_id"?: string,"reason"?: string,"skipped"?: boolean,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "prompt_feedback_couple_id_fkey"
      columns: ["couple_id"]
isOneToOne: false
      referencedRelation: "couples"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "prompt_feedback_prompt_id_fkey"
      columns: ["prompt_id"]
isOneToOne: false
      referencedRelation: "prompts"
      referencedColumns: ["id"]
    }
                  ]
                },"prompts": {
                  Row: {
                    "active": boolean,"body": string,"daily": boolean,"depth": string,"follow_up": string | null,"id": string,"intro": string | null,"kind": string,"living": (string)[] | null,"options": NonNullable<Json>,"pack_id": string | null,"pack_position": number | null,"stages": (string)[] | null,"topic": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"body": string,"daily"?: boolean,"depth"?: string,"follow_up"?: string | null,"id": string,"intro"?: string | null,"kind": string,"living"?: (string)[] | null,"options"?: NonNullable<Json>,"pack_id"?: string | null,"pack_position"?: number | null,"stages"?: (string)[] | null,"topic": string
                  }
                  Update: {
                    "active"?: boolean,"body"?: string,"daily"?: boolean,"depth"?: string,"follow_up"?: string | null,"id"?: string,"intro"?: string | null,"kind"?: string,"living"?: (string)[] | null,"options"?: NonNullable<Json>,"pack_id"?: string | null,"pack_position"?: number | null,"stages"?: (string)[] | null,"topic"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "prompts_pack_id_fkey"
      columns: ["pack_id"]
isOneToOne: false
      referencedRelation: "packs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "prompts_topic_fkey"
      columns: ["topic"]
isOneToOne: false
      referencedRelation: "topics"
      referencedColumns: ["slug"]
    }
                  ]
                },"reactions": {
                  Row: {
                    "created_at": string,"kind": string,"target_id": string,"thread_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"kind": string,"target_id": string,"thread_id": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"kind"?: string,"target_id"?: string,"thread_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reactions_thread_id_fkey"
      columns: ["thread_id"]
isOneToOne: false
      referencedRelation: "threads"
      referencedColumns: ["id"]
    }
                  ]
                },"repair_sides": {
                  Row: {
                    "confirmed_at": string | null,"feelings": (string)[],"happened": string | null,"missing": string | null,"need": string | null,"own_part": string | null,"ready_at": string | null,"reflection": string | null,"repair_id": string,"understood_at": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmed_at"?: string | null,"feelings"?: (string)[],"happened"?: string | null,"missing"?: string | null,"need"?: string | null,"own_part"?: string | null,"ready_at"?: string | null,"reflection"?: string | null,"repair_id": string,"understood_at"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "confirmed_at"?: string | null,"feelings"?: (string)[],"happened"?: string | null,"missing"?: string | null,"need"?: string | null,"own_part"?: string | null,"ready_at"?: string | null,"reflection"?: string | null,"repair_id"?: string,"understood_at"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "repair_sides_repair_id_fkey"
      columns: ["repair_id"]
isOneToOne: false
      referencedRelation: "repairs"
      referencedColumns: ["id"]
    }
                  ]
                },"repair_steps": {
                  Row: {
                    "accepted_at": string | null,"body": string,"created_at": string,"id": string,"proposed_by": string,"repair_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"body": string,"created_at"?: string,"id"?: string,"proposed_by"?: string,"repair_id": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"body"?: string,"created_at"?: string,"id"?: string,"proposed_by"?: string,"repair_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "repair_steps_repair_id_fkey"
      columns: ["repair_id"]
isOneToOne: false
      referencedRelation: "repairs"
      referencedColumns: ["id"]
    }
                  ]
                },"repairs": {
                  Row: {
                    "couple_id": string,"created_at": string,"id": string,"opened_by": string,"pause_until": string | null,"paused_by": string | null,"revisit_on": string | null,"settled_at": string | null,"status": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "couple_id": string,"created_at"?: string,"id"?: string,"opened_by"?: string,"pause_until"?: string | null,"paused_by"?: string | null,"revisit_on"?: string | null,"settled_at"?: string | null,"status"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "couple_id"?: string,"created_at"?: string,"id"?: string,"opened_by"?: string,"pause_until"?: string | null,"paused_by"?: string | null,"revisit_on"?: string | null,"settled_at"?: string | null,"status"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "repairs_couple_id_fkey"
      columns: ["couple_id"]
isOneToOne: false
      referencedRelation: "couples"
      referencedColumns: ["id"]
    }
                  ]
                },"support_requests": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"replied_at": string | null,"reply": string | null,"status": string,"subject": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"id"?: string,"replied_at"?: string | null,"reply"?: string | null,"status"?: string,"subject": string,"user_id"?: string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"replied_at"?: string | null,"reply"?: string | null,"status"?: string,"subject"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"tasks": {
                  Row: {
                    "check_in_on": string | null,"couple_id": string,"created_at": string,"created_by": string,"done_at": string | null,"done_by": string | null,"due_on": string | null,"id": string,"note": string | null,"owner_id": string | null,"repair_id": string | null,"thread_id": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "check_in_on"?: string | null,"couple_id": string,"created_at"?: string,"created_by"?: string,"done_at"?: string | null,"done_by"?: string | null,"due_on"?: string | null,"id"?: string,"note"?: string | null,"owner_id"?: string | null,"repair_id"?: string | null,"thread_id"?: string | null,"title": string
                  }
                  Update: {
                    "check_in_on"?: string | null,"couple_id"?: string,"created_at"?: string,"created_by"?: string,"done_at"?: string | null,"done_by"?: string | null,"due_on"?: string | null,"id"?: string,"note"?: string | null,"owner_id"?: string | null,"repair_id"?: string | null,"thread_id"?: string | null,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_couple_id_fkey"
      columns: ["couple_id"]
isOneToOne: false
      referencedRelation: "couples"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_repair_id_fkey"
      columns: ["repair_id"]
isOneToOne: false
      referencedRelation: "repairs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_thread_id_fkey"
      columns: ["thread_id"]
isOneToOne: false
      referencedRelation: "threads"
      referencedColumns: ["id"]
    }
                  ]
                },"thread_reads": {
                  Row: {
                    "last_read_at": string,"thread_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "last_read_at"?: string,"thread_id": string,"user_id": string
                  }
                  Update: {
                    "last_read_at"?: string,"thread_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "thread_reads_thread_id_fkey"
      columns: ["thread_id"]
isOneToOne: false
      referencedRelation: "threads"
      referencedColumns: ["id"]
    }
                  ]
                },"threads": {
                  Row: {
                    "couple_id": string,"created_at": string,"created_by": string | null,"day": string | null,"id": string,"prompt_id": string,"source": string
                  }
                  ComputedFields: never
                  Insert: {
                    "couple_id": string,"created_at"?: string,"created_by"?: string | null,"day"?: string | null,"id"?: string,"prompt_id": string,"source": string
                  }
                  Update: {
                    "couple_id"?: string,"created_at"?: string,"created_by"?: string | null,"day"?: string | null,"id"?: string,"prompt_id"?: string,"source"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "threads_couple_id_fkey"
      columns: ["couple_id"]
isOneToOne: false
      referencedRelation: "couples"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "threads_prompt_id_fkey"
      columns: ["prompt_id"]
isOneToOne: false
      referencedRelation: "prompts"
      referencedColumns: ["id"]
    }
                  ]
                },"topic_preferences": {
                  Row: {
                    "enabled": boolean,"topic": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "enabled": boolean,"topic": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "enabled"?: boolean,"topic"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "topic_preferences_topic_fkey"
      columns: ["topic"]
isOneToOne: false
      referencedRelation: "topics"
      referencedColumns: ["slug"]
    }
                  ]
                },"topics": {
                  Row: {
                    "description": string,"label": string,"position": number,"sensitive": boolean,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"label": string,"position"?: number,"sensitive"?: boolean,"slug": string
                  }
                  Update: {
                    "description"?: string,"label"?: string,"position"?: number,"sensitive"?: boolean,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invite":
{ Args: { "p_bring"?: boolean,"p_code": string }; Returns: string
                           },
"accept_step":
{ Args: { "p_due"?: string,"p_step": string }; Returns: string
                           },
"adopt_pet":
{ Args: { "p_cost": number,"p_id": string,"p_kind": string,"p_name": string,"p_type": string }; Returns: undefined
                           },
"allow_signup":
{ Args: { "p_ip_hash": string }; Returns: boolean
                           },
"buy_pet_thing":
{ Args: { "p_cost": number,"p_thing": string }; Returns: undefined
                           },
"calendars_connected":
{ Args: Record<PropertyKey, never>; Returns: {
              "mine": number,"read_at": string,"theirs": number
            }[]
                           },
"care_for_pet":
{ Args: { "p_how": string,"p_pet": string }; Returns: undefined
                           },
"checkin_status":
{ Args: { "p_week": string }; Returns: {
              "mine": boolean,"theirs": boolean
            }[]
                           },
"confirm_reflection":
{ Args: { "p_missing"?: string,"p_ok": boolean,"p_repair": string }; Returns: undefined
                           },
"create_invite":
{ Args: { "p_renew"?: boolean }; Returns: {
              "code": string,
"couple_id": string,
"created_at": string,
"created_by": string,
"expires_at": string,
"used_at": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "invites"
        isOneToOne: true
        isSetofReturn: false
      } },
"delete_my_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"delete_my_past":
{ Args: { "p_couple": string }; Returns: undefined
                           },
"dress_pet":
{ Args: { "p_pet": string,"p_spot": string,"p_thing": string }; Returns: undefined
                           },
"drop_devices":
{ Args: { "p_addresses": (string)[],"p_key": string }; Returns: undefined
                           },
"end_couple":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"finish_repair":
{ Args: { "p_again"?: boolean,"p_repair": string }; Returns: undefined
                           },
"forget_device":
{ Args: { "p_address": string }; Returns: undefined
                           },
"forget_other_devices":
{ Args: { "p_address"?: string }; Returns: undefined
                           },
"i_am_here":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"inbox":
{ Args: Record<PropertyKey, never>; Returns: {
              "body": string,"created_at": string,"day": string,"depth": string,"follow_up": string,"i_answered": boolean,"i_passed": boolean,"intro": string,"kind": string,"last_activity_at": string,"message_count": number,"options": Json,"pack_id": string,"pack_kind": string,"pack_position": number,"pack_title": string,"partner_answered": boolean,"partner_passed": boolean,"prompt_id": string,"source": string,"status": string,"thread_id": string,"topic": string,"unread": number
            }[]
                           },
"keep_web_keys":
{ Args: { "p_key": string,"p_keys": Json }; Returns: Json
                           },
"mark_all_read":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"mark_pack_read":
{ Args: { "p_pack": string }; Returns: undefined
                           },
"mark_read":
{ Args: { "p_thread": string }; Returns: undefined
                           },
"my_files":
{ Args: { "p_couple"?: string }; Returns: string[]
                           },
"my_past":
{ Args: Record<PropertyKey, never>; Returns: {
              "answers": number,"couple_id": string,"ended_at": string,"messages": number,"other": number,"started_at": string
            }[]
                           },
"my_solo_start":
{ Args: Record<PropertyKey, never>; Returns: {
              "answers": number,"plans": number,"us": number
            }[]
                           },
"open_daily":
{ Args: { "p_day": string }; Returns: string
                           },
"open_pack":
{ Args: { "p_pack": string }; Returns: undefined
                           },
"open_thread":
{ Args: { "p_prompt": string }; Returns: string
                           },
"our_coins":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"our_repairs":
{ Args: { "p_today": string }; Returns: {
              "created_at": string,"id": string,"my_ready": boolean,"opened_by": string,"pause_until": string,"paused_by": string,"revisit_on": string,"settled_at": string,"status": string,"their_ready": boolean,"title": string,"turn": string,"updated_at": string
            }[]
                           },
"our_streak":
{ Args: { "p_today": string }; Returns: {
              "current": number,"rest_available": boolean,"rest_day": string,"today_done": boolean,"week": Json
            }[]
                           },
"our_topics":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"pause_repair":
{ Args: { "p_repair": string,"p_until": string }; Returns: undefined
                           },
"place_pet_thing":
{ Args: { "p_spot": string,"p_thing": string }; Returns: undefined
                           },
"preview_invite":
{ Args: { "p_code": string }; Returns: {
              "inviter_face": string,"inviter_fruit": string,"inviter_fruit_color": string,"inviter_name": string,"inviter_shape": string,"state": string
            }[]
                           },
"register_device":
{ Args: { "p_address": string,"p_auth"?: string,"p_key"?: string,"p_kind": string }; Returns: undefined
                           },
"resume_repair":
{ Args: { "p_repair": string }; Returns: undefined
                           },
"search_talk":
{ Args: { "p_query": string }; Returns: {
              "snippet": string,"thread_id": string
            }[]
                           },
"start_couple":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"submit_answer":
{ Args: { "p_answered_at"?: string,"p_body"?: string,"p_choice"?: string,"p_choices"?: (string)[],"p_id": string,"p_media_kind"?: string,"p_media_path"?: string,"p_passed"?: boolean,"p_prompt"?: string,"p_thread": string,"p_timezone"?: string }; Returns: {
              "answered_at": string,
"author_id": string,
"body": string | null,
"choice": string | null,
"choices": (string)[] | null,
"edited_at": string | null,
"id": string,
"media_kind": string | null,
"media_path": string | null,
"on_time": boolean,
"passed": boolean,
"saved_at": string,
"thread_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "answers"
        isOneToOne: true
        isSetofReturn: false
      } },
"swap_daily":
{ Args: { "p_reason"?: string,"p_thread": string }; Returns: string
                           },
"take_nudges":
{ Args: { "p_key": string }; Returns: Json
                           },
"test_nudge":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"treat_pet":
{ Args: { "p_cost": number,"p_food": string,"p_id": string,"p_pet": string }; Returns: undefined
                           },
"web_push_key":
{ Args: Record<PropertyKey, never>; Returns: string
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
  "public": {
          Enums: {
            
          }
        }
} as const
