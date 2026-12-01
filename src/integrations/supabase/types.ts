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
      admin_audit_log: {
        Row: {
          action: string
          actor_email: string | null
          actor_role: string | null
          actor_user_id: string | null
          changes: Json | null
          created_at: string
          entity_id: string | null
          entity_label: string | null
          entity_type: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string | null
          actor_role?: string | null
          actor_user_id?: string | null
          changes?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_label?: string | null
          entity_type: string
          id?: string
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_role?: string | null
          actor_user_id?: string | null
          changes?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_label?: string | null
          entity_type?: string
          id?: string
        }
        Relationships: []
      }
      b2b_admin_messages: {
        Row: {
          b2b_profile_id: string
          body: string
          created_at: string
          email_sent: boolean
          email_sent_at: string | null
          id: string
          read_at: string | null
          sender_name: string | null
          sender_user_id: string | null
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          b2b_profile_id: string
          body: string
          created_at?: string
          email_sent?: boolean
          email_sent_at?: string | null
          id?: string
          read_at?: string | null
          sender_name?: string | null
          sender_user_id?: string | null
          subject: string
          updated_at?: string
        }
        Update: {
          b2b_profile_id?: string
          body?: string
          created_at?: string
          email_sent?: boolean
          email_sent_at?: string | null
          id?: string
          read_at?: string | null
          sender_name?: string | null
          sender_user_id?: string | null
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      b2b_authorized_persons: {
        Row: {
          b2b_profile_id: string
          created_at: string
          email: string | null
          first_name: string
          id: string
          invited_at: string | null
          is_active: boolean
          last_name: string
          max_rental_value: number
          notes: string | null
          phone: string | null
          position: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          b2b_profile_id: string
          created_at?: string
          email?: string | null
          first_name: string
          id?: string
          invited_at?: string | null
          is_active?: boolean
          last_name: string
          max_rental_value?: number
          notes?: string | null
          phone?: string | null
          position?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          b2b_profile_id?: string
          created_at?: string
          email?: string | null
          first_name?: string
          id?: string
          invited_at?: string | null
          is_active?: boolean
          last_name?: string
          max_rental_value?: number
          notes?: string | null
          phone?: string | null
          position?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "b2b_authorized_persons_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_authorized_persons_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles_customer"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_category_discounts: {
        Row: {
          b2b_profile_id: string
          category_id: string
          created_at: string
          discount_percent: number
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          b2b_profile_id: string
          category_id: string
          created_at?: string
          discount_percent?: number
          id?: string
          updated_at?: string
        }
        Update: {
          b2b_profile_id?: string
          category_id?: string
          created_at?: string
          discount_percent?: number
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "b2b_category_discounts_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_category_discounts_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles_customer"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_category_discounts_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_customer_prices: {
        Row: {
          b2b_profile_id: string
          created_at: string
          id: string
          notes: string | null
          product_id: string | null
          product_name: string
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          b2b_profile_id: string
          created_at?: string
          id?: string
          notes?: string | null
          product_id?: string | null
          product_name: string
          unit_price: number
          updated_at?: string
        }
        Update: {
          b2b_profile_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          product_id?: string | null
          product_name?: string
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "b2b_customer_prices_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_customer_prices_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles_customer"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_delivery_note_items: {
        Row: {
          condition_notes: string | null
          created_at: string
          delivery_note_id: string
          description: string | null
          id: string
          product_name: string
          quantity: number
          serial_number: string | null
        }
        ComputedFields: never
        Insert: {
          condition_notes?: string | null
          created_at?: string
          delivery_note_id: string
          description?: string | null
          id?: string
          product_name: string
          quantity?: number
          serial_number?: string | null
        }
        Update: {
          condition_notes?: string | null
          created_at?: string
          delivery_note_id?: string
          description?: string | null
          id?: string
          product_name?: string
          quantity?: number
          serial_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "b2b_delivery_note_items_delivery_note_id_fkey"
            columns: ["delivery_note_id"]
            isOneToOne: false
            referencedRelation: "b2b_delivery_notes"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_delivery_notes: {
        Row: {
          additional_defects: string | null
          agb_accepted: boolean
          agb_accepted_at: string | null
          b2b_profile_id: string | null
          created_at: string
          customer_signed_at: string | null
          delivery_note_number: string
          email_sent: boolean
          email_sent_at: string | null
          file_name: string | null
          file_url: string | null
          id: string
          id_check_type: string | null
          id_checked: boolean
          id_checked_at: string | null
          known_defects: string | null
          notes: string | null
          offer_id: string | null
          photo_urls: string[] | null
          protocol_data: NonNullable<Json>
          rental_inquiry_id: string | null
          reservation_id: string | null
          signature_data: string | null
          signed_at: string | null
          signed_place: string | null
          staff_name: string | null
          staff_signature_data: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          additional_defects?: string | null
          agb_accepted?: boolean
          agb_accepted_at?: string | null
          b2b_profile_id?: string | null
          created_at?: string
          customer_signed_at?: string | null
          delivery_note_number: string
          email_sent?: boolean
          email_sent_at?: string | null
          file_name?: string | null
          file_url?: string | null
          id?: string
          id_check_type?: string | null
          id_checked?: boolean
          id_checked_at?: string | null
          known_defects?: string | null
          notes?: string | null
          offer_id?: string | null
          photo_urls?: string[] | null
          protocol_data?: NonNullable<Json>
          rental_inquiry_id?: string | null
          reservation_id?: string | null
          signature_data?: string | null
          signed_at?: string | null
          signed_place?: string | null
          staff_name?: string | null
          staff_signature_data?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          additional_defects?: string | null
          agb_accepted?: boolean
          agb_accepted_at?: string | null
          b2b_profile_id?: string | null
          created_at?: string
          customer_signed_at?: string | null
          delivery_note_number?: string
          email_sent?: boolean
          email_sent_at?: string | null
          file_name?: string | null
          file_url?: string | null
          id?: string
          id_check_type?: string | null
          id_checked?: boolean
          id_checked_at?: string | null
          known_defects?: string | null
          notes?: string | null
          offer_id?: string | null
          photo_urls?: string[] | null
          protocol_data?: NonNullable<Json>
          rental_inquiry_id?: string | null
          reservation_id?: string | null
          signature_data?: string | null
          signed_at?: string | null
          signed_place?: string | null
          staff_name?: string | null
          staff_signature_data?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "b2b_delivery_notes_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_delivery_notes_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles_customer"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_delivery_notes_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "b2b_offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_delivery_notes_rental_inquiry_id_fkey"
            columns: ["rental_inquiry_id"]
            isOneToOne: false
            referencedRelation: "rental_inquiries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_delivery_notes_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "b2b_reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_instance_allocations: {
        Row: {
          created_at: string
          created_by: string | null
          from_at: string
          id: string
          instance_id: string
          kind: string
          managed_product_id: string
          rental_inquiry_id: string
          to_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          from_at: string
          id?: string
          instance_id: string
          kind?: string
          managed_product_id: string
          rental_inquiry_id: string
          to_at: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          from_at?: string
          id?: string
          instance_id?: string
          kind?: string
          managed_product_id?: string
          rental_inquiry_id?: string
          to_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "b2b_instance_allocations_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "b2b_product_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_instance_allocations_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "maintenance_due_overview"
            referencedColumns: ["instance_id"]
          },
          {
            foreignKeyName: "b2b_instance_allocations_rental_inquiry_id_fkey"
            columns: ["rental_inquiry_id"]
            isOneToOne: false
            referencedRelation: "rental_inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_instance_hours_log: {
        Row: {
          created_at: string
          hours: number
          id: string
          instance_id: string
          note: string | null
          recorded_at: string
          recorded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hours: number
          id?: string
          instance_id: string
          note?: string | null
          recorded_at?: string
          recorded_by?: string | null
        }
        Update: {
          created_at?: string
          hours?: number
          id?: string
          instance_id?: string
          note?: string | null
          recorded_at?: string
          recorded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "b2b_instance_hours_log_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "b2b_product_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_instance_hours_log_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "maintenance_due_overview"
            referencedColumns: ["instance_id"]
          },
        ]
      }
      b2b_inventory_damages: {
        Row: {
          amount: number | null
          applied_quantity: number
          b2b_profile_id: string | null
          category: string
          created_at: string
          created_by: string | null
          created_by_name: string | null
          description: string | null
          id: string
          location: string
          needs_repair: boolean
          photo_urls: string[]
          product_name: string
          product_slug: string | null
          protocol_damage_id: string | null
          protocol_number: string | null
          protocol_type: string | null
          quantity: number
          reduces_stock: boolean
          resolved_at: string | null
          resolved_by: string | null
          status: string
          stock_applied: boolean
          todo_item_id: string | null
          todo_list_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          applied_quantity?: number
          b2b_profile_id?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          description?: string | null
          id?: string
          location?: string
          needs_repair?: boolean
          photo_urls?: string[]
          product_name: string
          product_slug?: string | null
          protocol_damage_id?: string | null
          protocol_number?: string | null
          protocol_type?: string | null
          quantity?: number
          reduces_stock?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          stock_applied?: boolean
          todo_item_id?: string | null
          todo_list_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number | null
          applied_quantity?: number
          b2b_profile_id?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          description?: string | null
          id?: string
          location?: string
          needs_repair?: boolean
          photo_urls?: string[]
          product_name?: string
          product_slug?: string | null
          protocol_damage_id?: string | null
          protocol_number?: string | null
          protocol_type?: string | null
          quantity?: number
          reduces_stock?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          stock_applied?: boolean
          todo_item_id?: string | null
          todo_list_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "b2b_inventory_damages_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_inventory_damages_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles_customer"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_inventory_damages_protocol_damage_id_fkey"
            columns: ["protocol_damage_id"]
            isOneToOne: false
            referencedRelation: "b2b_protocol_damages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_inventory_damages_todo_item_id_fkey"
            columns: ["todo_item_id"]
            isOneToOne: false
            referencedRelation: "staff_todo_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_inventory_damages_todo_list_id_fkey"
            columns: ["todo_list_id"]
            isOneToOne: false
            referencedRelation: "staff_todo_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_invoice_items: {
        Row: {
          created_at: string
          description: string | null
          discount_percent: number
          id: string
          image_url: string | null
          invoice_id: string
          item_type: string
          parent_item_index: number | null
          product_name: string
          quantity: number
          rental_end: string | null
          rental_start: string | null
          total_price: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          discount_percent?: number
          id?: string
          image_url?: string | null
          invoice_id: string
          item_type?: string
          parent_item_index?: number | null
          product_name: string
          quantity?: number
          rental_end?: string | null
          rental_start?: string | null
          total_price?: number
          unit_price?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          discount_percent?: number
          id?: string
          image_url?: string | null
          invoice_id?: string
          item_type?: string
          parent_item_index?: number | null
          product_name?: string
          quantity?: number
          rental_end?: string | null
          rental_start?: string | null
          total_price?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "b2b_invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "b2b_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_invoices: {
        Row: {
          amount: number
          b2b_profile_id: string
          created_at: string
          credited_amount: number
          customer_address: string | null
          customer_city: string | null
          customer_company: string | null
          customer_country: string | null
          customer_postal_code: string | null
          delivery_cost: number
          due_date: string | null
          email_sent: boolean
          email_sent_at: string | null
          file_name: string | null
          file_url: string | null
          gross_amount: number
          id: string
          invoice_date: string | null
          invoice_kind: string
          invoice_number: string | null
          is_reverse_charge: boolean
          net_amount: number
          notes: string | null
          parent_invoice_id: string | null
          payment_due_days: number
          payment_terms: string
          reservation_id: string | null
          source_offer_id: string | null
          status: string
          updated_at: string
          vat_amount: number
          vat_id_at_creation: string | null
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          b2b_profile_id: string
          created_at?: string
          credited_amount?: number
          customer_address?: string | null
          customer_city?: string | null
          customer_company?: string | null
          customer_country?: string | null
          customer_postal_code?: string | null
          delivery_cost?: number
          due_date?: string | null
          email_sent?: boolean
          email_sent_at?: string | null
          file_name?: string | null
          file_url?: string | null
          gross_amount?: number
          id?: string
          invoice_date?: string | null
          invoice_kind?: string
          invoice_number?: string | null
          is_reverse_charge?: boolean
          net_amount?: number
          notes?: string | null
          parent_invoice_id?: string | null
          payment_due_days?: number
          payment_terms?: string
          reservation_id?: string | null
          source_offer_id?: string | null
          status?: string
          updated_at?: string
          vat_amount?: number
          vat_id_at_creation?: string | null
          vat_rate?: number
        }
        Update: {
          amount?: number
          b2b_profile_id?: string
          created_at?: string
          credited_amount?: number
          customer_address?: string | null
          customer_city?: string | null
          customer_company?: string | null
          customer_country?: string | null
          customer_postal_code?: string | null
          delivery_cost?: number
          due_date?: string | null
          email_sent?: boolean
          email_sent_at?: string | null
          file_name?: string | null
          file_url?: string | null
          gross_amount?: number
          id?: string
          invoice_date?: string | null
          invoice_kind?: string
          invoice_number?: string | null
          is_reverse_charge?: boolean
          net_amount?: number
          notes?: string | null
          parent_invoice_id?: string | null
          payment_due_days?: number
          payment_terms?: string
          reservation_id?: string | null
          source_offer_id?: string | null
          status?: string
          updated_at?: string
          vat_amount?: number
          vat_id_at_creation?: string | null
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "b2b_invoices_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_invoices_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles_customer"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_invoices_parent_invoice_id_fkey"
            columns: ["parent_invoice_id"]
            isOneToOne: false
            referencedRelation: "b2b_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_invoices_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "b2b_reservations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_invoices_source_offer_id_fkey"
            columns: ["source_offer_id"]
            isOneToOne: false
            referencedRelation: "b2b_offers"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_local_category_content: {
        Row: {
          category: string
          created_at: string
          faqs: NonNullable<Json>
          hookline: string | null
          id: string
          is_published: boolean
          location: string
          standort_fakten: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          faqs?: NonNullable<Json>
          hookline?: string | null
          id?: string
          is_published?: boolean
          location: string
          standort_fakten?: string | null
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          faqs?: NonNullable<Json>
          hookline?: string | null
          id?: string
          is_published?: boolean
          location?: string
          standort_fakten?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      b2b_maintenance_intervals: {
        Row: {
          created_at: string
          id: string
          instance_id: string
          interval_type: Database["public"]["Enums"]["maintenance_interval_type"]
          interval_value: number | null
          is_active: boolean
          last_done_at: string | null
          last_done_hours: number | null
          next_due_at: string | null
          next_due_hours: number | null
          notes: string | null
          title: string
          updated_at: string
          warn_days_before: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          instance_id: string
          interval_type: Database["public"]["Enums"]["maintenance_interval_type"]
          interval_value?: number | null
          is_active?: boolean
          last_done_at?: string | null
          last_done_hours?: number | null
          next_due_at?: string | null
          next_due_hours?: number | null
          notes?: string | null
          title: string
          updated_at?: string
          warn_days_before?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          instance_id?: string
          interval_type?: Database["public"]["Enums"]["maintenance_interval_type"]
          interval_value?: number | null
          is_active?: boolean
          last_done_at?: string | null
          last_done_hours?: number | null
          next_due_at?: string | null
          next_due_hours?: number | null
          notes?: string | null
          title?: string
          updated_at?: string
          warn_days_before?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "b2b_maintenance_intervals_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "b2b_product_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_maintenance_intervals_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "maintenance_due_overview"
            referencedColumns: ["instance_id"]
          },
        ]
      }
      b2b_maintenance_log: {
        Row: {
          attachments: Json | null
          cost: number | null
          created_at: string
          description: string | null
          hours_at_service: number | null
          id: string
          instance_id: string
          interval_id: string | null
          parts_replaced: string | null
          performed_at: string
          performed_by: string | null
          performed_by_name: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          attachments?: Json | null
          cost?: number | null
          created_at?: string
          description?: string | null
          hours_at_service?: number | null
          id?: string
          instance_id: string
          interval_id?: string | null
          parts_replaced?: string | null
          performed_at?: string
          performed_by?: string | null
          performed_by_name?: string | null
          title: string
        }
        Update: {
          attachments?: Json | null
          cost?: number | null
          created_at?: string
          description?: string | null
          hours_at_service?: number | null
          id?: string
          instance_id?: string
          interval_id?: string | null
          parts_replaced?: string | null
          performed_at?: string
          performed_by?: string | null
          performed_by_name?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "b2b_maintenance_log_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "b2b_product_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_maintenance_log_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "maintenance_due_overview"
            referencedColumns: ["instance_id"]
          },
          {
            foreignKeyName: "b2b_maintenance_log_interval_id_fkey"
            columns: ["interval_id"]
            isOneToOne: false
            referencedRelation: "b2b_maintenance_intervals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_maintenance_log_interval_id_fkey"
            columns: ["interval_id"]
            isOneToOne: false
            referencedRelation: "maintenance_due_overview"
            referencedColumns: ["interval_id"]
          },
        ]
      }
      b2b_managed_product_location_prices: {
        Row: {
          created_at: string
          id: string
          location: string
          managed_product_id: string
          price_base_1_3_cd: number | null
          price_from_1_rd: number | null
          price_from_1_week: number | null
          price_from_10_rd: number | null
          price_from_2_weeks: number | null
          price_from_20_rd: number | null
          price_from_3_rd: number | null
          price_from_3_weeks: number | null
          price_from_4_weeks: number | null
          price_short_1_3_rd: number | null
          price_weekend_num: number | null
          surcharge_per_cd_from_4: number | null
          surcharge_per_cd_from_8: number | null
          tier_prices_manual: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          location: string
          managed_product_id: string
          price_base_1_3_cd?: number | null
          price_from_1_rd?: number | null
          price_from_1_week?: number | null
          price_from_10_rd?: number | null
          price_from_2_weeks?: number | null
          price_from_20_rd?: number | null
          price_from_3_rd?: number | null
          price_from_3_weeks?: number | null
          price_from_4_weeks?: number | null
          price_short_1_3_rd?: number | null
          price_weekend_num?: number | null
          surcharge_per_cd_from_4?: number | null
          surcharge_per_cd_from_8?: number | null
          tier_prices_manual?: string[]
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          location?: string
          managed_product_id?: string
          price_base_1_3_cd?: number | null
          price_from_1_rd?: number | null
          price_from_1_week?: number | null
          price_from_10_rd?: number | null
          price_from_2_weeks?: number | null
          price_from_20_rd?: number | null
          price_from_3_rd?: number | null
          price_from_3_weeks?: number | null
          price_from_4_weeks?: number | null
          price_short_1_3_rd?: number | null
          price_weekend_num?: number | null
          surcharge_per_cd_from_4?: number | null
          surcharge_per_cd_from_8?: number | null
          tier_prices_manual?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "b2b_managed_product_location_prices_managed_product_id_fkey"
            columns: ["managed_product_id"]
            isOneToOne: false
            referencedRelation: "b2b_managed_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_managed_product_location_prices_managed_product_id_fkey"
            columns: ["managed_product_id"]
            isOneToOne: false
            referencedRelation: "maintenance_due_overview"
            referencedColumns: ["managed_product_id"]
          },
          {
            foreignKeyName: "b2b_managed_product_location_prices_managed_product_id_fkey"
            columns: ["managed_product_id"]
            isOneToOne: false
            referencedRelation: "managed_products_public"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_managed_products: {
        Row: {
          addon_options: NonNullable<Json>
          available_locations: string[]
          category: string
          created_at: string
          created_by: string | null
          deposit_amount: number | null
          description: string | null
          detailed_description: string | null
          direct_booking_config: Json | null
          drive_type: string | null
          external_manual_url: string | null
          features: string[]
          has_fuel_tank: boolean
          id: string
          image_alts: string[]
          images: string[]
          is_published: boolean
          main_category: string
          min_rental_months: number | null
          model_name: string | null
          name: string
          offer_unit: string | null
          offer_unit_price: number | null
          offer_vat_rate: number
          on_request: boolean
          pdf_url: string | null
          price_base_1_3_cd: number | null
          price_from_1_rd: number | null
          price_from_1_week: number | null
          price_from_10_rd: number | null
          price_from_2_weeks: number | null
          price_from_20_rd: number | null
          price_from_3_rd: number | null
          price_from_3_weeks: number | null
          price_from_4_weeks: number | null
          price_per_day: string | null
          price_per_month: string | null
          price_short_1_3_rd: number | null
          price_unit_label: string | null
          price_weekend: string | null
          price_weekend_num: number | null
          prices_same_all_locations: boolean
          pricing_scheme: string
          quantities: NonNullable<Json>
          quantity_notes: NonNullable<Json>
          related_slugs: string[]
          rental_notes: string[]
          rentware_code: NonNullable<Json>
          seo_draft_faqs: Json | null
          seo_draft_generated_at: string | null
          seo_draft_meta_description: string | null
          seo_faqs: NonNullable<Json>
          seo_local_content: NonNullable<Json>
          seo_meta_description: string | null
          seo_title: string | null
          seo_use_case_bau: string | null
          seo_use_case_event: string | null
          seo_use_case_privat: string | null
          slug: string
          sort_order: number | null
          spec_order: string[] | null
          specifications: NonNullable<Json>
          stocked_locations: string[] | null
          subcategory: string | null
          suggested_accessory_slugs: string[]
          surcharge_per_cd_from_4: number | null
          surcharge_per_cd_from_8: number | null
          tags: string[]
          tier_prices_manual: string[]
          tracks_battery_level: boolean
          tracks_operating_hours: boolean
          updated_at: string
          updated_by: string | null
          video_url: string | null
          video_urls: string[]
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          addon_options?: NonNullable<Json>
          available_locations?: string[]
          category: string
          created_at?: string
          created_by?: string | null
          deposit_amount?: number | null
          description?: string | null
          detailed_description?: string | null
          direct_booking_config?: Json | null
          drive_type?: string | null
          external_manual_url?: string | null
          features?: string[]
          has_fuel_tank?: boolean
          id?: string
          image_alts?: string[]
          images?: string[]
          is_published?: boolean
          main_category?: string
          min_rental_months?: number | null
          model_name?: string | null
          name: string
          offer_unit?: string | null
          offer_unit_price?: number | null
          offer_vat_rate?: number
          on_request?: boolean
          pdf_url?: string | null
          price_base_1_3_cd?: number | null
          price_from_1_rd?: number | null
          price_from_1_week?: number | null
          price_from_10_rd?: number | null
          price_from_2_weeks?: number | null
          price_from_20_rd?: number | null
          price_from_3_rd?: number | null
          price_from_3_weeks?: number | null
          price_from_4_weeks?: number | null
          price_per_day?: string | null
          price_per_month?: string | null
          price_short_1_3_rd?: number | null
          price_unit_label?: string | null
          price_weekend?: string | null
          price_weekend_num?: number | null
          prices_same_all_locations?: boolean
          pricing_scheme?: string
          quantities?: NonNullable<Json>
          quantity_notes?: NonNullable<Json>
          related_slugs?: string[]
          rental_notes?: string[]
          rentware_code?: NonNullable<Json>
          seo_draft_faqs?: Json | null
          seo_draft_generated_at?: string | null
          seo_draft_meta_description?: string | null
          seo_faqs?: NonNullable<Json>
          seo_local_content?: NonNullable<Json>
          seo_meta_description?: string | null
          seo_title?: string | null
          seo_use_case_bau?: string | null
          seo_use_case_event?: string | null
          seo_use_case_privat?: string | null
          slug: string
          sort_order?: number | null
          spec_order?: string[] | null
          specifications?: NonNullable<Json>
          stocked_locations?: string[] | null
          subcategory?: string | null
          suggested_accessory_slugs?: string[]
          surcharge_per_cd_from_4?: number | null
          surcharge_per_cd_from_8?: number | null
          tags?: string[]
          tier_prices_manual?: string[]
          tracks_battery_level?: boolean
          tracks_operating_hours?: boolean
          updated_at?: string
          updated_by?: string | null
          video_url?: string | null
          video_urls?: string[]
          weight_kg?: number | null
        }
        Update: {
          addon_options?: NonNullable<Json>
          available_locations?: string[]
          category?: string
          created_at?: string
          created_by?: string | null
          deposit_amount?: number | null
          description?: string | null
          detailed_description?: string | null
          direct_booking_config?: Json | null
          drive_type?: string | null
          external_manual_url?: string | null
          features?: string[]
          has_fuel_tank?: boolean
          id?: string
          image_alts?: string[]
          images?: string[]
          is_published?: boolean
          main_category?: string
          min_rental_months?: number | null
          model_name?: string | null
          name?: string
          offer_unit?: string | null
          offer_unit_price?: number | null
          offer_vat_rate?: number
          on_request?: boolean
          pdf_url?: string | null
          price_base_1_3_cd?: number | null
          price_from_1_rd?: number | null
          price_from_1_week?: number | null
          price_from_10_rd?: number | null
          price_from_2_weeks?: number | null
          price_from_20_rd?: number | null
          price_from_3_rd?: number | null
          price_from_3_weeks?: number | null
          price_from_4_weeks?: number | null
          price_per_day?: string | null
          price_per_month?: string | null
          price_short_1_3_rd?: number | null
          price_unit_label?: string | null
          price_weekend?: string | null
          price_weekend_num?: number | null
          prices_same_all_locations?: boolean
          pricing_scheme?: string
          quantities?: NonNullable<Json>
          quantity_notes?: NonNullable<Json>
          related_slugs?: string[]
          rental_notes?: string[]
          rentware_code?: NonNullable<Json>
          seo_draft_faqs?: Json | null
          seo_draft_generated_at?: string | null
          seo_draft_meta_description?: string | null
          seo_faqs?: NonNullable<Json>
          seo_local_content?: NonNullable<Json>
          seo_meta_description?: string | null
          seo_title?: string | null
          seo_use_case_bau?: string | null
          seo_use_case_event?: string | null
          seo_use_case_privat?: string | null
          slug?: string
          sort_order?: number | null
          spec_order?: string[] | null
          specifications?: NonNullable<Json>
          stocked_locations?: string[] | null
          subcategory?: string | null
          suggested_accessory_slugs?: string[]
          surcharge_per_cd_from_4?: number | null
          surcharge_per_cd_from_8?: number | null
          tags?: string[]
          tier_prices_manual?: string[]
          tracks_battery_level?: boolean
          tracks_operating_hours?: boolean
          updated_at?: string
          updated_by?: string | null
          video_url?: string | null
          video_urls?: string[]
          weight_kg?: number | null
        }
        Relationships: []
      }
      b2b_offer_items: {
        Row: {
          created_at: string
          description: string | null
          discount_percent: number
          id: string
          offer_id: string
          product_name: string
          quantity: number
          rental_end: string | null
          rental_start: string | null
          total_price: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          discount_percent?: number
          id?: string
          offer_id: string
          product_name: string
          quantity?: number
          rental_end?: string | null
          rental_start?: string | null
          total_price?: number
          unit_price?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          discount_percent?: number
          id?: string
          offer_id?: string
          product_name?: string
          quantity?: number
          rental_end?: string | null
          rental_start?: string | null
          total_price?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "b2b_offer_items_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "b2b_offers"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_offers: {
        Row: {
          accepted_at: string | null
          additional_services: Json | null
          b2b_profile_id: string
          created_at: string
          created_by_staff_name: string | null
          created_by_user_id: string | null
          customer_signature_data: string | null
          delivery_cost: number
          deposit: number | null
          email_sent: boolean
          email_sent_at: string | null
          feedback_coupon_code: string | null
          file_name: string | null
          file_url: string | null
          gross_amount: number
          id: string
          is_reverse_charge: boolean
          issuing_location: string | null
          net_amount: number
          notes: string | null
          offer_date: string
          offer_number: string
          reservation_id: string | null
          return_location: string | null
          status: string
          updated_at: string
          valid_until: string | null
          vat_amount: number
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          additional_services?: Json | null
          b2b_profile_id: string
          created_at?: string
          created_by_staff_name?: string | null
          created_by_user_id?: string | null
          customer_signature_data?: string | null
          delivery_cost?: number
          deposit?: number | null
          email_sent?: boolean
          email_sent_at?: string | null
          feedback_coupon_code?: string | null
          file_name?: string | null
          file_url?: string | null
          gross_amount?: number
          id?: string
          is_reverse_charge?: boolean
          issuing_location?: string | null
          net_amount?: number
          notes?: string | null
          offer_date: string
          offer_number: string
          reservation_id?: string | null
          return_location?: string | null
          status?: string
          updated_at?: string
          valid_until?: string | null
          vat_amount?: number
          vat_rate?: number
        }
        Update: {
          accepted_at?: string | null
          additional_services?: Json | null
          b2b_profile_id?: string
          created_at?: string
          created_by_staff_name?: string | null
          created_by_user_id?: string | null
          customer_signature_data?: string | null
          delivery_cost?: number
          deposit?: number | null
          email_sent?: boolean
          email_sent_at?: string | null
          feedback_coupon_code?: string | null
          file_name?: string | null
          file_url?: string | null
          gross_amount?: number
          id?: string
          is_reverse_charge?: boolean
          issuing_location?: string | null
          net_amount?: number
          notes?: string | null
          offer_date?: string
          offer_number?: string
          reservation_id?: string | null
          return_location?: string | null
          status?: string
          updated_at?: string
          valid_until?: string | null
          vat_amount?: number
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "b2b_offers_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_offers_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles_customer"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_offers_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "b2b_reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_operating_hours_readings: {
        Row: {
          cleanliness: string | null
          created_at: string
          delivery_note_id: string | null
          fuel_level: string | null
          id: string
          instance_id: string | null
          kind: string
          location: string | null
          managed_product_id: string | null
          mileage_km: number | null
          operating_hours: number | null
          product_name: string
          protocol_number: string | null
          recorded_at: string
          recorded_by: string | null
          rental_inquiry_id: string | null
          return_protocol_id: string | null
        }
        ComputedFields: never
        Insert: {
          cleanliness?: string | null
          created_at?: string
          delivery_note_id?: string | null
          fuel_level?: string | null
          id?: string
          instance_id?: string | null
          kind: string
          location?: string | null
          managed_product_id?: string | null
          mileage_km?: number | null
          operating_hours?: number | null
          product_name: string
          protocol_number?: string | null
          recorded_at?: string
          recorded_by?: string | null
          rental_inquiry_id?: string | null
          return_protocol_id?: string | null
        }
        Update: {
          cleanliness?: string | null
          created_at?: string
          delivery_note_id?: string | null
          fuel_level?: string | null
          id?: string
          instance_id?: string | null
          kind?: string
          location?: string | null
          managed_product_id?: string | null
          mileage_km?: number | null
          operating_hours?: number | null
          product_name?: string
          protocol_number?: string | null
          recorded_at?: string
          recorded_by?: string | null
          rental_inquiry_id?: string | null
          return_protocol_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "b2b_operating_hours_readings_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "b2b_product_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_operating_hours_readings_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "maintenance_due_overview"
            referencedColumns: ["instance_id"]
          },
          {
            foreignKeyName: "b2b_operating_hours_readings_managed_product_id_fkey"
            columns: ["managed_product_id"]
            isOneToOne: false
            referencedRelation: "b2b_managed_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_operating_hours_readings_managed_product_id_fkey"
            columns: ["managed_product_id"]
            isOneToOne: false
            referencedRelation: "maintenance_due_overview"
            referencedColumns: ["managed_product_id"]
          },
          {
            foreignKeyName: "b2b_operating_hours_readings_managed_product_id_fkey"
            columns: ["managed_product_id"]
            isOneToOne: false
            referencedRelation: "managed_products_public"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_product_instances: {
        Row: {
          created_at: string
          created_by: string | null
          current_operating_hours: number | null
          id: string
          internal_inventory_number: string | null
          location: string
          managed_product_id: string
          notes: string | null
          purchase_date: string | null
          purchase_price: number | null
          serial_number: string | null
          status: Database["public"]["Enums"]["instance_status"]
          supplier: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          current_operating_hours?: number | null
          id?: string
          internal_inventory_number?: string | null
          location: string
          managed_product_id: string
          notes?: string | null
          purchase_date?: string | null
          purchase_price?: number | null
          serial_number?: string | null
          status?: Database["public"]["Enums"]["instance_status"]
          supplier?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          current_operating_hours?: number | null
          id?: string
          internal_inventory_number?: string | null
          location?: string
          managed_product_id?: string
          notes?: string | null
          purchase_date?: string | null
          purchase_price?: number | null
          serial_number?: string | null
          status?: Database["public"]["Enums"]["instance_status"]
          supplier?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "b2b_product_instances_managed_product_id_fkey"
            columns: ["managed_product_id"]
            isOneToOne: false
            referencedRelation: "b2b_managed_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_product_instances_managed_product_id_fkey"
            columns: ["managed_product_id"]
            isOneToOne: false
            referencedRelation: "maintenance_due_overview"
            referencedColumns: ["managed_product_id"]
          },
          {
            foreignKeyName: "b2b_product_instances_managed_product_id_fkey"
            columns: ["managed_product_id"]
            isOneToOne: false
            referencedRelation: "managed_products_public"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_profiles: {
        Row: {
          assigned_contact_override: Json | null
          assigned_location: string | null
          billing_email: string | null
          city: string
          company_name: string
          contact_email: string
          contact_first_name: string
          contact_last_name: string
          contact_phone: string
          contact_position: string | null
          country: string | null
          created_at: string
          credit_limit: number
          credit_limit_requested_at: string | null
          customer_kind: string
          default_payment_terms: string
          deletion_requested_at: string | null
          document_filename: string | null
          document_url: string | null
          email_confirmed: boolean
          house_number: string | null
          id: string
          internal_notes: string | null
          invitation_sent_at: string | null
          legal_form: string | null
          onsite_onboarding: boolean
          payment_due_days: number
          postal_code: string
          postal_invoice: boolean
          rejection_reason: string | null
          sepa_mandate_filename: string | null
          sepa_mandate_url: string | null
          status: Database["public"]["Enums"]["b2b_status"]
          status_changed_at: string | null
          status_changed_by: string | null
          street: string
          tax_id: string | null
          trade_register_number: string | null
          updated_at: string
          used_credit: number
          user_id: string
          vat_id_verified: boolean
          welcome_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_contact_override?: Json | null
          assigned_location?: string | null
          billing_email?: string | null
          city: string
          company_name: string
          contact_email: string
          contact_first_name: string
          contact_last_name: string
          contact_phone: string
          contact_position?: string | null
          country?: string | null
          created_at?: string
          credit_limit?: number
          credit_limit_requested_at?: string | null
          customer_kind?: string
          default_payment_terms?: string
          deletion_requested_at?: string | null
          document_filename?: string | null
          document_url?: string | null
          email_confirmed?: boolean
          house_number?: string | null
          id?: string
          internal_notes?: string | null
          invitation_sent_at?: string | null
          legal_form?: string | null
          onsite_onboarding?: boolean
          payment_due_days?: number
          postal_code: string
          postal_invoice?: boolean
          rejection_reason?: string | null
          sepa_mandate_filename?: string | null
          sepa_mandate_url?: string | null
          status?: Database["public"]["Enums"]["b2b_status"]
          status_changed_at?: string | null
          status_changed_by?: string | null
          street: string
          tax_id?: string | null
          trade_register_number?: string | null
          updated_at?: string
          used_credit?: number
          user_id: string
          vat_id_verified?: boolean
          welcome_sent_at?: string | null
        }
        Update: {
          assigned_contact_override?: Json | null
          assigned_location?: string | null
          billing_email?: string | null
          city?: string
          company_name?: string
          contact_email?: string
          contact_first_name?: string
          contact_last_name?: string
          contact_phone?: string
          contact_position?: string | null
          country?: string | null
          created_at?: string
          credit_limit?: number
          credit_limit_requested_at?: string | null
          customer_kind?: string
          default_payment_terms?: string
          deletion_requested_at?: string | null
          document_filename?: string | null
          document_url?: string | null
          email_confirmed?: boolean
          house_number?: string | null
          id?: string
          internal_notes?: string | null
          invitation_sent_at?: string | null
          legal_form?: string | null
          onsite_onboarding?: boolean
          payment_due_days?: number
          postal_code?: string
          postal_invoice?: boolean
          rejection_reason?: string | null
          sepa_mandate_filename?: string | null
          sepa_mandate_url?: string | null
          status?: Database["public"]["Enums"]["b2b_status"]
          status_changed_at?: string | null
          status_changed_by?: string | null
          street?: string
          tax_id?: string | null
          trade_register_number?: string | null
          updated_at?: string
          used_credit?: number
          user_id?: string
          vat_id_verified?: boolean
          welcome_sent_at?: string | null
        }
        Relationships: []
      }
      b2b_protocol_damages: {
        Row: {
          amount: number | null
          b2b_profile_id: string | null
          billed: boolean
          category: string
          created_at: string
          created_by: string | null
          delivery_note_id: string | null
          description: string | null
          id: string
          item_name: string | null
          photo_urls: string[]
          protocol_type: string
          return_protocol_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          b2b_profile_id?: string | null
          billed?: boolean
          category?: string
          created_at?: string
          created_by?: string | null
          delivery_note_id?: string | null
          description?: string | null
          id?: string
          item_name?: string | null
          photo_urls?: string[]
          protocol_type: string
          return_protocol_id?: string | null
        }
        Update: {
          amount?: number | null
          b2b_profile_id?: string | null
          billed?: boolean
          category?: string
          created_at?: string
          created_by?: string | null
          delivery_note_id?: string | null
          description?: string | null
          id?: string
          item_name?: string | null
          photo_urls?: string[]
          protocol_type?: string
          return_protocol_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "b2b_protocol_damages_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_protocol_damages_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles_customer"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_protocol_damages_delivery_note_id_fkey"
            columns: ["delivery_note_id"]
            isOneToOne: false
            referencedRelation: "b2b_delivery_notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_protocol_damages_return_protocol_id_fkey"
            columns: ["return_protocol_id"]
            isOneToOne: false
            referencedRelation: "b2b_return_protocols"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_reservations: {
        Row: {
          additional_services: Json | null
          b2b_profile_id: string
          category_slug: string | null
          created_at: string
          deposit: number | null
          discounted_price: number | null
          end_date: string | null
          end_time: string | null
          id: string
          inquiry_id: string | null
          location: string
          notes: string | null
          order_code: string | null
          original_price: number | null
          product_id: string
          product_name: string | null
          quantity: number
          rental_group_id: string | null
          start_date: string
          start_time: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          additional_services?: Json | null
          b2b_profile_id: string
          category_slug?: string | null
          created_at?: string
          deposit?: number | null
          discounted_price?: number | null
          end_date?: string | null
          end_time?: string | null
          id?: string
          inquiry_id?: string | null
          location: string
          notes?: string | null
          order_code?: string | null
          original_price?: number | null
          product_id: string
          product_name?: string | null
          quantity?: number
          rental_group_id?: string | null
          start_date: string
          start_time?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          additional_services?: Json | null
          b2b_profile_id?: string
          category_slug?: string | null
          created_at?: string
          deposit?: number | null
          discounted_price?: number | null
          end_date?: string | null
          end_time?: string | null
          id?: string
          inquiry_id?: string | null
          location?: string
          notes?: string | null
          order_code?: string | null
          original_price?: number | null
          product_id?: string
          product_name?: string | null
          quantity?: number
          rental_group_id?: string | null
          start_date?: string
          start_time?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "b2b_reservations_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_reservations_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles_customer"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_reservations_inquiry_id_fkey"
            columns: ["inquiry_id"]
            isOneToOne: false
            referencedRelation: "rental_inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_return_extra_charges: {
        Row: {
          b2b_profile_id: string | null
          billed: boolean
          created_at: string
          id: string
          label: string
          notes: string | null
          quantity: number
          return_protocol_id: string
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          b2b_profile_id?: string | null
          billed?: boolean
          created_at?: string
          id?: string
          label: string
          notes?: string | null
          quantity?: number
          return_protocol_id: string
          unit_price?: number
        }
        Update: {
          b2b_profile_id?: string | null
          billed?: boolean
          created_at?: string
          id?: string
          label?: string
          notes?: string | null
          quantity?: number
          return_protocol_id?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "b2b_return_extra_charges_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_return_extra_charges_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles_customer"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_return_extra_charges_return_protocol_id_fkey"
            columns: ["return_protocol_id"]
            isOneToOne: false
            referencedRelation: "b2b_return_protocols"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_return_protocol_items: {
        Row: {
          condition: string
          condition_notes: string | null
          created_at: string
          description: string | null
          id: string
          product_name: string
          quantity: number
          return_protocol_id: string
          serial_number: string | null
        }
        ComputedFields: never
        Insert: {
          condition?: string
          condition_notes?: string | null
          created_at?: string
          description?: string | null
          id?: string
          product_name: string
          quantity?: number
          return_protocol_id: string
          serial_number?: string | null
        }
        Update: {
          condition?: string
          condition_notes?: string | null
          created_at?: string
          description?: string | null
          id?: string
          product_name?: string
          quantity?: number
          return_protocol_id?: string
          serial_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "b2b_return_protocol_items_return_protocol_id_fkey"
            columns: ["return_protocol_id"]
            isOneToOne: false
            referencedRelation: "b2b_return_protocols"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_return_protocols: {
        Row: {
          additional_defects_at_return: string | null
          all_items_returned: boolean
          b2b_profile_id: string | null
          cleaning_required: boolean
          condition_notes: string | null
          created_at: string
          customer_signature_data: string | null
          damage_description: string | null
          damages_total: number
          delivery_note_id: string | null
          email_sent: boolean
          email_sent_at: string | null
          extra_charges_total: number
          file_name: string | null
          file_url: string | null
          id: string
          id_check_type: string | null
          id_checked: boolean
          id_checked_at: string | null
          known_defects_from_delivery: string | null
          meter_reading_end: string | null
          meter_reading_start: string | null
          missing_items_notes: string | null
          notes: string | null
          overall_condition: string
          photo_urls: string[] | null
          protocol_data: NonNullable<Json>
          rental_inquiry_id: string | null
          reservation_id: string | null
          return_protocol_number: string
          signed_at: string | null
          signed_place: string | null
          staff_name: string | null
          staff_signature_data: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          additional_defects_at_return?: string | null
          all_items_returned?: boolean
          b2b_profile_id?: string | null
          cleaning_required?: boolean
          condition_notes?: string | null
          created_at?: string
          customer_signature_data?: string | null
          damage_description?: string | null
          damages_total?: number
          delivery_note_id?: string | null
          email_sent?: boolean
          email_sent_at?: string | null
          extra_charges_total?: number
          file_name?: string | null
          file_url?: string | null
          id?: string
          id_check_type?: string | null
          id_checked?: boolean
          id_checked_at?: string | null
          known_defects_from_delivery?: string | null
          meter_reading_end?: string | null
          meter_reading_start?: string | null
          missing_items_notes?: string | null
          notes?: string | null
          overall_condition?: string
          photo_urls?: string[] | null
          protocol_data?: NonNullable<Json>
          rental_inquiry_id?: string | null
          reservation_id?: string | null
          return_protocol_number: string
          signed_at?: string | null
          signed_place?: string | null
          staff_name?: string | null
          staff_signature_data?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          additional_defects_at_return?: string | null
          all_items_returned?: boolean
          b2b_profile_id?: string | null
          cleaning_required?: boolean
          condition_notes?: string | null
          created_at?: string
          customer_signature_data?: string | null
          damage_description?: string | null
          damages_total?: number
          delivery_note_id?: string | null
          email_sent?: boolean
          email_sent_at?: string | null
          extra_charges_total?: number
          file_name?: string | null
          file_url?: string | null
          id?: string
          id_check_type?: string | null
          id_checked?: boolean
          id_checked_at?: string | null
          known_defects_from_delivery?: string | null
          meter_reading_end?: string | null
          meter_reading_start?: string | null
          missing_items_notes?: string | null
          notes?: string | null
          overall_condition?: string
          photo_urls?: string[] | null
          protocol_data?: NonNullable<Json>
          rental_inquiry_id?: string | null
          reservation_id?: string | null
          return_protocol_number?: string
          signed_at?: string | null
          signed_place?: string | null
          staff_name?: string | null
          staff_signature_data?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "b2b_return_protocols_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_return_protocols_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles_customer"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_return_protocols_delivery_note_id_fkey"
            columns: ["delivery_note_id"]
            isOneToOne: false
            referencedRelation: "b2b_delivery_notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_return_protocols_rental_inquiry_id_fkey"
            columns: ["rental_inquiry_id"]
            isOneToOne: false
            referencedRelation: "rental_inquiries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_return_protocols_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "b2b_reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      b2b_transport_orders: {
        Row: {
          cost_charged: boolean
          created_at: string
          created_by: string | null
          done_at: string | null
          done_by: string | null
          due_at: string
          from_location: string
          id: string
          instance_id: string
          managed_product_id: string
          rental_inquiry_id: string | null
          status: string
          to_location: string
          transport_cost: number | null
        }
        ComputedFields: never
        Insert: {
          cost_charged?: boolean
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          done_by?: string | null
          due_at: string
          from_location: string
          id?: string
          instance_id: string
          managed_product_id: string
          rental_inquiry_id?: string | null
          status?: string
          to_location: string
          transport_cost?: number | null
        }
        Update: {
          cost_charged?: boolean
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          done_by?: string | null
          due_at?: string
          from_location?: string
          id?: string
          instance_id?: string
          managed_product_id?: string
          rental_inquiry_id?: string | null
          status?: string
          to_location?: string
          transport_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "b2b_transport_orders_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "b2b_product_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_transport_orders_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "maintenance_due_overview"
            referencedColumns: ["instance_id"]
          },
          {
            foreignKeyName: "b2b_transport_orders_rental_inquiry_id_fkey"
            columns: ["rental_inquiry_id"]
            isOneToOne: false
            referencedRelation: "rental_inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      call_digest_log: {
        Row: {
          call_count: number
          digest_date: string
          id: string
          mailbox: string
          sent_at: string
        }
        ComputedFields: never
        Insert: {
          call_count?: number
          digest_date: string
          id?: string
          mailbox: string
          sent_at?: string
        }
        Update: {
          call_count?: number
          digest_date?: string
          id?: string
          mailbox?: string
          sent_at?: string
        }
        Relationships: []
      }
      cash_journal: {
        Row: {
          amount: number
          cash_register: string | null
          company_name: string | null
          customer_name: string | null
          document_number: string | null
          id: string
          kind: string
          label: string | null
          logged_at: string
          order_code: string | null
          payment_date: string
          reference: string | null
          source_id: string
          source_table: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          cash_register?: string | null
          company_name?: string | null
          customer_name?: string | null
          document_number?: string | null
          id?: string
          kind: string
          label?: string | null
          logged_at?: string
          order_code?: string | null
          payment_date: string
          reference?: string | null
          source_id: string
          source_table: string
        }
        Update: {
          amount?: number
          cash_register?: string | null
          company_name?: string | null
          customer_name?: string | null
          document_number?: string | null
          id?: string
          kind?: string
          label?: string | null
          logged_at?: string
          order_code?: string | null
          payment_date?: string
          reference?: string | null
          source_id?: string
          source_table?: string
        }
        Relationships: []
      }
      credit_note_number_counters: {
        Row: {
          last_value: number
          month: number
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          last_value?: number
          month: number
          updated_at?: string
          year: number
        }
        Update: {
          last_value?: number
          month?: number
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      credit_note_refunds: {
        Row: {
          allocations: NonNullable<Json>
          amount_cents: number
          bank_reference: string | null
          created_at: string
          created_by: string
          credit_note_id: string
          id: string
          payout_method: string
          receipt_path: string | null
          receipt_snapshot: Json | null
          refund_kind: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allocations?: NonNullable<Json>
          amount_cents: number
          bank_reference?: string | null
          created_at?: string
          created_by: string
          credit_note_id: string
          id?: string
          payout_method?: string
          receipt_path?: string | null
          receipt_snapshot?: Json | null
          refund_kind?: string
          status?: string
          updated_at?: string
        }
        Update: {
          allocations?: NonNullable<Json>
          amount_cents?: number
          bank_reference?: string | null
          created_at?: string
          created_by?: string
          credit_note_id?: string
          id?: string
          payout_method?: string
          receipt_path?: string | null
          receipt_snapshot?: Json | null
          refund_kind?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_note_refunds_credit_note_id_fkey"
            columns: ["credit_note_id"]
            isOneToOne: true
            referencedRelation: "inquiry_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_note_series_counters: {
        Row: {
          last_value: number
          month: number
          series: string
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          last_value?: number
          month: number
          series: string
          updated_at?: string
          year: number
        }
        Update: {
          last_value?: number
          month?: number
          series?: string
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      crm_customers: {
        Row: {
          address_form: string
          b2b_profile_id: string | null
          city: string | null
          company_name: string | null
          country: string | null
          created_at: string
          created_by: string | null
          customer_kind: string
          email: string | null
          first_name: string | null
          id: string
          last_name: string | null
          location: string | null
          notes: string | null
          phone: string | null
          postal_code: string | null
          salutation: string | null
          street: string | null
          updated_at: string
          vat_id: string | null
        }
        ComputedFields: never
        Insert: {
          address_form?: string
          b2b_profile_id?: string | null
          city?: string | null
          company_name?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          customer_kind?: string
          email?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          location?: string | null
          notes?: string | null
          phone?: string | null
          postal_code?: string | null
          salutation?: string | null
          street?: string | null
          updated_at?: string
          vat_id?: string | null
        }
        Update: {
          address_form?: string
          b2b_profile_id?: string | null
          city?: string | null
          company_name?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          customer_kind?: string
          email?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          location?: string | null
          notes?: string | null
          phone?: string | null
          postal_code?: string | null
          salutation?: string | null
          street?: string | null
          updated_at?: string
          vat_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_customers_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_customers_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles_customer"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_credit_assessments: {
        Row: {
          checked_at: string
          city: string | null
          company_name: string
          created_at: string
          created_by: string
          crm_customer_id: string | null
          currency: string
          id: string
          notes: string | null
          postal_code: string | null
          rating: string | null
          recommended_limit: number | null
          registration_number: string | null
          report_reference: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          checked_at: string
          city?: string | null
          company_name: string
          created_at?: string
          created_by?: string
          crm_customer_id?: string | null
          currency?: string
          id?: string
          notes?: string | null
          postal_code?: string | null
          rating?: string | null
          recommended_limit?: number | null
          registration_number?: string | null
          report_reference?: string | null
          source?: string
        }
        Update: {
          checked_at?: string
          city?: string | null
          company_name?: string
          created_at?: string
          created_by?: string
          crm_customer_id?: string | null
          currency?: string
          id?: string
          notes?: string | null
          postal_code?: string | null
          rating?: string | null
          recommended_limit?: number | null
          registration_number?: string | null
          report_reference?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_credit_assessments_crm_customer_id_fkey"
            columns: ["crm_customer_id"]
            isOneToOne: false
            referencedRelation: "crm_customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_feedback: {
        Row: {
          answers: NonNullable<Json>
          avg_rating: number | null
          created_at: string
          customer_email: string | null
          customer_name: string | null
          customer_type: string | null
          google_review_confirmed: boolean
          id: string
          internal_note: string | null
          location: string | null
          order_ref: string | null
          ratings: NonNullable<Json>
          recommend_score: number | null
          rented_items: string | null
          source: string | null
          staff_notified_at: string | null
          status: string
          updated_at: string
          voucher_code: string | null
          voucher_sent_at: string | null
          voucher_sent_to: string | null
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          avg_rating?: number | null
          created_at?: string
          customer_email?: string | null
          customer_name?: string | null
          customer_type?: string | null
          google_review_confirmed?: boolean
          id?: string
          internal_note?: string | null
          location?: string | null
          order_ref?: string | null
          ratings?: NonNullable<Json>
          recommend_score?: number | null
          rented_items?: string | null
          source?: string | null
          staff_notified_at?: string | null
          status?: string
          updated_at?: string
          voucher_code?: string | null
          voucher_sent_at?: string | null
          voucher_sent_to?: string | null
        }
        Update: {
          answers?: NonNullable<Json>
          avg_rating?: number | null
          created_at?: string
          customer_email?: string | null
          customer_name?: string | null
          customer_type?: string | null
          google_review_confirmed?: boolean
          id?: string
          internal_note?: string | null
          location?: string | null
          order_ref?: string | null
          ratings?: NonNullable<Json>
          recommend_score?: number | null
          rented_items?: string | null
          source?: string | null
          staff_notified_at?: string | null
          status?: string
          updated_at?: string
          voucher_code?: string | null
          voucher_sent_at?: string | null
          voucher_sent_to?: string | null
        }
        Relationships: []
      }
      delivery_signature_links: {
        Row: {
          created_at: string
          delivery_note_id: string
          expires_at: string
          id: string
          token_hash: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_note_id: string
          expires_at: string
          id?: string
          token_hash: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          delivery_note_id?: string
          expires_at?: string
          id?: string
          token_hash?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "delivery_signature_links_delivery_note_id_fkey"
            columns: ["delivery_note_id"]
            isOneToOne: false
            referencedRelation: "b2b_delivery_notes"
            referencedColumns: ["id"]
          },
        ]
      }
      deposit_refund_digest_log: {
        Row: {
          digest_date: string
          id: string
          refund_count: number
          sent_at: string
          total_amount: number
        }
        ComputedFields: never
        Insert: {
          digest_date: string
          id?: string
          refund_count?: number
          sent_at?: string
          total_amount?: number
        }
        Update: {
          digest_date?: string
          id?: string
          refund_count?: number
          sent_at?: string
          total_amount?: number
        }
        Relationships: []
      }
      deposit_refunds: {
        Row: {
          amount_cents: number
          created_at: string
          created_by: string | null
          created_by_name: string | null
          id: string
          link_id: string
          reason: string | null
          request_id: string | null
          status: string
          stripe_refund_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          id?: string
          link_id: string
          reason?: string | null
          request_id?: string | null
          status?: string
          stripe_refund_id?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          id?: string
          link_id?: string
          reason?: string | null
          request_id?: string | null
          status?: string
          stripe_refund_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deposit_refunds_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "offer_payment_links"
            referencedColumns: ["id"]
          },
        ]
      }
      deposit_settlements: {
        Row: {
          balance: number
          created_at: string
          deductions: NonNullable<Json>
          deductions_gross: number
          deductions_net: number
          deposit_held: number
          id: string
          invoice_id: string | null
          notes: string | null
          offset_amount: number
          paid_amount: number
          payout_date: string | null
          payout_method: string
          payout_status: string
          rent_amount: number
          rental_credit: number
          rental_inquiry_id: string
          settled_at: string
          settled_by: string | null
          settled_by_name: string | null
        }
        ComputedFields: never
        Insert: {
          balance?: number
          created_at?: string
          deductions?: NonNullable<Json>
          deductions_gross?: number
          deductions_net?: number
          deposit_held?: number
          id?: string
          invoice_id?: string | null
          notes?: string | null
          offset_amount?: number
          paid_amount?: number
          payout_date?: string | null
          payout_method?: string
          payout_status?: string
          rent_amount?: number
          rental_credit?: number
          rental_inquiry_id: string
          settled_at?: string
          settled_by?: string | null
          settled_by_name?: string | null
        }
        Update: {
          balance?: number
          created_at?: string
          deductions?: NonNullable<Json>
          deductions_gross?: number
          deductions_net?: number
          deposit_held?: number
          id?: string
          invoice_id?: string | null
          notes?: string | null
          offset_amount?: number
          paid_amount?: number
          payout_date?: string | null
          payout_method?: string
          payout_status?: string
          rent_amount?: number
          rental_credit?: number
          rental_inquiry_id?: string
          settled_at?: string
          settled_by?: string | null
          settled_by_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deposit_settlements_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "inquiry_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deposit_settlements_rental_inquiry_id_fkey"
            columns: ["rental_inquiry_id"]
            isOneToOne: true
            referencedRelation: "rental_inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      google_reviews_cache: {
        Row: {
          created_at: string
          fetched_at: string
          id: string
          place_id: string
          rating: number | null
          reviews: Json | null
          total_reviews: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fetched_at?: string
          id?: string
          place_id: string
          rating?: number | null
          reviews?: Json | null
          total_reviews?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          fetched_at?: string
          id?: string
          place_id?: string
          rating?: number | null
          reviews?: Json | null
          total_reviews?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      inquiry_doc_drafts: {
        Row: {
          data: NonNullable<Json>
          draft_key: string
          inquiry_id: string
          inquiry_type: string
          updated_at: string
          updated_by: string
          updated_by_name: string | null
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          draft_key: string
          inquiry_id: string
          inquiry_type: string
          updated_at?: string
          updated_by?: string
          updated_by_name?: string | null
        }
        Update: {
          data?: NonNullable<Json>
          draft_key?: string
          inquiry_id?: string
          inquiry_type?: string
          updated_at?: string
          updated_by?: string
          updated_by_name?: string | null
        }
        Relationships: []
      }
      inquiry_invoice_items: {
        Row: {
          addons: NonNullable<Json>
          created_at: string
          description: string | null
          discount_percent: number
          id: string
          image_url: string | null
          invoice_id: string
          position: number
          product_name: string
          quantity: number
          rental_end: string | null
          rental_start: string | null
          total_price: number
          unit: string | null
          unit_price: number
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          addons?: NonNullable<Json>
          created_at?: string
          description?: string | null
          discount_percent?: number
          id?: string
          image_url?: string | null
          invoice_id: string
          position?: number
          product_name: string
          quantity?: number
          rental_end?: string | null
          rental_start?: string | null
          total_price?: number
          unit?: string | null
          unit_price?: number
          vat_rate?: number
        }
        Update: {
          addons?: NonNullable<Json>
          created_at?: string
          description?: string | null
          discount_percent?: number
          id?: string
          image_url?: string | null
          invoice_id?: string
          position?: number
          product_name?: string
          quantity?: number
          rental_end?: string | null
          rental_start?: string | null
          total_price?: number
          unit?: string | null
          unit_price?: number
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "inquiry_invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "inquiry_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      inquiry_invoices: {
        Row: {
          cancelled_at: string | null
          company_name: string | null
          created_at: string
          created_by: string | null
          created_by_name: string | null
          credit_reason: string | null
          credit_refund_amount: number | null
          credited_amount: number
          crm_customer_id: string | null
          customer_city: string | null
          customer_country: string
          customer_email: string
          customer_kind: string
          customer_name: string | null
          customer_phone: string | null
          customer_postal_code: string | null
          customer_street: string | null
          deducted_installments: NonNullable<Json>
          delivery_city: string | null
          delivery_cost_delivery: number
          delivery_cost_return: number
          delivery_postal_code: string | null
          delivery_requested: boolean
          delivery_street: string | null
          deposit: number
          dismantle_cost: number
          due_date: string | null
          email_sent: boolean
          email_sent_at: string | null
          file_name: string | null
          file_path: string | null
          file_url: string | null
          gross_amount: number
          id: string
          inquiry_type: string
          installment_number: number | null
          internal_notes: string | null
          invoice_date: string
          invoice_kind: string
          invoice_number: string | null
          location: string | null
          location_email: string | null
          net_amount: number
          notes: string | null
          offer_number: string | null
          paid_amount: number
          paid_at: string | null
          parent_invoice_id: string | null
          payment_due_days: number
          payment_terms: string
          payment_terms_custom: string | null
          payments: NonNullable<Json>
          rental_inquiry_id: string | null
          rental_refund_basis_id: string | null
          return_location: string | null
          return_location_cost: number
          sales_inquiry_id: string | null
          service_period_end: string | null
          service_period_start: string | null
          setup_cost: number
          status: string
          updated_at: string
          vat_amount: number
          vat_id: string | null
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          company_name?: string | null
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          credit_reason?: string | null
          credit_refund_amount?: number | null
          credited_amount?: number
          crm_customer_id?: string | null
          customer_city?: string | null
          customer_country?: string
          customer_email: string
          customer_kind?: string
          customer_name?: string | null
          customer_phone?: string | null
          customer_postal_code?: string | null
          customer_street?: string | null
          deducted_installments?: NonNullable<Json>
          delivery_city?: string | null
          delivery_cost_delivery?: number
          delivery_cost_return?: number
          delivery_postal_code?: string | null
          delivery_requested?: boolean
          delivery_street?: string | null
          deposit?: number
          dismantle_cost?: number
          due_date?: string | null
          email_sent?: boolean
          email_sent_at?: string | null
          file_name?: string | null
          file_path?: string | null
          file_url?: string | null
          gross_amount?: number
          id?: string
          inquiry_type: string
          installment_number?: number | null
          internal_notes?: string | null
          invoice_date?: string
          invoice_kind?: string
          invoice_number?: string | null
          location?: string | null
          location_email?: string | null
          net_amount?: number
          notes?: string | null
          offer_number?: string | null
          paid_amount?: number
          paid_at?: string | null
          parent_invoice_id?: string | null
          payment_due_days?: number
          payment_terms?: string
          payment_terms_custom?: string | null
          payments?: NonNullable<Json>
          rental_inquiry_id?: string | null
          rental_refund_basis_id?: string | null
          return_location?: string | null
          return_location_cost?: number
          sales_inquiry_id?: string | null
          service_period_end?: string | null
          service_period_start?: string | null
          setup_cost?: number
          status?: string
          updated_at?: string
          vat_amount?: number
          vat_id?: string | null
          vat_rate?: number
        }
        Update: {
          cancelled_at?: string | null
          company_name?: string | null
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          credit_reason?: string | null
          credit_refund_amount?: number | null
          credited_amount?: number
          crm_customer_id?: string | null
          customer_city?: string | null
          customer_country?: string
          customer_email?: string
          customer_kind?: string
          customer_name?: string | null
          customer_phone?: string | null
          customer_postal_code?: string | null
          customer_street?: string | null
          deducted_installments?: NonNullable<Json>
          delivery_city?: string | null
          delivery_cost_delivery?: number
          delivery_cost_return?: number
          delivery_postal_code?: string | null
          delivery_requested?: boolean
          delivery_street?: string | null
          deposit?: number
          dismantle_cost?: number
          due_date?: string | null
          email_sent?: boolean
          email_sent_at?: string | null
          file_name?: string | null
          file_path?: string | null
          file_url?: string | null
          gross_amount?: number
          id?: string
          inquiry_type?: string
          installment_number?: number | null
          internal_notes?: string | null
          invoice_date?: string
          invoice_kind?: string
          invoice_number?: string | null
          location?: string | null
          location_email?: string | null
          net_amount?: number
          notes?: string | null
          offer_number?: string | null
          paid_amount?: number
          paid_at?: string | null
          parent_invoice_id?: string | null
          payment_due_days?: number
          payment_terms?: string
          payment_terms_custom?: string | null
          payments?: NonNullable<Json>
          rental_inquiry_id?: string | null
          rental_refund_basis_id?: string | null
          return_location?: string | null
          return_location_cost?: number
          sales_inquiry_id?: string | null
          service_period_end?: string | null
          service_period_start?: string | null
          setup_cost?: number
          status?: string
          updated_at?: string
          vat_amount?: number
          vat_id?: string | null
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "inquiry_invoices_crm_customer_id_fkey"
            columns: ["crm_customer_id"]
            isOneToOne: false
            referencedRelation: "crm_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiry_invoices_parent_invoice_id_fkey"
            columns: ["parent_invoice_id"]
            isOneToOne: false
            referencedRelation: "inquiry_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiry_invoices_rental_inquiry_id_fkey"
            columns: ["rental_inquiry_id"]
            isOneToOne: false
            referencedRelation: "rental_inquiries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiry_invoices_rental_refund_basis_id_fkey"
            columns: ["rental_refund_basis_id"]
            isOneToOne: false
            referencedRelation: "rental_refund_bases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiry_invoices_sales_inquiry_id_fkey"
            columns: ["sales_inquiry_id"]
            isOneToOne: false
            referencedRelation: "sales_inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      inquiry_payment_events: {
        Row: {
          action: string
          actor_email: string | null
          actor_user_id: string | null
          amount: number
          created_at: string
          id: string
          inquiry_id: string
          inquiry_table: string
          method: string | null
          payment_date: string | null
          reference: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string | null
          actor_user_id?: string | null
          amount: number
          created_at?: string
          id?: string
          inquiry_id: string
          inquiry_table: string
          method?: string | null
          payment_date?: string | null
          reference?: string | null
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_user_id?: string | null
          amount?: number
          created_at?: string
          id?: string
          inquiry_id?: string
          inquiry_table?: string
          method?: string | null
          payment_date?: string | null
          reference?: string | null
        }
        Relationships: []
      }
      internal_cron_secret: {
        Row: {
          id: number
          secret: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          secret?: string
        }
        Update: {
          id?: number
          secret?: string
        }
        Relationships: []
      }
      invoice_number_counters: {
        Row: {
          last_value: number
          month: number
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          last_value?: number
          month: number
          updated_at?: string
          year: number
        }
        Update: {
          last_value?: number
          month?: number
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      invoice_series_counters: {
        Row: {
          last_value: number
          month: number
          series: string
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          last_value?: number
          month: number
          series: string
          updated_at?: string
          year: number
        }
        Update: {
          last_value?: number
          month?: number
          series?: string
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      job_applications: {
        Row: {
          city: string | null
          cover_letter_filename: string | null
          cover_letter_url: string | null
          created_at: string
          earliest_start_date: string | null
          email: string
          first_name: string
          id: string
          internal_notes: string | null
          job_id: string
          job_specific_answers: Json | null
          job_title: string
          last_name: string
          motivation: string | null
          phone: string
          postal_code: string | null
          resume_filename: string | null
          resume_url: string | null
          salary_expectation: string | null
          status: string
          street: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          cover_letter_filename?: string | null
          cover_letter_url?: string | null
          created_at?: string
          earliest_start_date?: string | null
          email: string
          first_name: string
          id?: string
          internal_notes?: string | null
          job_id: string
          job_specific_answers?: Json | null
          job_title: string
          last_name: string
          motivation?: string | null
          phone: string
          postal_code?: string | null
          resume_filename?: string | null
          resume_url?: string | null
          salary_expectation?: string | null
          status?: string
          street?: string | null
          updated_at?: string
        }
        Update: {
          city?: string | null
          cover_letter_filename?: string | null
          cover_letter_url?: string | null
          created_at?: string
          earliest_start_date?: string | null
          email?: string
          first_name?: string
          id?: string
          internal_notes?: string | null
          job_id?: string
          job_specific_answers?: Json | null
          job_title?: string
          last_name?: string
          motivation?: string | null
          phone?: string
          postal_code?: string | null
          resume_filename?: string | null
          resume_url?: string | null
          salary_expectation?: string | null
          status?: string
          street?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      manual_rental_coupon_events: {
        Row: {
          actor: string | null
          coupon_id: string
          created_at: string
          event: string
          id: string
          note: string | null
          order_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          coupon_id: string
          created_at?: string
          event: string
          id?: string
          note?: string | null
          order_id?: string | null
        }
        Update: {
          actor?: string | null
          coupon_id?: string
          created_at?: string
          event?: string
          id?: string
          note?: string | null
          order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "manual_rental_coupon_events_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "manual_rental_coupons"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_rental_coupons: {
        Row: {
          b2b_profile_id: string | null
          block_reason: string | null
          code: string
          created_at: string
          crm_customer_id: string
          customer_email: string
          customer_key: string
          discount_percent: number
          id: string
          issue_reason: string
          issued_by: string
          redeemed_at: string | null
          reserved_kind: string | null
          reserved_offer_number: string | null
          reserved_order_id: string | null
          reserved_until: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          b2b_profile_id?: string | null
          block_reason?: string | null
          code?: string
          created_at?: string
          crm_customer_id: string
          customer_email: string
          customer_key: string
          discount_percent: number
          id?: string
          issue_reason: string
          issued_by: string
          redeemed_at?: string | null
          reserved_kind?: string | null
          reserved_offer_number?: string | null
          reserved_order_id?: string | null
          reserved_until?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          b2b_profile_id?: string | null
          block_reason?: string | null
          code?: string
          created_at?: string
          crm_customer_id?: string
          customer_email?: string
          customer_key?: string
          discount_percent?: number
          id?: string
          issue_reason?: string
          issued_by?: string
          redeemed_at?: string | null
          reserved_kind?: string | null
          reserved_offer_number?: string | null
          reserved_order_id?: string | null
          reserved_until?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_rental_coupons_crm_customer_id_fkey"
            columns: ["crm_customer_id"]
            isOneToOne: false
            referencedRelation: "crm_customers"
            referencedColumns: ["id"]
          },
        ]
      }
      migration_price_log: {
        Row: {
          created_at: string
          id: string
          managed_product_id: string
          new_values: Json | null
          old_values: Json | null
          warning: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          managed_product_id: string
          new_values?: Json | null
          old_values?: Json | null
          warning?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          managed_product_id?: string
          new_values?: Json | null
          old_values?: Json | null
          warning?: string | null
        }
        Relationships: []
      }
      new_machines: {
        Row: {
          article_number: string | null
          brand: string
          category: string
          compare_at_price: number | null
          content: Json | null
          created_at: string
          description: string | null
          gtin: string | null
          id: string
          images: string[] | null
          is_active: boolean
          is_featured: boolean
          model: string
          name: string
          price_gross: number | null
          price_on_request: boolean
          short_description: string | null
          showroom_locations: string[] | null
          slug: string
          sort_order: number
          spec_order: string[] | null
          specifications: Json | null
          updated_at: string
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          article_number?: string | null
          brand: string
          category: string
          compare_at_price?: number | null
          content?: Json | null
          created_at?: string
          description?: string | null
          gtin?: string | null
          id?: string
          images?: string[] | null
          is_active?: boolean
          is_featured?: boolean
          model: string
          name: string
          price_gross?: number | null
          price_on_request?: boolean
          short_description?: string | null
          showroom_locations?: string[] | null
          slug: string
          sort_order?: number
          spec_order?: string[] | null
          specifications?: Json | null
          updated_at?: string
          vat_rate?: number
        }
        Update: {
          article_number?: string | null
          brand?: string
          category?: string
          compare_at_price?: number | null
          content?: Json | null
          created_at?: string
          description?: string | null
          gtin?: string | null
          id?: string
          images?: string[] | null
          is_active?: boolean
          is_featured?: boolean
          model?: string
          name?: string
          price_gross?: number | null
          price_on_request?: boolean
          short_description?: string | null
          showroom_locations?: string[] | null
          slug?: string
          sort_order?: number
          spec_order?: string[] | null
          specifications?: Json | null
          updated_at?: string
          vat_rate?: number
        }
        Relationships: []
      }
      newsletter_subscribers: {
        Row: {
          created_at: string
          email: string
          gdpr_consent: boolean
          gdpr_consent_date: string | null
          id: string
          is_active: boolean | null
          source: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          gdpr_consent?: boolean
          gdpr_consent_date?: string | null
          id?: string
          is_active?: boolean | null
          source?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          gdpr_consent?: boolean
          gdpr_consent_date?: string | null
          id?: string
          is_active?: boolean | null
          source?: string | null
        }
        Relationships: []
      }
      offer_acceptance_links: {
        Row: {
          accepted_at: string | null
          accepted_channel: string
          accepted_ip: string | null
          accepted_user_agent: string | null
          agb_accepted: boolean
          created_at: string
          created_by: string | null
          customer_email: string | null
          decline_note: string | null
          decline_reason: string | null
          declined_at: string | null
          dispatched_at: string | null
          expires_at: string | null
          gross_amount: number
          id: string
          inquiry_id: string
          inquiry_table: string
          offer_number: string
          signature_data: string | null
          signer_name: string | null
          status: string
          token: string
          valid_until: string | null
          offer_link_deadline: string | null
        }
        ComputedFields: "offer_link_deadline"
        Insert: {
          accepted_at?: string | null
          accepted_channel?: string
          accepted_ip?: string | null
          accepted_user_agent?: string | null
          agb_accepted?: boolean
          created_at?: string
          created_by?: string | null
          customer_email?: string | null
          decline_note?: string | null
          decline_reason?: string | null
          declined_at?: string | null
          dispatched_at?: string | null
          expires_at?: string | null
          gross_amount?: number
          id?: string
          inquiry_id: string
          inquiry_table: string
          offer_number: string
          signature_data?: string | null
          signer_name?: string | null
          status?: string
          token: string
          valid_until?: string | null
        }
        Update: {
          accepted_at?: string | null
          accepted_channel?: string
          accepted_ip?: string | null
          accepted_user_agent?: string | null
          agb_accepted?: boolean
          created_at?: string
          created_by?: string | null
          customer_email?: string | null
          decline_note?: string | null
          decline_reason?: string | null
          declined_at?: string | null
          dispatched_at?: string | null
          expires_at?: string | null
          gross_amount?: number
          id?: string
          inquiry_id?: string
          inquiry_table?: string
          offer_number?: string
          signature_data?: string | null
          signer_name?: string | null
          status?: string
          token?: string
          valid_until?: string | null
        }
        Relationships: []
      }
      offer_followup_deliveries: {
        Row: {
          created_at: string
          id: string
          kind: string
          link_id: string
          provider_id: string | null
          recipient: string
          sent_at: string | null
          sequence: number
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          link_id: string
          provider_id?: string | null
          recipient: string
          sent_at?: string | null
          sequence?: number
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          link_id?: string
          provider_id?: string | null
          recipient?: string
          sent_at?: string | null
          sequence?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "offer_followup_deliveries_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "offer_acceptance_links"
            referencedColumns: ["id"]
          },
        ]
      }
      offer_followup_settings: {
        Row: {
          id: boolean
          live_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          live_enabled?: boolean
        }
        Update: {
          id?: boolean
          live_enabled?: boolean
        }
        Relationships: []
      }
      offer_payment_links: {
        Row: {
          amount_cents: number
          checkout_claim: string | null
          checkout_claimed_at: string | null
          checkout_request: Json | null
          created_at: string
          created_by: string | null
          customer_email: string | null
          deposit_cents: number
          id: string
          inquiry_id: string
          inquiry_table: string
          livemode: boolean
          offer_number: string
          paid_at: string | null
          paid_cents: number | null
          payment_intent_id: string | null
          rent_cents: number
          status: string
          stripe_session_id: string | null
          token: string
          updated_at: string
          warning: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          checkout_claim?: string | null
          checkout_claimed_at?: string | null
          checkout_request?: Json | null
          created_at?: string
          created_by?: string | null
          customer_email?: string | null
          deposit_cents: number
          id?: string
          inquiry_id: string
          inquiry_table: string
          livemode?: boolean
          offer_number: string
          paid_at?: string | null
          paid_cents?: number | null
          payment_intent_id?: string | null
          rent_cents: number
          status?: string
          stripe_session_id?: string | null
          token: string
          updated_at?: string
          warning?: string | null
        }
        Update: {
          amount_cents?: number
          checkout_claim?: string | null
          checkout_claimed_at?: string | null
          checkout_request?: Json | null
          created_at?: string
          created_by?: string | null
          customer_email?: string | null
          deposit_cents?: number
          id?: string
          inquiry_id?: string
          inquiry_table?: string
          livemode?: boolean
          offer_number?: string
          paid_at?: string | null
          paid_cents?: number | null
          payment_intent_id?: string | null
          rent_cents?: number
          status?: string
          stripe_session_id?: string | null
          token?: string
          updated_at?: string
          warning?: string | null
        }
        Relationships: []
      }
      offer_series_counters: {
        Row: {
          last_value: number
          month: number
          series: string
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          last_value?: number
          month: number
          series: string
          updated_at?: string
          year: number
        }
        Update: {
          last_value?: number
          month?: number
          series?: string
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      order_refund_requests: {
        Row: {
          allocations: NonNullable<Json>
          bank_reference: string | null
          completed_at: string | null
          created_at: string
          created_by: string
          deposit_cents: number
          execution_verified: boolean
          id: string
          inquiry_id: string
          payout_method: string
          rent_cents: number
          status: string
        }
        ComputedFields: never
        Insert: {
          allocations?: NonNullable<Json>
          bank_reference?: string | null
          completed_at?: string | null
          created_at?: string
          created_by: string
          deposit_cents?: number
          execution_verified?: boolean
          id: string
          inquiry_id: string
          payout_method: string
          rent_cents?: number
          status?: string
        }
        Update: {
          allocations?: NonNullable<Json>
          bank_reference?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string
          deposit_cents?: number
          execution_verified?: boolean
          id?: string
          inquiry_id?: string
          payout_method?: string
          rent_cents?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_refund_requests_inquiry_id_fkey"
            columns: ["inquiry_id"]
            isOneToOne: false
            referencedRelation: "rental_inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      permission_audit_log: {
        Row: {
          actor_user_id: string | null
          created_at: string
          db_role: string | null
          id: number
          new_row: Json | null
          old_row: Json | null
          operation: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          db_role?: string | null
          id?: never
          new_row?: Json | null
          old_row?: Json | null
          operation: string
          table_name: string
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          db_role?: string | null
          id?: never
          new_row?: Json | null
          old_row?: Json | null
          operation?: string
          table_name?: string
        }
        Relationships: []
      }
      permission_catalog: {
        Row: {
          admin_only: boolean
          amount_limited: boolean
          created_at: string
          description: string
          key: string
          scope: string
        }
        ComputedFields: never
        Insert: {
          admin_only?: boolean
          amount_limited?: boolean
          created_at?: string
          description: string
          key: string
          scope: string
        }
        Update: {
          admin_only?: boolean
          amount_limited?: boolean
          created_at?: string
          description?: string
          key?: string
          scope?: string
        }
        Relationships: []
      }
      permission_overrides: {
        Row: {
          amount_limit: number | null
          created_at: string
          effect: string
          granted_by: string | null
          id: string
          location: string | null
          permission_key: string
          reason: string
          revoked_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_limit?: number | null
          created_at?: string
          effect: string
          granted_by?: string | null
          id?: string
          location?: string | null
          permission_key: string
          reason: string
          revoked_at?: string | null
          user_id: string
        }
        Update: {
          amount_limit?: number | null
          created_at?: string
          effect?: string
          granted_by?: string | null
          id?: string
          location?: string | null
          permission_key?: string
          reason?: string
          revoked_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "permission_overrides_permission_key_fkey"
            columns: ["permission_key"]
            isOneToOne: false
            referencedRelation: "permission_catalog"
            referencedColumns: ["key"]
          },
        ]
      }
      phone_calls: {
        Row: {
          ai_priority: string | null
          analysis_error: string | null
          analysis_status: string
          assigned_to: string | null
          assistant: string | null
          call_started_at: string | null
          caller_name: string | null
          caller_phone: string | null
          company_name: string | null
          created_at: string
          crm_customer_id: string | null
          customer_name: string | null
          details: NonNullable<Json>
          duration_seconds: number | null
          email: string | null
          external_id: string
          id: string
          intent: string | null
          location: string | null
          mentioned_items: NonNullable<Json>
          notes: string | null
          open_points: NonNullable<Json>
          priority: string | null
          priority_overridden: boolean
          priority_reason: string | null
          provider_summary: string | null
          raw_payload: NonNullable<Json>
          recording_url: string | null
          rental_inquiry_id: string | null
          rental_start: string | null
          source: string
          status: string
          summary: string | null
          transcript: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_priority?: string | null
          analysis_error?: string | null
          analysis_status?: string
          assigned_to?: string | null
          assistant?: string | null
          call_started_at?: string | null
          caller_name?: string | null
          caller_phone?: string | null
          company_name?: string | null
          created_at?: string
          crm_customer_id?: string | null
          customer_name?: string | null
          details?: NonNullable<Json>
          duration_seconds?: number | null
          email?: string | null
          external_id: string
          id?: string
          intent?: string | null
          location?: string | null
          mentioned_items?: NonNullable<Json>
          notes?: string | null
          open_points?: NonNullable<Json>
          priority?: string | null
          priority_overridden?: boolean
          priority_reason?: string | null
          provider_summary?: string | null
          raw_payload: NonNullable<Json>
          recording_url?: string | null
          rental_inquiry_id?: string | null
          rental_start?: string | null
          source?: string
          status?: string
          summary?: string | null
          transcript?: string | null
          updated_at?: string
        }
        Update: {
          ai_priority?: string | null
          analysis_error?: string | null
          analysis_status?: string
          assigned_to?: string | null
          assistant?: string | null
          call_started_at?: string | null
          caller_name?: string | null
          caller_phone?: string | null
          company_name?: string | null
          created_at?: string
          crm_customer_id?: string | null
          customer_name?: string | null
          details?: NonNullable<Json>
          duration_seconds?: number | null
          email?: string | null
          external_id?: string
          id?: string
          intent?: string | null
          location?: string | null
          mentioned_items?: NonNullable<Json>
          notes?: string | null
          open_points?: NonNullable<Json>
          priority?: string | null
          priority_overridden?: boolean
          priority_reason?: string | null
          provider_summary?: string | null
          raw_payload?: NonNullable<Json>
          recording_url?: string | null
          rental_inquiry_id?: string | null
          rental_start?: string | null
          source?: string
          status?: string
          summary?: string | null
          transcript?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "phone_calls_crm_customer_id_fkey"
            columns: ["crm_customer_id"]
            isOneToOne: false
            referencedRelation: "crm_customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "phone_calls_rental_inquiry_id_fkey"
            columns: ["rental_inquiry_id"]
            isOneToOne: false
            referencedRelation: "rental_inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      product_categories: {
        Row: {
          created_at: string
          icon_url: string | null
          id: string
          name: string
          slug: string
          sort_order: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon_url?: string | null
          id?: string
          name: string
          slug: string
          sort_order?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          icon_url?: string | null
          id?: string
          name?: string
          slug?: string
          sort_order?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          available_locations: string[] | null
          category_id: string | null
          created_at: string
          daily_price: number
          deposit: number | null
          description: string | null
          id: string
          images: string[] | null
          is_active: boolean | null
          monthly_price: number | null
          name: string
          slug: string
          specifications: Json | null
          updated_at: string
          weekly_price: number | null
          weight_class: string | null
        }
        ComputedFields: never
        Insert: {
          available_locations?: string[] | null
          category_id?: string | null
          created_at?: string
          daily_price?: number
          deposit?: number | null
          description?: string | null
          id?: string
          images?: string[] | null
          is_active?: boolean | null
          monthly_price?: number | null
          name: string
          slug: string
          specifications?: Json | null
          updated_at?: string
          weekly_price?: number | null
          weight_class?: string | null
        }
        Update: {
          available_locations?: string[] | null
          category_id?: string | null
          created_at?: string
          daily_price?: number
          deposit?: number | null
          description?: string | null
          id?: string
          images?: string[] | null
          is_active?: boolean | null
          monthly_price?: number | null
          name?: string
          slug?: string
          specifications?: Json | null
          updated_at?: string
          weekly_price?: number | null
          weight_class?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      project_requests: {
        Row: {
          additional_services: string | null
          attachment_urls: string[] | null
          created_at: string
          delivery_required: boolean | null
          end_date: string | null
          end_time: string | null
          equipment_needed: string
          id: string
          internal_notes: string | null
          pickup_required: boolean | null
          preferred_callback_date: string | null
          preferred_callback_time: string | null
          project_description: string | null
          project_name: string
          site_city: string
          site_postal_code: string
          site_street: string
          start_date: string
          start_time: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          additional_services?: string | null
          attachment_urls?: string[] | null
          created_at?: string
          delivery_required?: boolean | null
          end_date?: string | null
          end_time?: string | null
          equipment_needed: string
          id?: string
          internal_notes?: string | null
          pickup_required?: boolean | null
          preferred_callback_date?: string | null
          preferred_callback_time?: string | null
          project_description?: string | null
          project_name: string
          site_city: string
          site_postal_code: string
          site_street: string
          start_date: string
          start_time?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          additional_services?: string | null
          attachment_urls?: string[] | null
          created_at?: string
          delivery_required?: boolean | null
          end_date?: string | null
          end_time?: string | null
          equipment_needed?: string
          id?: string
          internal_notes?: string | null
          pickup_required?: boolean | null
          preferred_callback_date?: string | null
          preferred_callback_time?: string | null
          project_description?: string | null
          project_name?: string
          site_city?: string
          site_postal_code?: string
          site_street?: string
          start_date?: string
          start_time?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      public_rate_limits: {
        Row: {
          bucket: string
          client_key: string
          hits: number
          window_start: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          client_key: string
          hits?: number
          window_start: string
        }
        Update: {
          bucket?: string
          client_key?: string
          hits?: number
          window_start?: string
        }
        Relationships: []
      }
      rental_additional_payout_events: {
        Row: {
          actor: string
          created_at: string
          details: NonNullable<Json>
          event: string
          id: string
          payout_id: string
        }
        ComputedFields: never
        Insert: {
          actor: string
          created_at?: string
          details?: NonNullable<Json>
          event: string
          id?: string
          payout_id: string
        }
        Update: {
          actor?: string
          created_at?: string
          details?: NonNullable<Json>
          event?: string
          id?: string
          payout_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rental_additional_payout_events_payout_id_fkey"
            columns: ["payout_id"]
            isOneToOne: false
            referencedRelation: "rental_additional_payouts"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_additional_payouts: {
        Row: {
          amount_cents: number
          approval_required: boolean
          approved_at: string | null
          approved_by: string | null
          correction_refund_cents: number
          created_at: string
          created_by: string
          credit_note_id: string
          decision_note: string | null
          iban: string
          id: string
          original_stripe_cents: number
          paid_at: string | null
          paid_by: string | null
          prior_refund_cents: number
          reason: string
          recipient: string
          rental_inquiry_id: string
          status: string
          transfer_reference: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          approval_required: boolean
          approved_at?: string | null
          approved_by?: string | null
          correction_refund_cents: number
          created_at?: string
          created_by: string
          credit_note_id: string
          decision_note?: string | null
          iban: string
          id?: string
          original_stripe_cents: number
          paid_at?: string | null
          paid_by?: string | null
          prior_refund_cents: number
          reason: string
          recipient: string
          rental_inquiry_id: string
          status: string
          transfer_reference?: string | null
        }
        Update: {
          amount_cents?: number
          approval_required?: boolean
          approved_at?: string | null
          approved_by?: string | null
          correction_refund_cents?: number
          created_at?: string
          created_by?: string
          credit_note_id?: string
          decision_note?: string | null
          iban?: string
          id?: string
          original_stripe_cents?: number
          paid_at?: string | null
          paid_by?: string | null
          prior_refund_cents?: number
          reason?: string
          recipient?: string
          rental_inquiry_id?: string
          status?: string
          transfer_reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rental_additional_payouts_credit_note_id_fkey"
            columns: ["credit_note_id"]
            isOneToOne: true
            referencedRelation: "inquiry_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rental_additional_payouts_rental_inquiry_id_fkey"
            columns: ["rental_inquiry_id"]
            isOneToOne: false
            referencedRelation: "rental_inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_coupon_events: {
        Row: {
          actor: string | null
          coupon_id: string
          created_at: string
          event: string
          id: string
          note: string | null
          order_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          coupon_id: string
          created_at?: string
          event: string
          id?: string
          note?: string | null
          order_id?: string | null
        }
        Update: {
          actor?: string | null
          coupon_id?: string
          created_at?: string
          event?: string
          id?: string
          note?: string | null
          order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rental_coupon_events_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "rental_feedback_coupons"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_feedback_coupons: {
        Row: {
          b2b_profile_id: string | null
          block_reason: string | null
          code: string
          created_at: string
          crm_customer_id: string | null
          customer_email: string
          customer_key: string
          discount_percent: number
          feedback_id: string
          id: string
          invitation_id: string
          redeemed_at: string | null
          reserved_kind: string | null
          reserved_offer_number: string | null
          reserved_order_id: string | null
          reserved_until: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          b2b_profile_id?: string | null
          block_reason?: string | null
          code?: string
          created_at?: string
          crm_customer_id?: string | null
          customer_email: string
          customer_key: string
          discount_percent?: number
          feedback_id: string
          id?: string
          invitation_id: string
          redeemed_at?: string | null
          reserved_kind?: string | null
          reserved_offer_number?: string | null
          reserved_order_id?: string | null
          reserved_until?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          b2b_profile_id?: string | null
          block_reason?: string | null
          code?: string
          created_at?: string
          crm_customer_id?: string | null
          customer_email?: string
          customer_key?: string
          discount_percent?: number
          feedback_id?: string
          id?: string
          invitation_id?: string
          redeemed_at?: string | null
          reserved_kind?: string | null
          reserved_offer_number?: string | null
          reserved_order_id?: string | null
          reserved_until?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rental_feedback_coupons_feedback_id_fkey"
            columns: ["feedback_id"]
            isOneToOne: false
            referencedRelation: "customer_feedback"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rental_feedback_coupons_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: true
            referencedRelation: "rental_feedback_invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_feedback_invitations: {
        Row: {
          b2b_profile_id: string | null
          created_at: string
          crm_customer_id: string | null
          customer_email: string
          customer_key: string
          customer_name: string | null
          feedback_id: string | null
          id: string
          invoice_id: string
          location: string
          order_ref: string
          rented_items: string
          source_kind: string
          source_order_id: string
          submitted_at: string | null
          token: string
        }
        ComputedFields: never
        Insert: {
          b2b_profile_id?: string | null
          created_at?: string
          crm_customer_id?: string | null
          customer_email: string
          customer_key: string
          customer_name?: string | null
          feedback_id?: string | null
          id?: string
          invoice_id: string
          location: string
          order_ref: string
          rented_items: string
          source_kind: string
          source_order_id: string
          submitted_at?: string | null
          token?: string
        }
        Update: {
          b2b_profile_id?: string | null
          created_at?: string
          crm_customer_id?: string | null
          customer_email?: string
          customer_key?: string
          customer_name?: string | null
          feedback_id?: string | null
          id?: string
          invoice_id?: string
          location?: string
          order_ref?: string
          rented_items?: string
          source_kind?: string
          source_order_id?: string
          submitted_at?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "rental_feedback_invitations_feedback_id_fkey"
            columns: ["feedback_id"]
            isOneToOne: false
            referencedRelation: "customer_feedback"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_inquiries: {
        Row: {
          address_form: string
          assigned_at: string | null
          assigned_name: string | null
          assigned_to: string | null
          attachments: NonNullable<Json>
          availability_pending: boolean
          b2b_profile_id: string | null
          b2b_reservation_id: string | null
          cancellation_payload: Json | null
          cancelled_at: string | null
          category_slug: string | null
          closed_manually_at: string | null
          closed_manually_by: string | null
          closed_manually_reason: string | null
          company_name: string | null
          created_at: string
          crm_customer_id: string | null
          customer_city: string | null
          customer_email: string | null
          customer_kind: string
          customer_mobile: string | null
          customer_name: string | null
          customer_phone: string | null
          customer_postal_code: string | null
          customer_salutation: string | null
          customer_street: string | null
          delivery_city: string | null
          delivery_postal_code: string | null
          delivery_requested: boolean
          delivery_street: string | null
          email_sent: boolean
          end_date: string | null
          end_time: string | null
          feedback_coupon_code: string | null
          id: string
          installment_amount_net: number | null
          installment_enabled: boolean
          installment_interval_days: number | null
          installment_interval_months: number
          installment_next_due: string | null
          installment_open_ended: boolean
          installment_reminded_on: string | null
          internal_notes: string | null
          location: string | null
          location_email: string | null
          message: string | null
          offer_accepted_at: string | null
          offer_file_url: string | null
          offer_number: string | null
          offer_payload: Json | null
          offer_sent_at: string | null
          offer_total_gross: number | null
          order_code: string | null
          order_confirmation_file_url: string | null
          order_confirmation_number: string | null
          order_confirmed_at: string | null
          order_confirmed_by_name: string | null
          order_revision: number
          original_accepted_offer: Json | null
          paid_amount: number
          payment_decision_version: number
          payment_followup_sent_at: string | null
          payment_reminder_manual_at: string | null
          payment_reminder_sent_at: string | null
          payments: NonNullable<Json>
          product_id: string | null
          product_name: string | null
          quantity: number | null
          raw_payload: Json | null
          rental_group_id: string | null
          requested_items: NonNullable<Json>
          setup_service_requested: boolean
          source: string
          start_date: string | null
          start_time: string | null
          status: string
          updated_at: string
          use_saturday: boolean
          use_sunday: boolean
          vat_id: string | null
        }
        ComputedFields: never
        Insert: {
          address_form?: string
          assigned_at?: string | null
          assigned_name?: string | null
          assigned_to?: string | null
          attachments?: NonNullable<Json>
          availability_pending?: boolean
          b2b_profile_id?: string | null
          b2b_reservation_id?: string | null
          cancellation_payload?: Json | null
          cancelled_at?: string | null
          category_slug?: string | null
          closed_manually_at?: string | null
          closed_manually_by?: string | null
          closed_manually_reason?: string | null
          company_name?: string | null
          created_at?: string
          crm_customer_id?: string | null
          customer_city?: string | null
          customer_email?: string | null
          customer_kind?: string
          customer_mobile?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          customer_postal_code?: string | null
          customer_salutation?: string | null
          customer_street?: string | null
          delivery_city?: string | null
          delivery_postal_code?: string | null
          delivery_requested?: boolean
          delivery_street?: string | null
          email_sent?: boolean
          end_date?: string | null
          end_time?: string | null
          feedback_coupon_code?: string | null
          id?: string
          installment_amount_net?: number | null
          installment_enabled?: boolean
          installment_interval_days?: number | null
          installment_interval_months?: number
          installment_next_due?: string | null
          installment_open_ended?: boolean
          installment_reminded_on?: string | null
          internal_notes?: string | null
          location?: string | null
          location_email?: string | null
          message?: string | null
          offer_accepted_at?: string | null
          offer_file_url?: string | null
          offer_number?: string | null
          offer_payload?: Json | null
          offer_sent_at?: string | null
          offer_total_gross?: number | null
          order_code?: string | null
          order_confirmation_file_url?: string | null
          order_confirmation_number?: string | null
          order_confirmed_at?: string | null
          order_confirmed_by_name?: string | null
          order_revision?: number
          original_accepted_offer?: Json | null
          paid_amount?: number
          payment_decision_version?: number
          payment_followup_sent_at?: string | null
          payment_reminder_manual_at?: string | null
          payment_reminder_sent_at?: string | null
          payments?: NonNullable<Json>
          product_id?: string | null
          product_name?: string | null
          quantity?: number | null
          raw_payload?: Json | null
          rental_group_id?: string | null
          requested_items?: NonNullable<Json>
          setup_service_requested?: boolean
          source?: string
          start_date?: string | null
          start_time?: string | null
          status?: string
          updated_at?: string
          use_saturday?: boolean
          use_sunday?: boolean
          vat_id?: string | null
        }
        Update: {
          address_form?: string
          assigned_at?: string | null
          assigned_name?: string | null
          assigned_to?: string | null
          attachments?: NonNullable<Json>
          availability_pending?: boolean
          b2b_profile_id?: string | null
          b2b_reservation_id?: string | null
          cancellation_payload?: Json | null
          cancelled_at?: string | null
          category_slug?: string | null
          closed_manually_at?: string | null
          closed_manually_by?: string | null
          closed_manually_reason?: string | null
          company_name?: string | null
          created_at?: string
          crm_customer_id?: string | null
          customer_city?: string | null
          customer_email?: string | null
          customer_kind?: string
          customer_mobile?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          customer_postal_code?: string | null
          customer_salutation?: string | null
          customer_street?: string | null
          delivery_city?: string | null
          delivery_postal_code?: string | null
          delivery_requested?: boolean
          delivery_street?: string | null
          email_sent?: boolean
          end_date?: string | null
          end_time?: string | null
          feedback_coupon_code?: string | null
          id?: string
          installment_amount_net?: number | null
          installment_enabled?: boolean
          installment_interval_days?: number | null
          installment_interval_months?: number
          installment_next_due?: string | null
          installment_open_ended?: boolean
          installment_reminded_on?: string | null
          internal_notes?: string | null
          location?: string | null
          location_email?: string | null
          message?: string | null
          offer_accepted_at?: string | null
          offer_file_url?: string | null
          offer_number?: string | null
          offer_payload?: Json | null
          offer_sent_at?: string | null
          offer_total_gross?: number | null
          order_code?: string | null
          order_confirmation_file_url?: string | null
          order_confirmation_number?: string | null
          order_confirmed_at?: string | null
          order_confirmed_by_name?: string | null
          order_revision?: number
          original_accepted_offer?: Json | null
          paid_amount?: number
          payment_decision_version?: number
          payment_followup_sent_at?: string | null
          payment_reminder_manual_at?: string | null
          payment_reminder_sent_at?: string | null
          payments?: NonNullable<Json>
          product_id?: string | null
          product_name?: string | null
          quantity?: number | null
          raw_payload?: Json | null
          rental_group_id?: string | null
          requested_items?: NonNullable<Json>
          setup_service_requested?: boolean
          source?: string
          start_date?: string | null
          start_time?: string | null
          status?: string
          updated_at?: string
          use_saturday?: boolean
          use_sunday?: boolean
          vat_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rental_inquiries_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rental_inquiries_b2b_profile_id_fkey"
            columns: ["b2b_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles_customer"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rental_inquiries_crm_customer_id_fkey"
            columns: ["crm_customer_id"]
            isOneToOne: false
            referencedRelation: "crm_customers"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_inquiry_events: {
        Row: {
          created_at: string
          details: NonNullable<Json>
          event: string
          id: string
          rental_inquiry_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: NonNullable<Json>
          event: string
          id?: string
          rental_inquiry_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          details?: NonNullable<Json>
          event?: string
          id?: string
          rental_inquiry_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rental_inquiry_events_rental_inquiry_id_fkey"
            columns: ["rental_inquiry_id"]
            isOneToOne: false
            referencedRelation: "rental_inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_order_confirmation_deliveries: {
        Row: {
          confirmation_number: string
          file_url: string
          id: string
          rental_inquiry_id: string
          sent_at: string
          sent_by: string
          snapshot: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          confirmation_number: string
          file_url: string
          id?: string
          rental_inquiry_id: string
          sent_at?: string
          sent_by: string
          snapshot: NonNullable<Json>
          version: number
        }
        Update: {
          confirmation_number?: string
          file_url?: string
          id?: string
          rental_inquiry_id?: string
          sent_at?: string
          sent_by?: string
          snapshot?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "rental_order_confirmation_deliveries_rental_inquiry_id_fkey"
            columns: ["rental_inquiry_id"]
            isOneToOne: false
            referencedRelation: "rental_inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_order_refunds: {
        Row: {
          allocations: NonNullable<Json>
          amount_cents: number
          bank_reference: string | null
          basis_id: string
          created_at: string
          created_by: string
          id: string
          payout_method: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allocations?: NonNullable<Json>
          amount_cents: number
          bank_reference?: string | null
          basis_id: string
          created_at?: string
          created_by: string
          id?: string
          payout_method?: string
          status?: string
          updated_at?: string
        }
        Update: {
          allocations?: NonNullable<Json>
          amount_cents?: number
          bank_reference?: string | null
          basis_id?: string
          created_at?: string
          created_by?: string
          id?: string
          payout_method?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rental_order_refunds_basis_id_fkey"
            columns: ["basis_id"]
            isOneToOne: true
            referencedRelation: "rental_refund_bases"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_order_revisions: {
        Row: {
          agreed_at: string
          agreement_note: string
          created_at: string
          created_by: string
          id: string
          rental_inquiry_id: string
          snapshot: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          agreed_at: string
          agreement_note: string
          created_at?: string
          created_by: string
          id?: string
          rental_inquiry_id: string
          snapshot: NonNullable<Json>
          version: number
        }
        Update: {
          agreed_at?: string
          agreement_note?: string
          created_at?: string
          created_by?: string
          id?: string
          rental_inquiry_id?: string
          snapshot?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "rental_order_revisions_rental_inquiry_id_fkey"
            columns: ["rental_inquiry_id"]
            isOneToOne: false
            referencedRelation: "rental_inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_payment_incentive_settings: {
        Row: {
          id: boolean
          live_enabled: boolean
          offer_choice_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          live_enabled?: boolean
          offer_choice_enabled?: boolean
        }
        Update: {
          id?: boolean
          live_enabled?: boolean
          offer_choice_enabled?: boolean
        }
        Relationships: []
      }
      rental_payout_approvers: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      rental_refund_bases: {
        Row: {
          created_at: string
          gross_amount: number
          id: string
          inquiry_id: string
          paid_amount: number
          payments: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gross_amount: number
          id?: string
          inquiry_id: string
          paid_amount: number
          payments: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          gross_amount?: number
          id?: string
          inquiry_id?: string
          paid_amount?: number
          payments?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rental_refund_bases_inquiry_id_fkey"
            columns: ["inquiry_id"]
            isOneToOne: true
            referencedRelation: "rental_inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_return_reminders: {
        Row: {
          actor_id: string
          actor_name: string
          created_at: string
          customer_snapshot: NonNullable<Json>
          id: string
          message_id: string
          no_response_confirmed: boolean
          queued_at: string | null
          recipient_email: string
          rental_inquiry_id: string
          reply_to: string
          stage: number
          status: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          actor_name: string
          created_at?: string
          customer_snapshot: NonNullable<Json>
          id?: string
          message_id?: string
          no_response_confirmed?: boolean
          queued_at?: string | null
          recipient_email: string
          rental_inquiry_id: string
          reply_to: string
          stage: number
          status?: string
        }
        Update: {
          actor_id?: string
          actor_name?: string
          created_at?: string
          customer_snapshot?: NonNullable<Json>
          id?: string
          message_id?: string
          no_response_confirmed?: boolean
          queued_at?: string | null
          recipient_email?: string
          rental_inquiry_id?: string
          reply_to?: string
          stage?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "rental_return_reminders_rental_inquiry_id_fkey"
            columns: ["rental_inquiry_id"]
            isOneToOne: false
            referencedRelation: "rental_inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      revenue_events: {
        Row: {
          business: string
          created_at: string
          customer_name: string | null
          document_number: string | null
          document_url: string | null
          event_date: string | null
          event_kind: string
          id: string
          lines: NonNullable<Json>
          location: string | null
          net_amount: number | null
          occurred_at: string | null
          order_code: string | null
          reporting_location: string | null
          segment: string
          source_id: string
          source_table: string
          stage: string
          warning: string | null
        }
        ComputedFields: never
        Insert: {
          business: string
          created_at?: string
          customer_name?: string | null
          document_number?: string | null
          document_url?: string | null
          event_date?: string | null
          event_kind: string
          id: string
          lines?: NonNullable<Json>
          location?: string | null
          net_amount?: number | null
          occurred_at?: string | null
          order_code?: string | null
          reporting_location?: string | null
          segment: string
          source_id: string
          source_table: string
          stage: string
          warning?: string | null
        }
        Update: {
          business?: string
          created_at?: string
          customer_name?: string | null
          document_number?: string | null
          document_url?: string | null
          event_date?: string | null
          event_kind?: string
          id?: string
          lines?: NonNullable<Json>
          location?: string | null
          net_amount?: number | null
          occurred_at?: string | null
          order_code?: string | null
          reporting_location?: string | null
          segment?: string
          source_id?: string
          source_table?: string
          stage?: string
          warning?: string | null
        }
        Relationships: []
      }
      role_permission_grants: {
        Row: {
          amount_limit: number | null
          permission_key: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          amount_limit?: number | null
          permission_key: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          amount_limit?: number | null
          permission_key?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: [
          {
            foreignKeyName: "role_permission_grants_permission_key_fkey"
            columns: ["permission_key"]
            isOneToOne: false
            referencedRelation: "permission_catalog"
            referencedColumns: ["key"]
          },
        ]
      }
      sales_article_costs: {
        Row: {
          article_id: string
          article_kind: string
          created_at: string
          id: string
          overhead_percent: number
          purchase_price_net: number | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          article_id: string
          article_kind: string
          created_at?: string
          id?: string
          overhead_percent?: number
          purchase_price_net?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          article_id?: string
          article_kind?: string
          created_at?: string
          id?: string
          overhead_percent?: number
          purchase_price_net?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      sales_delivery_notes: {
        Row: {
          created_at: string
          created_by: string
          delivery_note_number: string
          file_path: string
          id: string
          receipt_method: string | null
          receipt_recorded_at: string | null
          receipt_recorded_by: string | null
          received_at: string | null
          sales_inquiry_id: string
          signature_data: string | null
          signed_file_path: string | null
          signer_name: string | null
          snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          delivery_note_number?: string
          file_path: string
          id: string
          receipt_method?: string | null
          receipt_recorded_at?: string | null
          receipt_recorded_by?: string | null
          received_at?: string | null
          sales_inquiry_id: string
          signature_data?: string | null
          signed_file_path?: string | null
          signer_name?: string | null
          snapshot: NonNullable<Json>
        }
        Update: {
          created_at?: string
          created_by?: string
          delivery_note_number?: string
          file_path?: string
          id?: string
          receipt_method?: string | null
          receipt_recorded_at?: string | null
          receipt_recorded_by?: string | null
          received_at?: string | null
          sales_inquiry_id?: string
          signature_data?: string | null
          signed_file_path?: string | null
          signer_name?: string | null
          snapshot?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "sales_delivery_notes_sales_inquiry_id_fkey"
            columns: ["sales_inquiry_id"]
            isOneToOne: false
            referencedRelation: "sales_inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_inquiries: {
        Row: {
          addons: NonNullable<Json>
          article_number: string | null
          assigned_at: string | null
          assigned_name: string | null
          assigned_to: string | null
          billing_city: string | null
          billing_company: string | null
          billing_country: string | null
          billing_identical: boolean | null
          billing_postal_code: string | null
          billing_street: string | null
          brand: string | null
          company_name: string | null
          created_at: string
          crm_customer_id: string | null
          customer_email: string | null
          customer_kind: string
          customer_phone: string | null
          customer_type: string | null
          delivery_city: string | null
          delivery_note: string | null
          delivery_option: string | null
          delivery_postal_code: string | null
          delivery_street: string | null
          email_sent: boolean
          financing_desired: boolean | null
          financing_down_payment: string | null
          financing_term: string | null
          first_name: string | null
          found_via: string | null
          id: string
          installment_amount_net: number | null
          installment_enabled: boolean
          installment_interval_months: number
          installment_next_due: string | null
          installment_open_ended: boolean
          installment_reminded_on: string | null
          interest: string | null
          internal_notes: string | null
          kind: string
          last_name: string | null
          listed_price: string | null
          location: string | null
          location_email: string | null
          message: string | null
          model: string | null
          offer_accepted_at: string | null
          offer_file_url: string | null
          offer_number: string | null
          offer_payload: Json | null
          offer_sent_at: string | null
          offer_total_gross: number | null
          order_code: string | null
          order_confirmation_file_url: string | null
          order_confirmation_number: string | null
          order_confirmed_at: string | null
          order_confirmed_by_name: string | null
          order_revision: number
          original_accepted_offer: Json | null
          paid_amount: number
          payment_followup_sent_at: string | null
          payment_reminder_manual_at: string | null
          payments: NonNullable<Json>
          product_category: string | null
          product_kind: string | null
          product_slug: string | null
          quantity: string | null
          raw_payload: Json | null
          requirements: string | null
          salutation: string | null
          searched_machine: string | null
          source: string | null
          status: string
          updated_at: string
          vat_id: string | null
          wish_date: string | null
          year: number | null
        }
        ComputedFields: never
        Insert: {
          addons?: NonNullable<Json>
          article_number?: string | null
          assigned_at?: string | null
          assigned_name?: string | null
          assigned_to?: string | null
          billing_city?: string | null
          billing_company?: string | null
          billing_country?: string | null
          billing_identical?: boolean | null
          billing_postal_code?: string | null
          billing_street?: string | null
          brand?: string | null
          company_name?: string | null
          created_at?: string
          crm_customer_id?: string | null
          customer_email?: string | null
          customer_kind?: string
          customer_phone?: string | null
          customer_type?: string | null
          delivery_city?: string | null
          delivery_note?: string | null
          delivery_option?: string | null
          delivery_postal_code?: string | null
          delivery_street?: string | null
          email_sent?: boolean
          financing_desired?: boolean | null
          financing_down_payment?: string | null
          financing_term?: string | null
          first_name?: string | null
          found_via?: string | null
          id?: string
          installment_amount_net?: number | null
          installment_enabled?: boolean
          installment_interval_months?: number
          installment_next_due?: string | null
          installment_open_ended?: boolean
          installment_reminded_on?: string | null
          interest?: string | null
          internal_notes?: string | null
          kind?: string
          last_name?: string | null
          listed_price?: string | null
          location?: string | null
          location_email?: string | null
          message?: string | null
          model?: string | null
          offer_accepted_at?: string | null
          offer_file_url?: string | null
          offer_number?: string | null
          offer_payload?: Json | null
          offer_sent_at?: string | null
          offer_total_gross?: number | null
          order_code?: string | null
          order_confirmation_file_url?: string | null
          order_confirmation_number?: string | null
          order_confirmed_at?: string | null
          order_confirmed_by_name?: string | null
          order_revision?: number
          original_accepted_offer?: Json | null
          paid_amount?: number
          payment_followup_sent_at?: string | null
          payment_reminder_manual_at?: string | null
          payments?: NonNullable<Json>
          product_category?: string | null
          product_kind?: string | null
          product_slug?: string | null
          quantity?: string | null
          raw_payload?: Json | null
          requirements?: string | null
          salutation?: string | null
          searched_machine?: string | null
          source?: string | null
          status?: string
          updated_at?: string
          vat_id?: string | null
          wish_date?: string | null
          year?: number | null
        }
        Update: {
          addons?: NonNullable<Json>
          article_number?: string | null
          assigned_at?: string | null
          assigned_name?: string | null
          assigned_to?: string | null
          billing_city?: string | null
          billing_company?: string | null
          billing_country?: string | null
          billing_identical?: boolean | null
          billing_postal_code?: string | null
          billing_street?: string | null
          brand?: string | null
          company_name?: string | null
          created_at?: string
          crm_customer_id?: string | null
          customer_email?: string | null
          customer_kind?: string
          customer_phone?: string | null
          customer_type?: string | null
          delivery_city?: string | null
          delivery_note?: string | null
          delivery_option?: string | null
          delivery_postal_code?: string | null
          delivery_street?: string | null
          email_sent?: boolean
          financing_desired?: boolean | null
          financing_down_payment?: string | null
          financing_term?: string | null
          first_name?: string | null
          found_via?: string | null
          id?: string
          installment_amount_net?: number | null
          installment_enabled?: boolean
          installment_interval_months?: number
          installment_next_due?: string | null
          installment_open_ended?: boolean
          installment_reminded_on?: string | null
          interest?: string | null
          internal_notes?: string | null
          kind?: string
          last_name?: string | null
          listed_price?: string | null
          location?: string | null
          location_email?: string | null
          message?: string | null
          model?: string | null
          offer_accepted_at?: string | null
          offer_file_url?: string | null
          offer_number?: string | null
          offer_payload?: Json | null
          offer_sent_at?: string | null
          offer_total_gross?: number | null
          order_code?: string | null
          order_confirmation_file_url?: string | null
          order_confirmation_number?: string | null
          order_confirmed_at?: string | null
          order_confirmed_by_name?: string | null
          order_revision?: number
          original_accepted_offer?: Json | null
          paid_amount?: number
          payment_followup_sent_at?: string | null
          payment_reminder_manual_at?: string | null
          payments?: NonNullable<Json>
          product_category?: string | null
          product_kind?: string | null
          product_slug?: string | null
          quantity?: string | null
          raw_payload?: Json | null
          requirements?: string | null
          salutation?: string | null
          searched_machine?: string | null
          source?: string | null
          status?: string
          updated_at?: string
          vat_id?: string | null
          wish_date?: string | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_inquiries_crm_customer_id_fkey"
            columns: ["crm_customer_id"]
            isOneToOne: false
            referencedRelation: "crm_customers"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_order_revisions: {
        Row: {
          agreed_at: string
          agreement_note: string
          created_at: string
          created_by: string
          id: string
          sales_inquiry_id: string
          snapshot: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          agreed_at: string
          agreement_note: string
          created_at?: string
          created_by: string
          id?: string
          sales_inquiry_id: string
          snapshot: NonNullable<Json>
          version: number
        }
        Update: {
          agreed_at?: string
          agreement_note?: string
          created_at?: string
          created_by?: string
          id?: string
          sales_inquiry_id?: string
          snapshot?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_order_revisions_sales_inquiry_id_fkey"
            columns: ["sales_inquiry_id"]
            isOneToOne: false
            referencedRelation: "sales_inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      sign_booking_processor_config: {
        Row: {
          endpoint: string
          id: number
        }
        ComputedFields: never
        Insert: {
          endpoint: string
          id: number
        }
        Update: {
          endpoint?: string
          id?: number
        }
        Relationships: []
      }
      sign_bookings: {
        Row: {
          cancelled_at: string | null
          confirmation_file_path: string | null
          confirmation_sent_at: string | null
          confirmed_at: string | null
          created_at: string
          deposit_cents: number
          end_date: string
          expires_at: string
          gross_cents: number
          id: string
          inquiry_id: string
          location: string
          package: string
          permit_issued_on: string | null
          permit_mode: string | null
          permit_path: string | null
          permit_valid_from: string | null
          permit_valid_until: string | null
          prepared_at: string | null
          prepared_by: string | null
          quantity: number
          request_id: string
          snapshot: NonNullable<Json>
          staff_notified_at: string | null
          start_date: string
          status: string
          terms_accepted_at: string | null
          terms_document_hash: string | null
          terms_version: string | null
          token: string
          total_cents: number
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          confirmation_file_path?: string | null
          confirmation_sent_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          deposit_cents: number
          end_date: string
          expires_at?: string
          gross_cents: number
          id?: string
          inquiry_id: string
          location: string
          package: string
          permit_issued_on?: string | null
          permit_mode?: string | null
          permit_path?: string | null
          permit_valid_from?: string | null
          permit_valid_until?: string | null
          prepared_at?: string | null
          prepared_by?: string | null
          quantity: number
          request_id: string
          snapshot: NonNullable<Json>
          staff_notified_at?: string | null
          start_date: string
          status?: string
          terms_accepted_at?: string | null
          terms_document_hash?: string | null
          terms_version?: string | null
          token: string
          total_cents: number
        }
        Update: {
          cancelled_at?: string | null
          confirmation_file_path?: string | null
          confirmation_sent_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          deposit_cents?: number
          end_date?: string
          expires_at?: string
          gross_cents?: number
          id?: string
          inquiry_id?: string
          location?: string
          package?: string
          permit_issued_on?: string | null
          permit_mode?: string | null
          permit_path?: string | null
          permit_valid_from?: string | null
          permit_valid_until?: string | null
          prepared_at?: string | null
          prepared_by?: string | null
          quantity?: number
          request_id?: string
          snapshot?: NonNullable<Json>
          staff_notified_at?: string | null
          start_date?: string
          status?: string
          terms_accepted_at?: string | null
          terms_document_hash?: string | null
          terms_version?: string | null
          token?: string
          total_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "sign_bookings_inquiry_id_fkey"
            columns: ["inquiry_id"]
            isOneToOne: true
            referencedRelation: "rental_inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      sign_permit_uploads: {
        Row: {
          booking_id: string | null
          content_type: string
          created_at: string
          file_path: string
          filename: string
          id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          content_type: string
          created_at?: string
          file_path: string
          filename: string
          id?: string
          token: string
        }
        Update: {
          booking_id?: string | null
          content_type?: string
          created_at?: string
          file_path?: string
          filename?: string
          id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "sign_permit_uploads_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "sign_bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_account_flags: {
        Row: {
          is_test_account: boolean
          note: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          is_test_account?: boolean
          note?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          is_test_account?: boolean
          note?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      staff_location_assignments: {
        Row: {
          created_at: string
          created_by: string | null
          is_home: boolean
          location: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          is_home?: boolean
          location: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          is_home?: boolean
          location?: string
          user_id?: string
        }
        Relationships: []
      }
      staff_material_transfers: {
        Row: {
          applied_from_quantity: number
          applied_to_quantity: number
          assigned_at: string | null
          assigned_name: string | null
          assigned_to: string | null
          created_at: string
          created_by: string | null
          created_by_name: string | null
          done_at: string | null
          from_location: string
          id: string
          item_name: string
          notes: string | null
          product_slug: string | null
          quantity: number
          status: string
          stock_applied: boolean
          stock_applied_at: string | null
          to_location: string
          todo_list_id: string | null
          tour_date: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applied_from_quantity?: number
          applied_to_quantity?: number
          assigned_at?: string | null
          assigned_name?: string | null
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          done_at?: string | null
          from_location: string
          id?: string
          item_name: string
          notes?: string | null
          product_slug?: string | null
          quantity?: number
          status?: string
          stock_applied?: boolean
          stock_applied_at?: string | null
          to_location: string
          todo_list_id?: string | null
          tour_date?: string | null
          updated_at?: string
        }
        Update: {
          applied_from_quantity?: number
          applied_to_quantity?: number
          assigned_at?: string | null
          assigned_name?: string | null
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          done_at?: string | null
          from_location?: string
          id?: string
          item_name?: string
          notes?: string | null
          product_slug?: string | null
          quantity?: number
          status?: string
          stock_applied?: boolean
          stock_applied_at?: string | null
          to_location?: string
          todo_list_id?: string | null
          tour_date?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_material_transfers_todo_list_id_fkey"
            columns: ["todo_list_id"]
            isOneToOne: false
            referencedRelation: "staff_todo_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_profiles: {
        Row: {
          created_at: string
          email: string
          first_name: string
          id: string
          is_active: boolean
          last_name: string
          location: string | null
          phone: string | null
          position: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          first_name: string
          id?: string
          is_active?: boolean
          last_name: string
          location?: string | null
          phone?: string | null
          position?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          first_name?: string
          id?: string
          is_active?: boolean
          last_name?: string
          location?: string | null
          phone?: string | null
          position?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      staff_time_entries: {
        Row: {
          break_minutes: number
          created_at: string
          end_time: string | null
          id: string
          location: string | null
          note: string | null
          start_time: string | null
          updated_at: string
          user_id: string
          work_date: string
        }
        ComputedFields: never
        Insert: {
          break_minutes?: number
          created_at?: string
          end_time?: string | null
          id?: string
          location?: string | null
          note?: string | null
          start_time?: string | null
          updated_at?: string
          user_id: string
          work_date: string
        }
        Update: {
          break_minutes?: number
          created_at?: string
          end_time?: string | null
          id?: string
          location?: string | null
          note?: string | null
          start_time?: string | null
          updated_at?: string
          user_id?: string
          work_date?: string
        }
        Relationships: []
      }
      staff_timesheet_reminders: {
        Row: {
          channel: string
          created_at: string
          id: string
          period_end: string
          sent_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          created_at?: string
          id?: string
          period_end: string
          sent_at?: string
          user_id: string
        }
        Update: {
          channel?: string
          created_at?: string
          id?: string
          period_end?: string
          sent_at?: string
          user_id?: string
        }
        Relationships: []
      }
      staff_timesheets: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          approved_by_name: string | null
          created_at: string
          id: string
          month: number
          payroll_sent_at: string | null
          payroll_sent_to: string | null
          pdf_path: string | null
          period_end: string | null
          period_start: string | null
          rejected_at: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          staff_email: string | null
          staff_name: string | null
          status: string
          submitted_at: string | null
          total_minutes: number
          updated_at: string
          user_id: string
          year: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          approved_by_name?: string | null
          created_at?: string
          id?: string
          month: number
          payroll_sent_at?: string | null
          payroll_sent_to?: string | null
          pdf_path?: string | null
          period_end?: string | null
          period_start?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejected_by_name?: string | null
          rejection_reason?: string | null
          staff_email?: string | null
          staff_name?: string | null
          status?: string
          submitted_at?: string | null
          total_minutes?: number
          updated_at?: string
          user_id: string
          year: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          approved_by_name?: string | null
          created_at?: string
          id?: string
          month?: number
          payroll_sent_at?: string | null
          payroll_sent_to?: string | null
          pdf_path?: string | null
          period_end?: string | null
          period_start?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          rejected_by_name?: string | null
          rejection_reason?: string | null
          staff_email?: string | null
          staff_name?: string | null
          status?: string
          submitted_at?: string | null
          total_minutes?: number
          updated_at?: string
          user_id?: string
          year?: number
        }
        Relationships: []
      }
      staff_todo_comments: {
        Row: {
          author_id: string | null
          author_name: string | null
          body: string
          created_at: string
          id: string
          list_id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          author_name?: string | null
          body: string
          created_at?: string
          id?: string
          list_id: string
        }
        Update: {
          author_id?: string | null
          author_name?: string | null
          body?: string
          created_at?: string
          id?: string
          list_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_todo_comments_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "staff_todo_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_todo_items: {
        Row: {
          actual_minutes: number | null
          created_at: string
          done_at: string | null
          done_by: string | null
          estimated_minutes: number | null
          id: string
          is_done: boolean
          list_id: string
          note: string | null
          scheduled_date: string | null
          scheduled_time: string | null
          sign_step: string | null
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actual_minutes?: number | null
          created_at?: string
          done_at?: string | null
          done_by?: string | null
          estimated_minutes?: number | null
          id?: string
          is_done?: boolean
          list_id: string
          note?: string | null
          scheduled_date?: string | null
          scheduled_time?: string | null
          sign_step?: string | null
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          actual_minutes?: number | null
          created_at?: string
          done_at?: string | null
          done_by?: string | null
          estimated_minutes?: number | null
          id?: string
          is_done?: boolean
          list_id?: string
          note?: string | null
          scheduled_date?: string | null
          scheduled_time?: string | null
          sign_step?: string | null
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_todo_items_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "staff_todo_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_todo_lists: {
        Row: {
          actual_minutes: number | null
          assigned_email: string | null
          assigned_name: string | null
          assigned_to: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          created_by_name: string | null
          credit_decided_at: string | null
          credit_decided_by: string | null
          credit_profile_id: string | null
          credit_request_amount: number | null
          credit_request_status: string | null
          description: string | null
          due_date: string | null
          email_sent: boolean
          email_sent_at: string | null
          estimated_minutes: number | null
          id: string
          location: string | null
          priority: string
          sent_at: string | null
          sign_booking_id: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actual_minutes?: number | null
          assigned_email?: string | null
          assigned_name?: string | null
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          credit_decided_at?: string | null
          credit_decided_by?: string | null
          credit_profile_id?: string | null
          credit_request_amount?: number | null
          credit_request_status?: string | null
          description?: string | null
          due_date?: string | null
          email_sent?: boolean
          email_sent_at?: string | null
          estimated_minutes?: number | null
          id?: string
          location?: string | null
          priority?: string
          sent_at?: string | null
          sign_booking_id?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          actual_minutes?: number | null
          assigned_email?: string | null
          assigned_name?: string | null
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          credit_decided_at?: string | null
          credit_decided_by?: string | null
          credit_profile_id?: string | null
          credit_request_amount?: number | null
          credit_request_status?: string | null
          description?: string | null
          due_date?: string | null
          email_sent?: boolean
          email_sent_at?: string | null
          estimated_minutes?: number | null
          id?: string
          location?: string | null
          priority?: string
          sent_at?: string | null
          sign_booking_id?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_todo_lists_credit_profile_id_fkey"
            columns: ["credit_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_todo_lists_credit_profile_id_fkey"
            columns: ["credit_profile_id"]
            isOneToOne: false
            referencedRelation: "b2b_profiles_customer"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_todo_lists_sign_booking_id_fkey"
            columns: ["sign_booking_id"]
            isOneToOne: false
            referencedRelation: "sign_bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_refund_receipts: {
        Row: {
          amount_cents: number
          currency: string
          livemode: boolean
          payment_intent: string
          refund_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          currency: string
          livemode: boolean
          payment_intent: string
          refund_id: string
          status: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          currency?: string
          livemode?: boolean
          payment_intent?: string
          refund_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      stripe_webhook_events: {
        Row: {
          event_id: string
          received_at: string
          result: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          received_at?: string
          result?: string | null
          type: string
        }
        Update: {
          event_id?: string
          received_at?: string
          result?: string | null
          type?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      test_order_registry: {
        Row: {
          evidence: string
          registered_at: string
          source_id: string
          source_table: string
        }
        ComputedFields: never
        Insert: {
          evidence: string
          registered_at?: string
          source_id: string
          source_table: string
        }
        Update: {
          evidence?: string
          registered_at?: string
          source_id?: string
          source_table?: string
        }
        Relationships: []
      }
      text_blocks: {
        Row: {
          key: string
          text_business: string | null
          text_private: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          key: string
          text_business?: string | null
          text_private?: string | null
          updated_at?: string
        }
        Update: {
          key?: string
          text_business?: string | null
          text_private?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      timesheet_lock_overrides: {
        Row: {
          active_until: string
          created_at: string
          created_by: string | null
          id: string
          locked_period_end: string
          reason: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_until: string
          created_at?: string
          created_by?: string | null
          id?: string
          locked_period_end: string
          reason?: string | null
          updated_at?: string
        }
        Update: {
          active_until?: string
          created_at?: string
          created_by?: string | null
          id?: string
          locked_period_end?: string
          reason?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      used_machines: {
        Row: {
          category: string
          content: Json | null
          created_at: string
          description: string | null
          hours: number | null
          id: string
          images: string[] | null
          is_featured: boolean | null
          location: string | null
          manufacturer: string
          model: string
          price_net: number | null
          price_on_request: boolean | null
          reference_number: string | null
          slug: string | null
          spec_order: string[] | null
          specifications: Json | null
          status: string
          updated_at: string
          year: number | null
        }
        ComputedFields: never
        Insert: {
          category: string
          content?: Json | null
          created_at?: string
          description?: string | null
          hours?: number | null
          id?: string
          images?: string[] | null
          is_featured?: boolean | null
          location?: string | null
          manufacturer: string
          model: string
          price_net?: number | null
          price_on_request?: boolean | null
          reference_number?: string | null
          slug?: string | null
          spec_order?: string[] | null
          specifications?: Json | null
          status?: string
          updated_at?: string
          year?: number | null
        }
        Update: {
          category?: string
          content?: Json | null
          created_at?: string
          description?: string | null
          hours?: number | null
          id?: string
          images?: string[] | null
          is_featured?: boolean | null
          location?: string | null
          manufacturer?: string
          model?: string
          price_net?: number | null
          price_on_request?: boolean | null
          reference_number?: string | null
          slug?: string | null
          spec_order?: string[] | null
          specifications?: Json | null
          status?: string
          updated_at?: string
          year?: number | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      b2b_profiles_customer: {
        Row: {
          assigned_contact_override: Json | null
          assigned_location: string | null
          billing_email: string | null
          city: string | null
          company_name: string | null
          contact_email: string | null
          contact_first_name: string | null
          contact_last_name: string | null
          contact_phone: string | null
          contact_position: string | null
          country: string | null
          created_at: string | null
          credit_limit: number | null
          deletion_requested_at: string | null
          document_filename: string | null
          document_url: string | null
          house_number: string | null
          id: string | null
          legal_form: string | null
          payment_due_days: number | null
          postal_code: string | null
          postal_invoice: boolean | null
          status: Database["public"]["Enums"]["b2b_status"] | null
          street: string | null
          tax_id: string | null
          trade_register_number: string | null
          updated_at: string | null
          used_credit: number | null
          user_id: string | null
          vat_id_verified: boolean | null
        }
        ComputedFields: never
        Insert: {
          assigned_contact_override?: Json | null
          assigned_location?: string | null
          billing_email?: string | null
          city?: string | null
          company_name?: string | null
          contact_email?: string | null
          contact_first_name?: string | null
          contact_last_name?: string | null
          contact_phone?: string | null
          contact_position?: string | null
          country?: string | null
          created_at?: string | null
          credit_limit?: number | null
          deletion_requested_at?: string | null
          document_filename?: string | null
          document_url?: string | null
          house_number?: string | null
          id?: string | null
          legal_form?: string | null
          payment_due_days?: number | null
          postal_code?: string | null
          postal_invoice?: boolean | null
          status?: Database["public"]["Enums"]["b2b_status"] | null
          street?: string | null
          tax_id?: string | null
          trade_register_number?: string | null
          updated_at?: string | null
          used_credit?: number | null
          user_id?: string | null
          vat_id_verified?: boolean | null
        }
        Update: {
          assigned_contact_override?: Json | null
          assigned_location?: string | null
          billing_email?: string | null
          city?: string | null
          company_name?: string | null
          contact_email?: string | null
          contact_first_name?: string | null
          contact_last_name?: string | null
          contact_phone?: string | null
          contact_position?: string | null
          country?: string | null
          created_at?: string | null
          credit_limit?: number | null
          deletion_requested_at?: string | null
          document_filename?: string | null
          document_url?: string | null
          house_number?: string | null
          id?: string | null
          legal_form?: string | null
          payment_due_days?: number | null
          postal_code?: string | null
          postal_invoice?: boolean | null
          status?: Database["public"]["Enums"]["b2b_status"] | null
          street?: string | null
          tax_id?: string | null
          trade_register_number?: string | null
          updated_at?: string | null
          used_credit?: number | null
          user_id?: string | null
          vat_id_verified?: boolean | null
        }
        Relationships: []
      }
      local_category_content_public: {
        Row: {
          category: string | null
          faqs: Json | null
          hookline: string | null
          location: string | null
          standort_fakten: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          faqs?: Json | null
          hookline?: string | null
          location?: string | null
          standort_fakten?: string | null
        }
        Update: {
          category?: string | null
          faqs?: Json | null
          hookline?: string | null
          location?: string | null
          standort_fakten?: string | null
        }
        Relationships: []
      }
      maintenance_due_overview: {
        Row: {
          current_operating_hours: number | null
          due_status: string | null
          instance_id: string | null
          internal_inventory_number: string | null
          interval_id: string | null
          interval_type:
            | Database["public"]["Enums"]["maintenance_interval_type"]
            | null
          location: string | null
          managed_product_id: string | null
          next_due_at: string | null
          next_due_hours: number | null
          product_name: string | null
          product_slug: string | null
          serial_number: string | null
          title: string | null
          warn_days_before: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      managed_products_public: {
        Row: {
          addon_options: Json | null
          available_locations: string[] | null
          category: string | null
          created_at: string | null
          deposit_amount: number | null
          description: string | null
          detailed_description: string | null
          drive_type: string | null
          external_manual_url: string | null
          features: string[] | null
          id: string | null
          image_alts: string[] | null
          images: string[] | null
          main_category: string | null
          min_rental_months: number | null
          model_name: string | null
          name: string | null
          on_request: boolean | null
          pdf_url: string | null
          price_base_1_3_cd: number | null
          price_from_1_rd: number | null
          price_from_1_week: number | null
          price_from_10_rd: number | null
          price_from_2_weeks: number | null
          price_from_20_rd: number | null
          price_from_3_rd: number | null
          price_from_3_weeks: number | null
          price_from_4_weeks: number | null
          price_per_day: string | null
          price_per_month: string | null
          price_short_1_3_rd: number | null
          price_unit_label: string | null
          price_weekend: string | null
          price_weekend_num: number | null
          prices_same_all_locations: boolean | null
          pricing_scheme: string | null
          related_slugs: string[] | null
          rental_notes: string[] | null
          rentware_code: Json | null
          seo_faqs: Json | null
          seo_local_content: Json | null
          seo_meta_description: string | null
          seo_title: string | null
          seo_use_case_bau: string | null
          seo_use_case_event: string | null
          seo_use_case_privat: string | null
          slug: string | null
          sort_order: number | null
          spec_order: string[] | null
          specifications: Json | null
          stocked_locations: string[] | null
          subcategory: string | null
          suggested_accessory_slugs: string[] | null
          surcharge_per_cd_from_4: number | null
          surcharge_per_cd_from_8: number | null
          tags: string[] | null
          updated_at: string | null
          video_url: string | null
          video_urls: string[] | null
          weight_kg: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      public_product_prices: {
        Row: {
          location: string | null
          managed_product_id: string | null
          price_base_1_3_cd: number | null
          price_from_1_rd: number | null
          price_from_1_week: number | null
          price_from_10_rd: number | null
          price_from_2_weeks: number | null
          price_from_20_rd: number | null
          price_from_3_rd: number | null
          price_from_3_weeks: number | null
          price_from_4_weeks: number | null
          price_short_1_3_rd: number | null
          price_weekend_num: number | null
          surcharge_per_cd_from_4: number | null
          surcharge_per_cd_from_8: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "b2b_managed_product_location_prices_managed_product_id_fkey"
            columns: ["managed_product_id"]
            isOneToOne: false
            referencedRelation: "b2b_managed_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "b2b_managed_product_location_prices_managed_product_id_fkey"
            columns: ["managed_product_id"]
            isOneToOne: false
            referencedRelation: "maintenance_due_overview"
            referencedColumns: ["managed_product_id"]
          },
          {
            foreignKeyName: "b2b_managed_product_location_prices_managed_product_id_fkey"
            columns: ["managed_product_id"]
            isOneToOne: false
            referencedRelation: "managed_products_public"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      adjust_product_stock: {
        Args: { _delta: number; _location: string; _slug: string }
        Returns: undefined
      }
      adjust_product_stock_delta: {
        Args: { _delta: number; _location: string; _slug: string }
        Returns: number
      }
      apply_inquiry_invoice_credit: {
        Args: {
          p_credit_amount: number
          p_invoice_id: string
          p_reason: string
        }
        Returns: {
          cancelled_at: string | null
          company_name: string | null
          created_at: string
          created_by: string | null
          created_by_name: string | null
          credit_reason: string | null
          credit_refund_amount: number | null
          credited_amount: number
          crm_customer_id: string | null
          customer_city: string | null
          customer_country: string
          customer_email: string
          customer_kind: string
          customer_name: string | null
          customer_phone: string | null
          customer_postal_code: string | null
          customer_street: string | null
          deducted_installments: NonNullable<Json>
          delivery_city: string | null
          delivery_cost_delivery: number
          delivery_cost_return: number
          delivery_postal_code: string | null
          delivery_requested: boolean
          delivery_street: string | null
          deposit: number
          dismantle_cost: number
          due_date: string | null
          email_sent: boolean
          email_sent_at: string | null
          file_name: string | null
          file_path: string | null
          file_url: string | null
          gross_amount: number
          id: string
          inquiry_type: string
          installment_number: number | null
          internal_notes: string | null
          invoice_date: string
          invoice_kind: string
          invoice_number: string | null
          location: string | null
          location_email: string | null
          net_amount: number
          notes: string | null
          offer_number: string | null
          paid_amount: number
          paid_at: string | null
          parent_invoice_id: string | null
          payment_due_days: number
          payment_terms: string
          payment_terms_custom: string | null
          payments: NonNullable<Json>
          rental_inquiry_id: string | null
          rental_refund_basis_id: string | null
          return_location: string | null
          return_location_cost: number
          sales_inquiry_id: string | null
          service_period_end: string | null
          service_period_start: string | null
          setup_cost: number
          status: string
          updated_at: string
          vat_amount: number
          vat_id: string | null
          vat_rate: number
        }
        SetofOptions: {
          from: "*"
          to: "inquiry_invoices"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      apply_staff_credit_limit: {
        Args: {
          _actor: string
          _amount: number
          _profile: string
          _request?: string
        }
        Returns: undefined
      }
      approve_onsite_b2b_profile: {
        Args: { _profile: string }
        Returns: undefined
      }
      assert_stripe_refund_execution_capacity: {
        Args: { _credit_id?: string; _deposit_id?: string; _intent: string }
        Returns: undefined
      }
      backfill_allocations: { Args: { dry_run?: boolean }; Returns: Json }
      backfill_revenue_events: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      begin_rental_checkout: {
        Args: {
          _claim: string
          _link: string
          _request: Json
          _version: number
        }
        Returns: Json
      }
      block_manual_rental_coupon: {
        Args: { p_coupon: string; p_reason: string }
        Returns: undefined
      }
      block_rental_coupon: {
        Args: { p_coupon: string; p_reason: string }
        Returns: undefined
      }
      can_access_todo_list: {
        Args: { _list_id: string; _user_id: string }
        Returns: boolean
      }
      can_approve_rental_payout: { Args: { _actor: string }; Returns: boolean }
      can_edit_operations: { Args: { _user_id: string }; Returns: boolean }
      can_issue_rental_coupon: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_manage_b2b_onboarding: {
        Args: { _actor: string; _location: string }
        Returns: boolean
      }
      can_manage_credit_checks: { Args: { _actor: string }; Returns: boolean }
      can_send_rental_return_reminder: {
        Args: { _actor: string; _location: string }
        Returns: boolean
      }
      capture_document_revenue: {
        Args: { r: Json; t: string }
        Returns: undefined
      }
      capture_inquiry_revenue: {
        Args: { live?: boolean; r: Json; t: string }
        Returns: undefined
      }
      capture_revision_revenue: {
        Args: { r: Json; t: string }
        Returns: undefined
      }
      cash_register_for_location: { Args: { _loc: string }; Returns: string }
      change_rental_inquiry_location: {
        Args: { _inquiry_id: string; _new_location: string }
        Returns: {
          new_location: string
          old_location: string
          reservations_updated: number
        }[]
      }
      check_availability: { Args: { inquiry_id: string }; Returns: Json }
      check_inventory_availability: {
        Args: {
          _end: string
          _exclude_inquiry_id?: string
          _exclude_reservation_id?: string
          _location: string
          _slug: string
          _start: string
        }
        Returns: {
          booked: number
          conflicts: Json
          stock: number
          stock_source: string
        }[]
      }
      check_public_rate_limit: {
        Args: {
          _bucket: string
          _client_key: string
          _max_hits: number
          _window_seconds: number
        }
        Returns: boolean
      }
      check_rental_coupon: {
        Args: {
          p_code: string
          p_kind: string
          p_order: string
          p_profile?: string
        }
        Returns: Json
      }
      check_rental_invoice_refunds: {
        Args: { _gross: number; _inquiry: string; _paid: number }
        Returns: Json
      }
      claim_rental_checkout: {
        Args: { _claim: string; _link: string; _version: number }
        Returns: boolean
      }
      claim_rental_return_reminder: {
        Args: {
          _expected_email: string
          _inquiry: string
          _no_response?: boolean
          _stage: number
        }
        Returns: Json
      }
      close_expired_rental_inquiries: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      close_rental_without_protocol: {
        Args: { _inquiry_id: string; _reason: string }
        Returns: undefined
      }
      complete_delivery_signature: {
        Args: {
          _file_url: string
          _pdf_path: string
          _signature: string
          _signed_at: string
          _signer: string
          _token_hash: string
        }
        Returns: string
      }
      complete_maintenance: {
        Args: {
          _cost: number
          _description: string
          _hours_at_service: number
          _interval_id: string
          _parts_replaced: string
          _performed_at: string
          _performed_by_name: string
        }
        Returns: string
      }
      complete_rental_additional_payout: {
        Args: { _id: string; _reference: string }
        Returns: undefined
      }
      confirm_b2b_email: { Args: { _user_id: string }; Returns: undefined }
      confirm_order: {
        Args: { decisions: Json; inquiry_id: string }
        Returns: Json
      }
      confirm_order_refund_manual: {
        Args: { _actor: string; _id: string; _reference: string }
        Returns: undefined
      }
      confirm_rental_cancellation: {
        Args: {
          _actor: string
          _expected: string
          _inquiry: string
          _snapshot: Json
        }
        Returns: Json
      }
      credit_registered_test_invoice: {
        Args: { _id: string; _table: string }
        Returns: string
      }
      crm_find_or_create_from_inquiry: {
        Args: {
          _city: string
          _company: string
          _email: string
          _kind: string
          _location: string
          _name: string
          _phone: string
          _postal: string
          _street: string
          _vat: string
        }
        Returns: string
      }
      decide_rental_additional_payout: {
        Args: { _approve: boolean; _id: string; _note: string }
        Returns: undefined
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      deposit_payout_verified: {
        Args: { _cents: number; _inquiry: string }
        Returns: boolean
      }
      drain_sign_booking_processor: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      ensure_rental_feedback_invitation: {
        Args: { p_invoice: string; p_kind: string }
        Returns: Json
      }
      ensure_repair_list: { Args: { _location: string }; Returns: string }
      expire_open_offer_link: { Args: { p_id: string }; Returns: boolean }
      expire_open_offer_links: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      expire_sign_bookings: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      feedback_customer_identity: {
        Args: { p_crm: string; p_email: string; p_profile: string }
        Returns: Json
      }
      finalize_portal_credit_note: {
        Args: { p_credit_id: string }
        Returns: undefined
      }
      finish_sign_confirmation: {
        Args: { _id: string; _path: string; _url: string }
        Returns: undefined
      }
      generate_delivery_note_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_inquiry_credit_note_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_inquiry_credit_note_number_for: {
        Args: { _series: string }
        Returns: string
      }
      generate_inquiry_invoice_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_inquiry_invoice_number_for: {
        Args: { _series: string }
        Returns: string
      }
      generate_inquiry_offer_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_invoice_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_offer_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_offer_number_for: { Args: { _series: string }; Returns: string }
      generate_order_code: { Args: Record<PropertyKey, never>; Returns: string }
      generate_return_protocol_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_authorized_person_limit: {
        Args: { _user_id: string }
        Returns: number
      }
      get_authorized_profile_ids: {
        Args: { _user_id: string }
        Returns: string[]
      }
      get_b2b_profile_id_for_user: {
        Args: { _user_id: string }
        Returns: string
      }
      get_b2b_profile_locked_fields: {
        Args: { _profile_id: string }
        Returns: {
          assigned_location: string
          credit_limit: number
          internal_notes: string
          rejection_reason: string
          status: Database["public"]["Enums"]["b2b_status"]
          status_changed_by: string
          used_credit: number
          vat_id_verified: boolean
        }[]
      }
      get_revenue_document: { Args: { p_event_id: string }; Returns: Json }
      get_revenue_report: {
        Args: {
          p_business?: string
          p_category?: string
          p_from: string
          p_location?: string
          p_offset?: number
          p_segment?: string
          p_stage?: string
          p_to: string
        }
        Returns: Json
      }
      get_user_email: { Args: { _user_id: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_approved_b2b: { Args: { _user_id: string }; Returns: boolean }
      is_authorized_person: { Args: { _user_id: string }; Returns: boolean }
      is_staff_member: { Args: { _user_id: string }; Returns: boolean }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
      issue_manual_rental_coupon: {
        Args: { p_customer: string; p_percent: number; p_reason: string }
        Returns: {
          b2b_profile_id: string | null
          block_reason: string | null
          code: string
          created_at: string
          crm_customer_id: string
          customer_email: string
          customer_key: string
          discount_percent: number
          id: string
          issue_reason: string
          issued_by: string
          redeemed_at: string | null
          reserved_kind: string | null
          reserved_offer_number: string | null
          reserved_order_id: string | null
          reserved_until: string | null
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "manual_rental_coupons"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      link_onsite_b2b_profile: {
        Args: {
          _actor: string
          _customer: string
          _legal_form?: string
          _user: string
        }
        Returns: string
      }
      list_rental_feedback_invitations: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          customer_email: string
          id: string
          invoice_id: string
          location: string
          order_ref: string
          source_kind: string
          source_order_id: string
          submitted_at: string
        }[]
      }
      log_admin_login: { Args: Record<PropertyKey, never>; Returns: undefined }
      log_return_without_delivery: {
        Args: { _inquiry_id: string }
        Returns: undefined
      }
      manual_coupon_action: {
        Args: {
          p_action: string
          p_code: string
          p_kind: string
          p_offer: string
          p_order: string
          p_profile: string
          p_until: string
        }
        Returns: Json
      }
      mark_deposit_payout_done: {
        Args: { _settlement_id: string }
        Returns: undefined
      }
      mark_overdue_invoices: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      offer_link_deadline: {
        Args: {
          p_link: Omit<
            Database["public"]["Tables"]["offer_acceptance_links"]["Row"],
            Database["public"]["Tables"]["offer_acceptance_links"]["ComputedFields"]
          >
        }
        Returns: string
      }
      offer_link_deadline_by_id: { Args: { p_id: string }; Returns: string }
      onsite_b2b_password_set: { Args: { _user: string }; Returns: boolean }
      order_confirmed_rental_refunds: {
        Args: { _inquiry: string }
        Returns: Json
      }
      order_refund_totals: { Args: { _inquiry: string }; Returns: Json }
      parse_price_text: { Args: { _raw: string }; Returns: number }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      record_inquiry_invoice_payment: {
        Args: {
          p_amount: number
          p_invoice_id: string
          p_label?: string
          p_payment_date: string
          p_reference?: string
        }
        Returns: {
          cancelled_at: string | null
          company_name: string | null
          created_at: string
          created_by: string | null
          created_by_name: string | null
          credit_reason: string | null
          credit_refund_amount: number | null
          credited_amount: number
          crm_customer_id: string | null
          customer_city: string | null
          customer_country: string
          customer_email: string
          customer_kind: string
          customer_name: string | null
          customer_phone: string | null
          customer_postal_code: string | null
          customer_street: string | null
          deducted_installments: NonNullable<Json>
          delivery_city: string | null
          delivery_cost_delivery: number
          delivery_cost_return: number
          delivery_postal_code: string | null
          delivery_requested: boolean
          delivery_street: string | null
          deposit: number
          dismantle_cost: number
          due_date: string | null
          email_sent: boolean
          email_sent_at: string | null
          file_name: string | null
          file_path: string | null
          file_url: string | null
          gross_amount: number
          id: string
          inquiry_type: string
          installment_number: number | null
          internal_notes: string | null
          invoice_date: string
          invoice_kind: string
          invoice_number: string | null
          location: string | null
          location_email: string | null
          net_amount: number
          notes: string | null
          offer_number: string | null
          paid_amount: number
          paid_at: string | null
          parent_invoice_id: string | null
          payment_due_days: number
          payment_terms: string
          payment_terms_custom: string | null
          payments: NonNullable<Json>
          rental_inquiry_id: string | null
          rental_refund_basis_id: string | null
          return_location: string | null
          return_location_cost: number
          sales_inquiry_id: string | null
          service_period_end: string | null
          service_period_start: string | null
          setup_cost: number
          status: string
          updated_at: string
          vat_amount: number
          vat_id: string | null
          vat_rate: number
        }
        SetofOptions: {
          from: "*"
          to: "inquiry_invoices"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_rental_staff_payments: {
        Args: {
          _actor: string
          _bank_payload?: Json
          _expected_payments: Json
          _expected_version: number
          _id: string
          _payments: Json
        }
        Returns: Json
      }
      record_stripe_refund_receipt: {
        Args: {
          _amount: number
          _currency: string
          _id: string
          _intent: string
          _live: boolean
          _status: string
        }
        Returns: undefined
      }
      redeem_reserved_rental_coupon: {
        Args: {
          p_code: string
          p_kind: string
          p_offer: string
          p_order: string
        }
        Returns: undefined
      }
      reject_credit_limit_approval: {
        Args: { _request: string }
        Returns: undefined
      }
      release_terminal_rental_checkout: {
        Args: {
          _claim: string
          _link: string
          _session: string
          _terminal: string
        }
        Returns: boolean
      }
      request_credit_limit_approval: {
        Args: { _amount: number; _profile: string }
        Returns: string
      }
      request_rental_additional_payout: {
        Args: {
          _amount: number
          _credit: string
          _iban: string
          _reason: string
          _recipient: string
        }
        Returns: string
      }
      reserve_order_refund: {
        Args: {
          _actor: string
          _allocations: Json
          _deposit: number
          _id: string
          _inquiry: string
          _method: string
          _rent: number
        }
        Returns: {
          allocations: NonNullable<Json>
          bank_reference: string | null
          completed_at: string | null
          created_at: string
          created_by: string
          deposit_cents: number
          execution_verified: boolean
          id: string
          inquiry_id: string
          payout_method: string
          rent_cents: number
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "order_refund_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reserve_rental_coupon: {
        Args: {
          p_code: string
          p_kind: string
          p_offer: string
          p_order: string
          p_profile: string
          p_until: string
        }
        Returns: undefined
      }
      reserve_sign_booking: {
        Args: {
          _body: Json
          _permit_token?: string
          _request: string
          _token: string
        }
        Returns: Json
      }
      revenue_branch: { Args: { p: string }; Returns: string }
      revenue_lines: {
        Args: { business: string; items: Json; payload: Json; total: number }
        Returns: Json
      }
      revenue_number: { Args: { p: string }; Returns: number }
      revenue_record: {
        Args: {
          custom_lines?: Json
          k: string
          net: number
          payload: Json
          r: Json
          s: string
          stamp: string
          t: string
        }
        Returns: undefined
      }
      revenue_scope: { Args: Record<PropertyKey, never>; Returns: Json }
      revenue_site: { Args: { p: string }; Returns: string }
      revenue_time: { Args: { p: string }; Returns: string }
      save_managed_article: {
        Args: { _article: Json; _id: string; _location_prices?: Json }
        Returns: string
      }
      save_rental_order_amendment: {
        Args: {
          _agreed_at: string
          _expected: number
          _id: string
          _note: string
          _payload: Json
        }
        Returns: Json
      }
      save_sales_order_amendment: {
        Args: {
          _agreed_at: string
          _expected: number
          _id: string
          _note: string
          _payload: Json
        }
        Returns: Json
      }
      select_rental_payment_method: {
        Args: {
          _expected: number
          _id: string
          _method: string
          _offer: string
          _payload: Json
        }
        Returns: Json
      }
      set_sign_booking_prepared: {
        Args: { _booking: string; _expected: string; _prepared: boolean }
        Returns: {
          cancelled_at: string | null
          confirmation_file_path: string | null
          confirmation_sent_at: string | null
          confirmed_at: string | null
          created_at: string
          deposit_cents: number
          end_date: string
          expires_at: string
          gross_cents: number
          id: string
          inquiry_id: string
          location: string
          package: string
          permit_issued_on: string | null
          permit_mode: string | null
          permit_path: string | null
          permit_valid_from: string | null
          permit_valid_until: string | null
          prepared_at: string | null
          prepared_by: string | null
          quantity: number
          request_id: string
          snapshot: NonNullable<Json>
          staff_notified_at: string | null
          start_date: string
          status: string
          terms_accepted_at: string | null
          terms_document_hash: string | null
          terms_version: string | null
          token: string
          total_cents: number
        }
        SetofOptions: {
          from: "*"
          to: "sign_bookings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      settle_deposit: {
        Args: {
          _deductions: Json
          _expected_balance: number
          _inquiry_id: string
          _invoice_id?: string
          _notes?: string
          _payout_date?: string
          _payout_method: string
        }
        Returns: {
          balance: number
          created_at: string
          deductions: NonNullable<Json>
          deductions_gross: number
          deductions_net: number
          deposit_held: number
          id: string
          invoice_id: string | null
          notes: string | null
          offset_amount: number
          paid_amount: number
          payout_date: string | null
          payout_method: string
          payout_status: string
          rent_amount: number
          rental_credit: number
          rental_inquiry_id: string
          settled_at: string
          settled_by: string | null
          settled_by_name: string | null
        }
        SetofOptions: {
          from: "*"
          to: "deposit_settlements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      settle_rental_stripe_receipt: {
        Args: {
          _amount: number
          _currency: string
          _event: string
          _intent: string
          _link: string
          _offer: string
          _session: string
          _type: string
          _version: number
        }
        Returns: Json
      }
      settle_rental_stripe_receipt_v2: {
        Args: {
          _amount: number
          _claim: string
          _currency: string
          _event: string
          _intent: string
          _link: string
          _offer: string
          _session: string
          _type: string
          _version: number
        }
        Returns: Json
      }
      sign_calendar_availability: {
        Args: { _from: string; _location: string; _to: string }
        Returns: Json
      }
      sign_delivery_note: {
        Args: {
          _agb_accepted?: boolean
          _note_id: string
          _signature_data: string
        }
        Returns: undefined
      }
      sign_nrw_workday: { Args: { d: string }; Returns: boolean }
      sign_rental_gross_cents: {
        Args: { _base: number; _days: number; _max: number; _tiers?: Json }
        Returns: number
      }
      sign_reserved_sets: {
        Args: { _end: string; _loc: string; _start: string }
        Returns: number
      }
      sign_return_protocol: {
        Args: { _protocol_id: string; _signature_data: string }
        Returns: undefined
      }
      slt_cms_all_claims: {
        Args: Record<PropertyKey, never>
        Returns: {
          booking_id: string
          first_day: string
          last_day: string
          pool: string
          product_id: string
          qty: number
          representation: string
        }[]
      }
      slt_cms_inquiry_claims: {
        Args: { _row: Json }
        Returns: {
          first_day: string
          last_day: string
          pool: string
          product_id: string
          qty: number
        }[]
      }
      slt_cms_reservation_claims: {
        Args: { _row: Json }
        Returns: {
          first_day: string
          last_day: string
          pool: string
          product_id: string
          qty: number
        }[]
      }
      slt_cms_validate_delta: {
        Args: { _new: Json; _old: Json }
        Returns: undefined
      }
      slt_free_instances: {
        Args: {
          _exclude_inquiry: string
          _from: string
          _location: string
          _product: string
          _to: string
        }
        Returns: string[]
      }
      slt_item_period: {
        Args: {
          _inq: Omit<
            Database["public"]["Tables"]["rental_inquiries"]["Row"],
            Database["public"]["Tables"]["rental_inquiries"]["ComputedFields"]
          >
          _item: Json
        }
        Returns: Record<string, unknown>
      }
      slt_normalize_location: { Args: { _raw: string }; Returns: string }
      slt_quantity_at: {
        Args: { _q: Json; _stock_loc: string }
        Returns: number
      }
      slt_stock_location: { Args: { _raw: string }; Returns: string }
      slt_try_date: { Args: { _raw: string }; Returns: string }
      submit_rental_feedback: {
        Args: {
          p_answers: Json
          p_ratings: Json
          p_recommend: number
          p_token: string
        }
        Returns: Json
      }
      sync_credit_note_refund: {
        Args: {
          _credit_id: string
          _intent: string
          _refund_id: string
          _status: string
        }
        Returns: undefined
      }
      sync_credit_note_refund_v2: {
        Args: {
          _amount: number
          _credit_id: string
          _intent: string
          _refund_id: string
          _status: string
        }
        Returns: undefined
      }
      sync_deposit_refund: {
        Args: {
          _amount: number
          _id: string
          _intent: string
          _refund_id: string
          _status: string
        }
        Returns: undefined
      }
      sync_order_refund: {
        Args: {
          _amount: number
          _id: string
          _intent: string
          _refund: string
          _status: string
        }
        Returns: undefined
      }
      sync_rental_order_refund: {
        Args: {
          _amount: number
          _basis: string
          _intent: string
          _refund_id: string
          _status: string
        }
        Returns: undefined
      }
      sync_single_rental_invoice_receipts: {
        Args: { _inquiry: string }
        Returns: Json
      }
      timesheet_locked_through: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      update_b2b_profile_with_pending: {
        Args: {
          _assigned_location: string
          _billing_email: string
          _city: string
          _company_name: string
          _contact_first_name: string
          _contact_last_name: string
          _contact_phone: string
          _contact_position: string
          _house_number: string
          _legal_form: string
          _postal_code: string
          _street: string
          _tax_id: string
          _trade_register_number: string
          _user_id: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "user"
        | "standort_mitarbeiter"
        | "buchhaltung"
        | "readonly"
        | "niederlassungsleiter"
      b2b_status: "pending" | "approved" | "rejected"
      instance_status:
        | "available"
        | "rented"
        | "maintenance"
        | "repair"
        | "retired"
        | "lost"
      maintenance_interval_type:
        | "hours"
        | "days"
        | "months"
        | "years"
        | "one_time"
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
      app_role: [
        "admin",
        "user",
        "standort_mitarbeiter",
        "buchhaltung",
        "readonly",
        "niederlassungsleiter",
      ],
      b2b_status: ["pending", "approved", "rejected"],
      instance_status: [
        "available",
        "rented",
        "maintenance",
        "repair",
        "retired",
        "lost",
      ],
      maintenance_interval_type: [
        "hours",
        "days",
        "months",
        "years",
        "one_time",
      ],
    },
  },
} as const
