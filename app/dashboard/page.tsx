"use client"

import type React from "react"
import { useState, useRef, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Upload,
  Mic,
  MicOff,
  Camera,
  Send,
  Plus,
  History,
  User,
  Settings,
  LogOut,
  Menu,
  X,
  FileText,
  ImageIcon,
  Video,
  Sparkles,
  Loader2,
  ExternalLink,
  Trash2,
  Edit,
  MessageSquare,
  MoreHorizontal,
  Check,
  Search,
  Filter,
  Clock,
  Star,
  TrendingUp,
  PlusCircle,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import Tesseract from "tesseract.js"
import { useAuth } from "@/contexts/auth-context"
import { authService } from "@/lib/auth"
import { chatHelpers } from "@/lib/supabase"
import { ClientAIProcessor } from "@/lib/client-ai"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

interface Message {
  id: string
  type: "user" | "assistant"
  content: string
  timestamp: Date
  files?: File[]
  summary?: string
  videos?: VideoRecommendation[]
  processing_time?: number
}

interface VideoRecommendation {
  id: string
  title: string
  thumbnail: string
  url: string
  channel: string
  duration: string
  description?: string
  viewCount?: string
  publishedAt?: string
  relevanceScore?: number
  engagementScore?: number
  category?: string
  finalScore?: number
}

interface ChatHistory {
  id: string
  title: string
  lastMessage: string
  timestamp: Date
  messageCount: number
}

interface UserProfile {
  id: string
  name: string
  email: string
  avatar_url?: string
  bio?: string
  location?: string
  created_at: string
}

export default function Dashboard() {
  const [messages, setMessages] = useState<Message[]>([])
  const [inputText, setInputText] = useState("")
  const [isRecording, setIsRecording] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [chatHistory, setChatHistory] = useState<ChatHistory[]>([])
  const [filteredChatHistory, setFilteredChatHistory] = useState<ChatHistory[]>([])
  const [currentChatId, setCurrentChatId] = useState<string | null>(null)
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([])
  const [editingChatId, setEditingChatId] = useState<string | null>(null)
  const [editingTitle, setEditingTitle] = useState("")
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null)
  const [historySearchTerm, setHistorySearchTerm] = useState("")
  const [historyFilter, setHistoryFilter] = useState<"all" | "recent" | "favorites">("all")
  const { user, isLoading: isAuthLoading, logout } = useAuth()

  const fileInputRef = useRef<HTMLInputElement>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const recognitionRef = useRef<any>(null)
  const router = useRouter()
  const aiProcessor = ClientAIProcessor.getInstance()

  // Generate avatar from user name with better fallback
  const getAvatarFallback = () => {
    if (userProfile?.name) {
      return userProfile.name
        .split(" ")
        .map((n: string) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    }
    if (user?.user_metadata?.name) {
      return user.user_metadata.name
        .split(" ")
        .map((n: string) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    }
    if (user?.email) {
      return user.email.slice(0, 2).toUpperCase()
    }
    return "U"
  }

  // Filter chat history based on search and filter
  useEffect(() => {
    let filtered = chatHistory

    // Apply search filter
    if (historySearchTerm) {
      filtered = filtered.filter(
        (chat) =>
          chat.title.toLowerCase().includes(historySearchTerm.toLowerCase()) ||
          chat.lastMessage.toLowerCase().includes(historySearchTerm.toLowerCase()),
      )
    }

    // Apply category filter
    switch (historyFilter) {
      case "recent":
        filtered = filtered.filter((chat) => {
          const daysDiff = (Date.now() - chat.timestamp.getTime()) / (1000 * 60 * 60 * 24)
          return daysDiff <= 7
        })
        break
      case "favorites":
        filtered = filtered.filter((chat) => chat.messageCount > 5)
        break
      default:
        break
    }

    setFilteredChatHistory(filtered)
  }, [chatHistory, historySearchTerm, historyFilter])

  // Load user profile
  useEffect(() => {
    const loadUserProfile = async () => {
      if (user) {
        try {
          const profile = await authService.getUserProfile(user.id)
          if (profile) {
            setUserProfile(profile)
          } else {
            const newProfile = {
              id: user.id,
              name: user.user_metadata?.name || user.email?.split("@")[0] || "User",
              email: user.email || "",
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            }
            await authService.updateProfile(user.id, newProfile)
            setUserProfile(newProfile)
          }
        } catch (error) {
          console.error("Error loading user profile:", error)
          setUserProfile({
            id: user.id,
            name: user.user_metadata?.name || user.email?.split("@")[0] || "User",
            email: user.email || "",
            created_at: user.created_at || new Date().toISOString(),
          })
        }
      }
    }

    loadUserProfile()
  }, [user])

  // Initialize speech recognition and load chat history
  useEffect(() => {
    if (typeof window !== "undefined" && "webkitSpeechRecognition" in window) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition
      recognitionRef.current = new SpeechRecognition()
      recognitionRef.current.continuous = true
      recognitionRef.current.interimResults = true

      recognitionRef.current.onresult = (event: any) => {
        let finalTranscript = ""
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript
          }
        }
        if (finalTranscript) {
          setInputText((prev) => prev + " " + finalTranscript)
        }
      }

      recognitionRef.current.onerror = () => {
        setIsRecording(false)
      }
    }

    if (user) {
      loadChatHistory()
    }
  }, [user])

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  const loadChatHistory = async () => {
    if (!user) return

    try {
      const chats = await chatHelpers.getUserChats(user.id)

      const formattedChats = await Promise.all(
        chats.map(async (chat) => {
          const messages = await chatHelpers.getChatMessages(chat.id)
          const lastMessage = messages[messages.length - 1]

          return {
            id: chat.id,
            title: chat.title,
            lastMessage: lastMessage?.content.slice(0, 100) + "..." || "No messages",
            timestamp: new Date(chat.updated_at),
            messageCount: messages.length,
          }
        }),
      )

      formattedChats.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      setChatHistory(formattedChats)
    } catch (error) {
      console.error("Error loading chat history:", error)
    }
  }

  const handleVoiceInput = () => {
    if (!recognitionRef.current) {
      alert("Speech recognition not supported in this browser")
      return
    }

    if (isRecording) {
      recognitionRef.current.stop()
      setIsRecording(false)
    } else {
      recognitionRef.current.start()
      setIsRecording(true)
    }
  }

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])
    setUploadedFiles((prev) => [...prev, ...files])
  }

  const handleImageCapture = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])

    for (const file of files) {
      if (file && file.type && file.type.startsWith("image/")) {
        try {
          setIsLoading(true)

          const {
            data: { text },
          } = await Tesseract.recognize(file, "eng", {
            logger: (m) => console.log(m),
          })

          if (text.trim()) {
            setInputText((prev) => prev + (prev ? "\n\n" : "") + text.trim())
          }

          setUploadedFiles((prev) => [...prev, Object.assign(file, { extractedText: text.trim() })])
        } catch (error) {
          console.error("OCR processing failed:", error)
          setUploadedFiles((prev) => [...prev, file])
        } finally {
          setIsLoading(false)
        }
      } else {
        setUploadedFiles((prev) => [...prev, file])
      }
    }
  }

  const removeFile = (index: number) => {
    setUploadedFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const handleSendMessage = async () => {
    if (!inputText.trim() && uploadedFiles.length === 0) return
    if (!user) {
      alert("Please log in to use this feature")
      return
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      type: "user",
      content: inputText,
      timestamp: new Date(),
      files: uploadedFiles.length > 0 ? [...uploadedFiles] : undefined,
    }

    setMessages((prev) => [...prev, userMessage])
    const currentText = inputText
    const currentFiles = [...uploadedFiles]
    setInputText("")
    setUploadedFiles([])
    setIsLoading(true)

    try {
      // Create new chat if needed
      let chatId = currentChatId
      if (!chatId) {
        const chatTitle = generateSmartChatTitle(currentText)
        const newChat = await chatHelpers.createChat(user.id, chatTitle)
        chatId = newChat.id
        setCurrentChatId(chatId)
      }

      // Save user message to database
      await chatHelpers.createMessage({
        chat_id: chatId,
        user_id: user.id,
        content: currentText,
        type: "user",
        files:
          currentFiles.length > 0
            ? currentFiles.map((f) => ({
                filename: f.name,
                type: f.type || "unknown",
                size: f.size,
                extractedText: (f as any).extractedText || "",
              }))
            : undefined,
      })

      // Extract text from files
      const extractedText = currentFiles
        .map((file: any) => file.extractedText || "")
        .filter(Boolean)
        .join(" ")

      // Process content with AI
      const result = await aiProcessor.processContent(currentText, extractedText)

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: "assistant",
        content:
          result.extractedTextLength && result.extractedTextLength > 0
            ? "I've analyzed your content and extracted text from your files to find the most relevant video recommendations!"
            : "I've analyzed your content and found some great video recommendations!",
        timestamp: new Date(),
        summary: result.summary,
        videos: result.videos,
        processing_time: result.processingTime,
      }

      setMessages((prev) => [...prev, assistantMessage])

      // Save assistant message to database
      await chatHelpers.createMessage({
        chat_id: chatId,
        user_id: user.id,
        content: assistantMessage.content,
        type: "assistant",
        summary: result.summary,
        videos: result.videos,
        processing_time: result.processingTime,
      })

      // Update user stats
      await chatHelpers.updateUserStats(user.id, {
        total_videos_recommended: result.videos.length,
        total_files_processed: currentFiles.length,
        total_processing_time: result.processingTime,
      })

      // Reload chat history to show the new/updated chat
      setTimeout(() => loadChatHistory(), 500)
    } catch (error: any) {
      console.error("Error processing content:", error)

      const errorMsg: Message = {
        id: (Date.now() + 1).toString(),
        type: "assistant",
        content: "Sorry, I encountered an error processing your request. Please try again.",
        timestamp: new Date(),
      }

      setMessages((prev) => [...prev, errorMsg])
    } finally {
      setIsLoading(false)
    }
  }

  const generateSmartChatTitle = (text: string): string => {
    const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0)
    if (sentences.length > 0) {
      const firstSentence = sentences[0].trim()
      if (firstSentence.length <= 50) {
        return firstSentence
      }
      const words = firstSentence.split(" ").slice(0, 6).join(" ")
      return words + (firstSentence.length > words.length ? "..." : "")
    }
    const words = text.trim().split(" ").slice(0, 4).join(" ")
    return words + (text.length > words.length ? "..." : "")
  }

  const startNewChat = () => {
    setMessages([])
    setCurrentChatId(null)
    setInputText("")
    setUploadedFiles([])
  }

  const loadChat = async (chatId: string) => {
    if (!user) return

    setCurrentChatId(chatId)
    setIsLoading(true)

    try {
      const messages = await chatHelpers.getChatMessages(chatId)
      const formattedMessages = messages.map((msg) => ({
        ...msg,
        timestamp: new Date(msg.created_at),
      }))
      setMessages(formattedMessages)
    } catch (error) {
      console.error("Error loading chat messages:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const deleteChat = async (chatId: string) => {
    if (!user) return
    if (!confirm("Are you sure you want to delete this chat?")) return

    try {
      await chatHelpers.deleteChat(chatId)
      setChatHistory((prev) => prev.filter((chat) => chat.id !== chatId))
      if (currentChatId === chatId) {
        startNewChat()
      }
    } catch (error) {
      console.error("Error deleting chat:", error)
    }
  }

  const startEditingTitle = (chatId: string, currentTitle: string) => {
    setEditingChatId(chatId)
    setEditingTitle(currentTitle)
  }

  const saveEditedTitle = async () => {
    if (!editingChatId || !editingTitle.trim()) return

    try {
      await chatHelpers.updateChatTitle(editingChatId, editingTitle.trim())
      setChatHistory((prev) =>
        prev.map((chat) => (chat.id === editingChatId ? { ...chat, title: editingTitle.trim() } : chat)),
      )
      setEditingChatId(null)
      setEditingTitle("")
    } catch (error) {
      console.error("Error updating chat title:", error)
    }
  }

  const cancelEditing = () => {
    setEditingChatId(null)
    setEditingTitle("")
  }

  // Show loading state while checking authentication
  if (isAuthLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gradient-to-br from-gray-900 via-black to-gray-800">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-purple-500 mx-auto mb-4" />
          <p className="text-white text-lg">Loading your dashboard...</p>
        </div>
      </div>
    )
  }

  // Redirect if not authenticated
  if (!user) {
    router.push("/login")
    return null
  }

  return (
    <div className="flex h-screen bg-gradient-to-br from-gray-900 via-black to-gray-800 text-white">
      {/* Enhanced Sidebar with Improved Scrolling */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ x: -300 }}
            animate={{ x: 0 }}
            exit={{ x: -300 }}
            className="w-80 bg-gray-900/95 backdrop-blur-lg border-r border-white/10 flex flex-col"
          >
            {/* Sidebar Header - Fixed */}
            <div className="flex-shrink-0 p-4 border-b border-white/10">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2">
                  <Sparkles className="w-6 h-6 text-purple-400" />
                  <span className="font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
                    AI VideoRec
                  </span>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setSidebarOpen(false)} className="lg:hidden">
                  <X className="w-4 h-4" />
                </Button>
              </div>

              {/* User Profile Section - Fixed */}
              <div className="mb-4 p-3 bg-white/5 rounded-lg">
                <div className="flex items-center space-x-3">
                  <Avatar className="h-12 w-12">
                    <AvatarImage src={userProfile?.avatar_url || "/placeholder.svg"} />
                    <AvatarFallback className="bg-gradient-to-r from-purple-500 to-pink-500 text-white font-semibold text-sm">
                      {getAvatarFallback()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">
                      {userProfile?.name || user?.user_metadata?.name || "User"}
                    </p>
                    <p className="text-xs text-gray-400 truncate">{userProfile?.email || user?.email}</p>
                    {userProfile?.location && <p className="text-xs text-gray-500 truncate">{userProfile.location}</p>}
                  </div>
                </div>
                {userProfile?.bio && <p className="text-xs text-gray-300 mt-2 line-clamp-2">{userProfile.bio}</p>}
              </div>

              <Button
                onClick={startNewChat}
                className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
              >
                <Plus className="w-4 h-4 mr-2" />
                New Chat
              </Button>
            </div>

            {/* Chat History Section - Scrollable */}
            <div className="flex-1 flex flex-col min-h-0">
              {/* History Header with Search and Filter - Fixed */}
              <div className="flex-shrink-0 p-4 border-b border-white/10">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-2">
                    <History className="w-4 h-4 text-gray-400" />
                    <span className="text-sm font-medium text-gray-300">Chat History</span>
                    <span className="text-xs text-gray-500 bg-white/10 px-2 py-1 rounded-full">
                      {filteredChatHistory.length}
                    </span>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-gray-400 hover:text-white">
                        <Filter className="w-3 h-3" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setHistoryFilter("all")}>
                        <MessageSquare className="w-3 h-3 mr-2" />
                        All Chats
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setHistoryFilter("recent")}>
                        <Clock className="w-3 h-3 mr-2" />
                        Recent (7 days)
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setHistoryFilter("favorites")}>
                        <Star className="w-3 h-3 mr-2" />
                        Active Chats (5+ messages)
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {/* Search Input */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-3 h-3 text-gray-400" />
                  <Input
                    placeholder="Search chats..."
                    value={historySearchTerm}
                    onChange={(e) => setHistorySearchTerm(e.target.value)}
                    className="pl-9 h-8 bg-white/10 border-white/20 text-white placeholder:text-gray-400 text-sm"
                  />
                </div>
              </div>

              {/* Scrollable Chat List */}
              <ScrollArea className="flex-1 w-full">
                <div className="p-2 space-y-1">
                  {filteredChatHistory.map((chat) => (
                    <div
                      key={chat.id}
                      className={`group p-2 rounded-md cursor-pointer transition-all duration-200 w-full flex items-center ${
                        currentChatId === chat.id ? "bg-purple-500/20 border border-purple-500/30" : "hover:bg-white/5"
                      }`}
                      onClick={() => !editingChatId && loadChat(chat.id)}
                    >
                      <MessageSquare className="w-4 h-4 text-purple-400 flex-shrink-0 mr-2" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2 mb-0.5">
                          {editingChatId === chat.id ? (
                            <div className="flex-1 flex items-center space-x-2">
                              <Input
                                value={editingTitle}
                                onChange={(e) => setEditingTitle(e.target.value)}
                                className="h-6 text-xs bg-white/10 border-white/20 text-white"
                                onKeyPress={(e) => {
                                  if (e.key === "Enter") saveEditedTitle()
                                  if (e.key === "Escape") cancelEditing()
                                }}
                                autoFocus
                              />
                              <Button onClick={saveEditedTitle} size="sm" className="h-6 px-2 text-xs">
                                <Check className="w-3 h-3" />
                              </Button>
                              <Button onClick={cancelEditing} variant="ghost" size="sm" className="h-6 px-2 text-xs">
                                <X className="w-3 h-3" />
                              </Button>
                            </div>
                          ) : (
                            <h3 className="text-xs font-medium text-white truncate flex-1">{chat.title}</h3>
                          )}
                        </div>
                        {editingChatId !== chat.id && (
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-gray-500">{chat.timestamp.toLocaleDateString()}</span>
                            <span className="text-xs text-gray-500 ml-2">{chat.messageCount} msgs</span>
                            {chat.messageCount > 5 && <Star className="w-3 h-3 text-yellow-400 ml-1" />}
                          </div>
                        )}
                      </div>
                      {editingChatId !== chat.id && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 w-6 p-0 text-gray-400 hover:text-white opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                            >
                              <MoreHorizontal className="w-3 h-3" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => startEditingTitle(chat.id, chat.title)}>
                              <Edit className="w-3 h-3 mr-2" />
                              Rename
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => deleteChat(chat.id)}
                              className="text-red-400 focus:text-red-400"
                            >
                              <Trash2 className="w-3 h-3 mr-2" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  ))}
                  {filteredChatHistory.length === 0 && (
                    <div className="text-center py-8">
                      <MessageSquare className="w-8 h-8 text-gray-500 mx-auto mb-2" />
                      <p className="text-sm text-gray-500">
                        {historySearchTerm || historyFilter !== "all" ? "No matching chats" : "No chat history yet"}
                      </p>
                      <p className="text-xs text-gray-600">
                        {historySearchTerm || historyFilter !== "all"
                          ? "Try adjusting your search or filter"
                          : "Start a new conversation!"}
                      </p>
                    </div>
                  )}
                </div>
              </ScrollArea>
            </div>

            {/* Sidebar Footer - Fixed */}
            <div className="flex-shrink-0 p-4 border-t border-white/10">
              <div className="space-y-2">
                <Link href="/settings">
                  <Button variant="ghost" className="w-full justify-start text-white hover:bg-white/10">
                    <Settings className="w-4 h-4 mr-2" />
                    Settings
                  </Button>
                </Link>
                <Button variant="ghost" className="w-full justify-start text-white hover:bg-white/10" onClick={logout}>
                  <LogOut className="w-4 h-4 mr-2" />
                  Logout
                </Button>
              </div>
            </div>
            <div className="w-full text-center py-6 text-sm text-gray-300 flex items-center justify-center gap-1">
              Made With
              <span className="text-pink-500 flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="inline w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" />
              </svg>
              </span>
              By MSA-CREATIVES
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Enhanced Header with New Chat Icon */}
        <header className="bg-black/20 backdrop-blur-lg border-b border-white/10 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              {!sidebarOpen && (
                <Button variant="ghost" size="sm" onClick={() => setSidebarOpen(true)}>
                  <Menu className="w-5 h-5" />
                </Button>
              )}
              <h1 className="text-xl font-semibold">
                {currentChatId ? chatHistory.find((c) => c.id === currentChatId)?.title : "New Chat"}
              </h1>
              <Button
                variant="ghost"
                size="sm"
                onClick={startNewChat}
                className="text-gray-400 hover:text-white hover:bg-white/10"
                title="Start New Chat"
              >
                <PlusCircle className="w-5 h-5" />
              </Button>
            </div>
            <div className="flex items-center space-x-3">
              <div className="text-right">
                <p className="text-sm font-medium text-white">
                  {userProfile?.name || user?.user_metadata?.name || "User"}
                </p>
                <p className="text-xs text-gray-400">{userProfile?.email || user?.email}</p>
              </div>
              <Avatar className="h-10 w-10">
                <AvatarImage src={userProfile?.avatar_url || "/placeholder.svg"} />
                <AvatarFallback className="bg-gradient-to-r from-purple-500 to-pink-500 text-white font-semibold">
                  {getAvatarFallback()}
                </AvatarFallback>
              </Avatar>
            </div>
          </div>
        </header>

        {/* Messages Area */}
        <ScrollArea className="flex-1 p-4">
          <div className="max-w-4xl mx-auto space-y-6">
            {messages.length === 0 && (
              <div className="text-center py-12">
                <Sparkles className="w-16 h-16 text-purple-400 mx-auto mb-4" />
                <h2 className="text-2xl font-bold text-white mb-2">
                  Welcome back, {userProfile?.name || user?.user_metadata?.name || "User"}!
                </h2>
                <p className="text-gray-400">
                  Upload files, speak your thoughts, or type a message to get AI-powered video recommendations
                </p>
              </div>
            )}

            {messages.map((message) => (
              <motion.div
                key={message.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex ${message.type === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`flex space-x-3 max-w-3xl ${message.type === "user" ? "flex-row-reverse space-x-reverse" : ""}`}
                >
                  <Avatar className="h-8 w-8 flex-shrink-0">
                    {message.type === "user" ? (
                      <AvatarFallback className="bg-gradient-to-r from-purple-500 to-pink-500 text-white text-xs">
                        {getAvatarFallback()}
                      </AvatarFallback>
                    ) : (
                      <AvatarFallback className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white text-xs">
                        AI
                      </AvatarFallback>
                    )}
                  </Avatar>

                  <div className={`space-y-2 ${message.type === "user" ? "items-end" : "items-start"} flex flex-col`}>
                    <div
                      className={`p-4 rounded-2xl ${
                        message.type === "user"
                          ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white"
                          : "bg-white/10 backdrop-blur-lg border border-white/20 text-white"
                      }`}
                    >
                      <p className="text-sm">{message.content}</p>

                      {/* Show uploaded files */}
                      {message.files && message.files.length > 0 && (
                        <div className="mt-3 space-y-2">
                          {message.files.map((file, index) => (
                            <div key={index} className="flex items-center space-x-2 text-xs opacity-80">
                              {file.type && file.type.includes("image") ? (
                                <ImageIcon className="w-3 h-3" />
                              ) : (
                                <FileText className="w-3 h-3" />
                              )}
                              <span>{file.name}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Show summary for assistant messages */}
                    {message.type === "assistant" && message.summary && (
                      <Card className="bg-white/5 backdrop-blur-lg border-white/10 w-full">
                        <CardContent className="p-4">
                          <div className="flex items-center space-x-2 mb-2">
                            <FileText className="w-4 h-4 text-green-400" />
                            <span className="text-sm font-medium text-white">Summary</span>
                          </div>
                          <p className="text-sm text-gray-300">{message.summary}</p>
                        </CardContent>
                      </Card>
                    )}

                    {/* Enhanced Video Recommendations */}
                    {message.type === "assistant" && message.videos && message.videos.length > 0 && (
                      <Card className="bg-white/5 backdrop-blur-lg border-white/10 w-full">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center space-x-2">
                              <Video className="w-4 h-4 text-red-400" />
                              <span className="text-sm font-medium text-white">Video Recommendations</span>
                            </div>
                            <div className="flex items-center space-x-2 text-xs text-gray-400">
                              <TrendingUp className="w-3 h-3" />
                              <span>Ranked by relevance</span>
                            </div>
                          </div>
                          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {message.videos
                              .sort(
                                (a, b) =>
                                  (b.finalScore || b.relevanceScore || 0) - (a.finalScore || a.relevanceScore || 0),
                              )
                              .map((video, index) => (
                                <div
                                  key={video.id}
                                  className="bg-white/5 rounded-lg p-3 hover:bg-white/10 transition-colors group relative"
                                >
                                  {/* Relevance Badge */}
                                  {index < 3 && (
                                    <div className="absolute top-2 left-2 z-10">
                                      <span
                                        className={`text-xs px-2 py-1 rounded-full font-medium ${
                                          index === 0
                                            ? "bg-yellow-500 text-black"
                                            : index === 1
                                              ? "bg-gray-300 text-black"
                                              : "bg-orange-500 text-white"
                                        }`}
                                      >
                                        #{index + 1}
                                      </span>
                                    </div>
                                  )}

                                  <div className="relative mb-2">
                                    <img
                                      src={video.thumbnail || "/placeholder.svg?height=180&width=320"}
                                      alt={video.title}
                                      className="w-full h-20 object-cover rounded"
                                      onError={(e) => {
                                        ;(e.target as HTMLImageElement).src = "/placeholder.svg?height=180&width=320"
                                      }}
                                    />
                                    <div className="absolute bottom-1 right-1 bg-black/80 text-white text-xs px-1 rounded">
                                      {video.duration}
                                    </div>
                                  </div>

                                  <h4 className="text-xs font-medium text-white mb-1 line-clamp-2 group-hover:text-purple-300">
                                    {video.title}
                                  </h4>
                                  <p className="text-xs text-gray-400 mb-1">{video.channel}</p>

                                  {/* Video Stats */}
                                  <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
                                    {video.viewCount && (
                                      <span>{Number.parseInt(video.viewCount).toLocaleString()} views</span>
                                    )}
                                    {video.category && (
                                      <span className="bg-white/10 px-1 py-0.5 rounded text-xs">{video.category}</span>
                                    )}
                                  </div>

                                  {/* Relevance Score */}
                                  {(video.finalScore || video.relevanceScore) && (
                                    <div className="flex items-center space-x-1 mb-2">
                                      <div className="flex-1 bg-gray-700 rounded-full h-1">
                                        <div
                                          className="bg-gradient-to-r from-green-400 to-blue-500 h-1 rounded-full"
                                          style={{ width: `${(video.finalScore || video.relevanceScore || 0) * 100}%` }}
                                        />
                                      </div>
                                      <span className="text-xs text-gray-400">
                                        {Math.round((video.finalScore || video.relevanceScore || 0) * 100)}%
                                      </span>
                                    </div>
                                  )}

                                  <Button asChild size="sm" className="w-full h-6 text-xs bg-red-600 hover:bg-red-700">
                                    <a href={video.url} target="_blank" rel="noopener noreferrer">
                                      <ExternalLink className="w-2 h-2 mr-1" />
                                      Watch
                                    </a>
                                  </Button>
                                </div>
                              ))}
                          </div>
                        </CardContent>
                      </Card>
                    )}

                    <span className="text-xs text-gray-500">{message.timestamp.toLocaleTimeString()}</span>
                  </div>
                </div>
              </motion.div>
            ))}

            {isLoading && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-start">
                <div className="flex space-x-3 max-w-3xl">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white text-xs">
                      AI
                    </AvatarFallback>
                  </Avatar>
                  <div className="bg-white/10 backdrop-blur-lg border border-white/20 p-4 rounded-2xl">
                    <div className="flex items-center space-x-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className="text-sm">Analyzing content and finding perfect videos...</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        {/* Input Area */}
        <div className="border-t border-white/10 p-4">
          <div className="max-w-4xl mx-auto">
            {/* File Upload Preview */}
            {uploadedFiles.length > 0 && (
              <div className="mb-4 p-3 bg-white/5 rounded-lg">
                <div className="flex items-center space-x-2 mb-2">
                  <Upload className="w-4 h-4 text-blue-400" />
                  <span className="text-sm font-medium text-white">Uploaded Files</span>
                </div>
                <div className="space-y-2">
                  {uploadedFiles.map((file, index) => (
                    <div key={index} className="flex items-center justify-between bg-white/5 p-2 rounded">
                      <div className="flex items-center space-x-2">
                        {file.type && file.type.includes("image") ? (
                          <ImageIcon className="w-4 h-4 text-blue-400" />
                        ) : (
                          <FileText className="w-4 h-4 text-green-400" />
                        )}
                        <span className="text-sm text-white">{file.name}</span>
                      </div>
                      <Button
                        onClick={() => removeFile(index)}
                        variant="ghost"
                        size="sm"
                        className="text-red-400 hover:text-red-300 h-6 w-6 p-0"
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Input Controls */}
            <div className="flex items-end space-x-2">
              <div className="flex-1 relative">
                <Input
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Type your message, upload files, or use voice input..."
                  className="pr-32 bg-white/10 border-white/20 text-white placeholder:text-gray-400 focus:border-purple-400"
                  onKeyPress={(e) => e.key === "Enter" && !e.shiftKey && handleSendMessage()}
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center space-x-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.txt,.png,.jpg,.jpeg"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleImageCapture}
                    className="hidden"
                  />

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-8 w-8 p-0 text-gray-400 hover:text-white"
                    title="Upload file"
                  >
                    <Upload className="w-4 h-4" />
                  </Button>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => imageInputRef.current?.click()}
                    className="h-8 w-8 p-0 text-gray-400 hover:text-white"
                    title="Take photo"
                  >
                    <Camera className="w-4 h-4" />
                  </Button>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleVoiceInput}
                    className={`h-8 w-8 p-0 ${
                      isRecording ? "text-red-400 animate-pulse" : "text-gray-400 hover:text-white"
                    }`}
                    title={isRecording ? "Stop recording" : "Start voice input"}
                  >
                    {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </Button>
                </div>
              </div>

              <Button
                onClick={handleSendMessage}
                disabled={isLoading || (!inputText.trim() && uploadedFiles.length === 0)}
                className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
