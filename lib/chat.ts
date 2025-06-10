import { supabase } from "./supabase"
import type { Chat, Message } from "./supabase"
import type { UserStats } from "./supabase"

export const chatService = {
  async createChat(userId: string, title: string): Promise<Chat> {
    const { data, error } = await supabase
      .from("chats")
      .insert([
        {
          user_id: userId,
          title,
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

  async createMessage(message: Omit<Message, "id" | "created_at">): Promise<Message> {
    const { data, error } = await supabase.from("messages").insert([message]).select().single()

    if (error) throw error
    return data
  },

  async updateChat(chatId: string, updates: Partial<Chat>): Promise<Chat> {
    const { data, error } = await supabase.from("chats").update(updates).eq("id", chatId).select().single()

    if (error) throw error
    return data
  },

  async updateChatTitle(chatId: string, title: string): Promise<Chat> {
    const { data, error } = await supabase
      .from("chats")
      .update({ title, updated_at: new Date().toISOString() })
      .eq("id", chatId)
      .select()
      .single()

    if (error) throw error
    return data
  },

  async deleteChat(chatId: string): Promise<void> {
    // Delete messages first
    await supabase.from("messages").delete().eq("chat_id", chatId)

    // Then delete chat
    const { error } = await supabase.from("chats").delete().eq("id", chatId)

    if (error) throw error
  },

  async updateUserStats(userId: string, stats: Partial<UserStats>): Promise<void> {
    const { error } = await supabase.from("user_stats").upsert([
      {
        user_id: userId,
        ...stats,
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

// Export for backward compatibility
export const chatHelpers = chatService
