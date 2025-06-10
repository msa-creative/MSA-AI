import { type NextRequest, NextResponse } from "next/server"
import { supabase, chatHelpers } from "@/lib/supabase"

export async function POST(request: NextRequest) {
  try {
    const { text, chatId, files = [] } = await request.json()

    if (!text || text.trim().length === 0) {
      return NextResponse.json({ error: "Text content is required" }, { status: 400 })
    }

    // Get current user
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 })
    }

    console.log("Processing content for user:", user.id)

    let currentChatId = chatId

    // Create new chat if none provided
    if (!currentChatId) {
      const chatTitle = generateSmartChatTitle(text)
      const newChat = await chatHelpers.createChat(user.id, chatTitle)
      currentChatId = newChat.id
      console.log("Created new chat:", currentChatId, "with title:", chatTitle)
    }

    // Extract text from files for better context
    let extractedText = ""
    if (files.length > 0) {
      extractedText = files
        .map((file: any) => file.extractedText || "")
        .filter(Boolean)
        .join(" ")
    }

    // Create user message
    await chatHelpers.createMessage({
      chat_id: currentChatId,
      user_id: user.id,
      content: text,
      type: "user",
      files: files.length > 0 ? files : undefined,
    })

    let summaryData = { summary: text.trim(), keywords: [] }
    let videoData = { videos: [] }

    // Generate summary using our AI API with better error handling
    try {
      const summaryResponse = await fetch(`${request.nextUrl.origin}/api/ai/summarize`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: text + " " + extractedText }),
      })

      if (summaryResponse.ok) {
        summaryData = await summaryResponse.json()
      } else {
        console.error("Summary API failed, using enhanced fallback")
        summaryData = {
          summary: text.trim(),
          keywords: extractKeywordsFromText(text + " " + extractedText),
        }
      }
    } catch (summaryError) {
      console.error("Summary generation error:", summaryError)
      summaryData = {
        summary: text.trim(),
        keywords: extractKeywordsFromText(text + " " + extractedText),
      }
    }

    // Search for videos using enhanced YouTube API
    try {
      const videoResponse = await fetch(`${request.nextUrl.origin}/api/youtube/enhanced-search`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query: summaryData.summary,
          keywords: summaryData.keywords,
          extractedText: extractedText,
          limit: 6,
          userPreferences: {
            preferredLanguage: "en",
            contentTypes: ["tutorial", "explanation", "demo", "guide"],
            difficulty: "intermediate",
            maxDuration: 30, // 30 minutes max
            minViews: 1000,
          },
          userHistory: [], // Could be populated from user's watch history
        }),
      })

      if (videoResponse.ok) {
        videoData = await videoResponse.json()
        console.log(`Found ${videoData.videos?.length || 0} enhanced video recommendations`)
      } else {
        console.error("Video search API failed, using fallback")
        videoData = {
          videos: generateEnhancedFallbackVideos(summaryData.summary, extractedText, 6),
        }
      }
    } catch (videoError) {
      console.error("Video search error:", videoError)
      videoData = {
        videos: generateEnhancedFallbackVideos(summaryData.summary, extractedText, 6),
      }
    }

    // Create assistant message with enhanced content
    const assistantMessage = await chatHelpers.createMessage({
      chat_id: currentChatId,
      user_id: user.id,
      content: `I've analyzed your content${extractedText ? " and extracted text from your files" : ""} to find the most relevant video recommendations!`,
      type: "assistant",
      summary: summaryData.summary,
      videos: videoData.videos,
    })

    // Update chat title and timestamp
    const updatedTitle = generateSmartChatTitle(text, summaryData.keywords)
    await chatHelpers.updateChatTitle(currentChatId, updatedTitle)

    console.log("Successfully processed content and saved to chat:", currentChatId)

    return NextResponse.json({
      success: true,
      chatId: currentChatId,
      summary: summaryData.summary,
      keywords: summaryData.keywords,
      videos: videoData.videos,
      filesProcessed: files.length,
      extractedTextLength: extractedText.length,
      algorithm: "contextual_relevance_ranking",
    })
  } catch (error) {
    console.error("Content processing error:", error)
    return NextResponse.json(
      {
        error: "Failed to process content. Please try again.",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}

function extractKeywordsFromText(text: string): string[] {
  if (!text) return []

  const words = text
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .split(/\s+/)
    .filter((word) => word.length > 3)

  const stopWords = new Set([
    "this",
    "that",
    "with",
    "have",
    "will",
    "from",
    "they",
    "know",
    "want",
    "been",
    "good",
    "much",
    "some",
    "time",
    "very",
    "when",
    "come",
    "here",
    "just",
    "like",
    "long",
    "make",
    "many",
    "over",
    "such",
    "take",
    "than",
    "them",
    "well",
    "were",
    "what",
    "where",
    "which",
    "while",
    "would",
    "could",
    "should",
    "might",
    "must",
  ])

  const filteredWords = words.filter((word) => !stopWords.has(word))

  // Count frequency and return top keywords
  const wordCount: { [key: string]: number } = {}
  filteredWords.forEach((word) => {
    wordCount[word] = (wordCount[word] || 0) + 1
  })

  return Object.entries(wordCount)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10)
    .map(([word]) => word)
}

function generateSmartChatTitle(text: string, keywords: string[] = []): string {
  // Use keywords if available
  if (keywords.length > 0) {
    const mainKeyword = keywords[0]
    return `${mainKeyword.charAt(0).toUpperCase() + mainKeyword.slice(1)} Learning`
  }

  // Extract meaningful phrases from text
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0)
  if (sentences.length > 0) {
    const firstSentence = sentences[0].trim()
    if (firstSentence.length <= 50) {
      return firstSentence
    }

    // Take first few words if sentence is too long
    const words = firstSentence.split(" ").slice(0, 6).join(" ")
    return words + (firstSentence.length > words.length ? "..." : "")
  }

  // Fallback to first few words
  const words = text.trim().split(" ").slice(0, 4).join(" ")
  return words + (text.length > words.length ? "..." : "")
}

function generateEnhancedFallbackVideos(query: string, extractedText: string, limit: number) {
  const allText = (query + " " + extractedText).toLowerCase()
  const topics = allText
    .split(/\s+/)
    .filter((word) => word.length > 3)
    .slice(0, 3)

  const mainTopic = topics[0] || "tutorial"

  return Array.from({ length: limit }, (_, i) => ({
    id: `enhanced-fallback-${Date.now()}-${i + 1}`,
    title: `${mainTopic.charAt(0).toUpperCase() + mainTopic.slice(1)} ${
      i === 0
        ? "Complete Tutorial"
        : i === 1
          ? "Explained Simply"
          : i === 2
            ? "Advanced Guide"
            : `Practical Examples ${i - 2}`
    }`,
    thumbnail: "/placeholder.svg?height=180&width=320",
    url: `https://www.youtube.com/results?search_query=${encodeURIComponent(allText)}`,
    channel: i % 2 === 0 ? "Educational Hub" : "Learning Academy",
    duration: `${Math.floor(Math.random() * 15) + 8}:${Math.floor(Math.random() * 60)
      .toString()
      .padStart(2, "0")}`,
    description: `Learn about ${mainTopic} with this comprehensive ${
      i === 0 ? "tutorial" : i === 1 ? "explanation" : "guide"
    }`,
    publishedAt: new Date(Date.now() - i * 7 * 24 * 60 * 60 * 1000).toISOString(),
    relevanceScore: 0.9 - i * 0.08,
    engagementScore: 0.85 - i * 0.05,
    category: i === 0 ? "Tutorial" : i === 1 ? "Explanation" : "Guide",
  }))
}
