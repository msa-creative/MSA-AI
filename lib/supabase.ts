import { createClient } from "@supabase/supabase-js"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Updated database types to match actual schema
export interface User {
  id: string
  email: string
  name: string
  avatar_url?: string
  bio?: string
  location?: string
  website?: string
  preferences?: any
  created_at: string
  updated_at: string
}

export interface Chat {
  id: string
  user_id: string
  title: string
  is_archived?: boolean
  created_at: string
  updated_at: string
}

export interface Message {
  id: string
  chat_id: string
  user_id: string
  content: string
  type: string
  summary?: string
  enhanced_query?: string
  videos?: any[]
  files?: any[]
  processing_time?: number
  created_at: string
}

export interface UserStats {
  user_id: string
  total_chats: number
  total_messages: number
  total_videos_recommended: number
  total_files_processed: number
  total_processing_time: number
  last_active: string
  created_at: string
  updated_at: string
}

// Auth helpers
export const authHelpers = {
  async signUp(email: string, password: string, name: string) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          name,
        },
      },
    })

    if (error) throw error

    // Create user profile
    if (data.user) {
      const { error: profileError } = await supabase.from("users").insert([
        {
          id: data.user.id,
          email: data.user.email,
          name,
        },
      ])

      if (profileError) throw profileError
    }

    return data
  },

  async signIn(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) throw error
    return data
  },

  async signOut() {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  },

  async getCurrentUser() {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    return user
  },

  async updateProfile(updates: Partial<any>) {
    const user = await this.getCurrentUser()
    if (!user) throw new Error("No user found")

    const { data, error } = await supabase.from("users").update(updates).eq("id", user.id).select().single()

    if (error) throw error
    return data
  },

  async resetPassword(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email)
    if (error) throw error
  },
}

// Simplified chat helpers for client-side operations
export const chatHelpers = {
  async createChat(userId: string, title: string): Promise<Chat> {
    const { data, error } = await supabase
      .from("chats")
      .insert([
        {
          user_id: userId,
          title,
          is_archived: false,
        },
      ])
      .select()
      .single()

    if (error) throw error
    return data
  },

  async getUserChats(userId: string): Promise<Chat[]> {
    const { data, error } = await supabase
      .from("chats")
      .select("*")
      .eq("user_id", userId)
      .eq("is_archived", false)
      .order("updated_at", { ascending: false })

    if (error) throw error
    return data || []
  },

  async getChatMessages(chatId: string): Promise<Message[]> {
    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .eq("chat_id", chatId)
      .order("created_at", { ascending: true })

    if (error) throw error
    return data || []
  },

  async createMessage(message: {
    chat_id: string
    user_id: string
    content: string
    type: string
    summary?: string
    enhanced_query?: string
    videos?: any[]
    files?: any[]
    processing_time?: number
  }): Promise<Message> {
    const { data, error } = await supabase.from("messages").insert([message]).select().single()

    if (error) throw error
    return data
  },

  async deleteChat(chatId: string): Promise<void> {
    // Soft delete by archiving
    const { error } = await supabase.from("chats").update({ is_archived: true }).eq("id", chatId)

    if (error) throw error
  },

  async updateChatTitle(chatId: string, title: string): Promise<Chat> {
    const { data, error } = await supabase
      .from("chats")
      .update({
        title,
        updated_at: new Date().toISOString(),
      })
      .eq("id", chatId)
      .select()
      .single()

    if (error) throw error
    return data
  },

  async updateUserStats(userId: string, stats: Partial<UserStats>): Promise<void> {
    const { error } = await supabase.from("user_stats").upsert([
      {
        user_id: userId,
        ...stats,
        last_active: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ])

    if (error) throw error
  },

  async getUserStats(userId: string): Promise<UserStats | null> {
    const { data, error } = await supabase.from("user_stats").select("*").eq("user_id", userId).single()

    if (error && error.code !== "PGRST116") throw error
    return data
  },
}
