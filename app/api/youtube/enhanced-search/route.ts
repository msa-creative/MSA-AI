import { type NextRequest, NextResponse } from "next/server"

// Hardcoded API key for immediate functionality
const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY || "AIzaSyDpeBy8VXG3T7Pah_b-GE0C8sfGsrbSbho"

interface EnhancedVideoRecommendation {
  id: string
  title: string
  thumbnail: string
  url: string
  channel: string
  duration: string
  description: string
  publishedAt: string
  viewCount?: string
  likeCount?: string
  commentCount?: string
  relevanceScore: number
  engagementScore: number
  category: string
  tags?: string[]
}

interface UserPreferences {
  preferredLanguage?: string
  contentTypes?: string[]
  difficulty?: "beginner" | "intermediate" | "advanced"
  maxDuration?: number
  minViews?: number
}

export async function POST(request: NextRequest) {
  try {
    const {
      query,
      keywords = [],
      limit = 6,
      userPreferences = {},
      userHistory = [],
      extractedText = "",
    } = await request.json()

    if (!query || query.trim().length === 0) {
      return NextResponse.json({ error: "Search query is required" }, { status: 400 })
    }

    console.log("Enhanced search for:", { query, keywords, extractedText })

    // Create comprehensive search terms from all available content
    const searchTerms = buildComprehensiveSearchTerms(query, keywords, extractedText, userPreferences)

    if (!YOUTUBE_API_KEY) {
      return NextResponse.json(
        {
          success: true,
          videos: generateContextualFallbackVideos(searchTerms, limit),
          searchQuery: query,
          fallback: true,
          message: "YouTube API key not configured. Using enhanced fallback data.",
        },
        { status: 200 },
      )
    }

    // Enhanced search with multiple targeted strategies
    const searchResults = await performTargetedSearch(searchTerms, limit * 3, userPreferences)

    if (!searchResults || searchResults.length === 0) {
      return NextResponse.json({
        success: true,
        videos: generateContextualFallbackVideos(searchTerms, limit),
        searchQuery: query,
        fallback: true,
        message: "No videos found, using enhanced fallback data",
      })
    }

    // Apply advanced ranking algorithm with context awareness
    const rankedVideos = await rankVideosByContextAndRelevance(searchResults, searchTerms, userPreferences, userHistory)

    // Filter and limit results
    const finalVideos = rankedVideos.slice(0, limit)

    console.log(`Enhanced search found ${finalVideos.length} highly relevant videos for: ${query}`)

    return NextResponse.json({
      success: true,
      videos: finalVideos,
      searchQuery: query,
      searchTerms,
      totalResults: searchResults.length,
      fallback: false,
      algorithm: "contextual_relevance_ranking",
    })
  } catch (error) {
    console.error("Enhanced YouTube search error:", error)

    const { query, keywords = [], extractedText = "" } = await request.json()
    const searchTerms = buildComprehensiveSearchTerms(query, keywords, extractedText, {})

    return NextResponse.json({
      success: true,
      videos: generateContextualFallbackVideos(searchTerms, 6),
      searchQuery: query,
      fallback: true,
      message: "Search failed, using enhanced fallback data",
    })
  }
}

function buildComprehensiveSearchTerms(
  query: string,
  keywords: string[],
  extractedText: string,
  userPreferences: UserPreferences,
) {
  const searchTerms = {
    primary: query.trim(),
    keywords: [...keywords],
    extractedKeywords: extractKeywordsFromText(extractedText),
    contentTypes: userPreferences.contentTypes || [],
    difficulty: userPreferences.difficulty || "intermediate",
    allTerms: [],
  }

  // Combine all terms for comprehensive search
  searchTerms.allTerms = [
    searchTerms.primary,
    ...searchTerms.keywords,
    ...searchTerms.extractedKeywords.slice(0, 3),
    ...searchTerms.contentTypes,
  ].filter((term) => term && term.length > 2)

  return searchTerms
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
    .slice(0, 8)
    .map(([word]) => word)
}

async function performTargetedSearch(
  searchTerms: any,
  limit: number,
  userPreferences: UserPreferences,
): Promise<any[]> {
  const searchStrategies = [
    // Strategy 1: Exact primary query + tutorial/guide
    `${searchTerms.primary} tutorial guide how to`,
    // Strategy 2: Primary + top keywords + educational terms
    `${searchTerms.primary} ${searchTerms.keywords.slice(0, 2).join(" ")} explained learn`,
    // Strategy 3: Extracted keywords + content type
    `${searchTerms.extractedKeywords.slice(0, 3).join(" ")} ${searchTerms.difficulty} course`,
    // Strategy 4: All terms combined for comprehensive results
    searchTerms.allTerms
      .slice(0, 5)
      .join(" "),
    // Strategy 5: Specific content type search
    `${searchTerms.primary} ${searchTerms.contentTypes.join(" ")} demonstration`,
  ]

  const allResults: any[] = []

  for (const searchQuery of searchStrategies) {
    if (!searchQuery.trim()) continue

    try {
      console.log(`Searching with strategy: ${searchQuery}`)
      const results = await searchYouTubeAPI(searchQuery.trim(), Math.ceil(limit / searchStrategies.length))
      allResults.push(...results)
    } catch (error) {
      console.warn(`Search strategy failed: ${searchQuery}`, error)
    }
  }

  // Remove duplicates based on video ID
  const uniqueResults = allResults.filter(
    (video, index, self) => video?.id?.videoId && index === self.findIndex((v) => v?.id?.videoId === video.id.videoId),
  )

  console.log(`Found ${uniqueResults.length} unique videos from ${allResults.length} total results`)
  return uniqueResults
}

async function searchYouTubeAPI(searchQuery: string, maxResults: number): Promise<any[]> {
  const encodedQuery = encodeURIComponent(searchQuery)
  const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&q=${encodedQuery}&maxResults=${maxResults}&key=${YOUTUBE_API_KEY}&order=relevance&videoDuration=medium&videoDefinition=high&videoCaption=closedCaption&relevanceLanguage=en`

  const response = await fetch(searchUrl)

  if (!response.ok) {
    throw new Error(`YouTube API error: ${response.status}`)
  }

  const data = await response.json()
  return data.items || []
}

async function rankVideosByContextAndRelevance(
  videos: any[],
  searchTerms: any,
  userPreferences: UserPreferences,
  userHistory: string[],
): Promise<EnhancedVideoRecommendation[]> {
  const videoIds = videos.map((video) => video.id.videoId).join(",")

  // Get detailed video statistics
  let videoDetails: any = {}
  try {
    const detailsUrl = `https://www.googleapis.com/youtube/v3/videos?part=contentDetails,statistics,snippet&id=${videoIds}&key=${YOUTUBE_API_KEY}`
    const detailsResponse = await fetch(detailsUrl)

    if (detailsResponse.ok) {
      const detailsData = await detailsResponse.json()
      videoDetails = detailsData.items.reduce((acc: any, item: any) => {
        acc[item.id] = item
        return acc
      }, {})
    }
  } catch (error) {
    console.error("Error fetching video details:", error)
  }

  // Calculate comprehensive scores for each video
  const scoredVideos = videos
    .map((video) => {
      const videoId = video.id.videoId
      const details = videoDetails[videoId]
      const snippet = video.snippet

      // Safety checks for required properties
      if (!snippet || !snippet.title) {
        console.warn(`Missing snippet data for video ${videoId}`)
        return null
      }

      // Calculate contextual relevance score (0-1)
      const contextualScore = calculateContextualRelevance(snippet, searchTerms)

      // Calculate engagement score (0-1)
      const engagementScore = calculateEngagementScore(details?.statistics)

      // Calculate educational value score (0-1)
      const educationalScore = calculateEducationalValue(snippet, details)

      // Calculate recency score (0-1)
      const recencyScore = calculateRecencyScore(snippet.publishedAt || new Date().toISOString())

      // Calculate user preference score (0-1)
      const preferenceScore = calculateUserPreferenceScore(snippet, details, userPreferences)

      // Calculate final weighted score
      const finalScore =
        contextualScore * 0.35 + // Highest weight for contextual relevance
        educationalScore * 0.25 + // Educational value
        engagementScore * 0.2 + // Engagement metrics
        preferenceScore * 0.15 + // User preferences
        recencyScore * 0.05 // Recency (lower weight)

      return {
        id: videoId,
        title: snippet.title || "Untitled Video",
        thumbnail:
          snippet.thumbnails?.medium?.url ||
          snippet.thumbnails?.default?.url ||
          "/placeholder.svg?height=180&width=320",
        url: `https://www.youtube.com/watch?v=${videoId}`,
        channel: snippet.channelTitle || "Unknown Channel",
        duration: details?.contentDetails ? formatDuration(details.contentDetails.duration) : "N/A",
        description: (snippet.description || "").substring(0, 150) + "...",
        publishedAt: snippet.publishedAt || new Date().toISOString(),
        viewCount: details?.statistics?.viewCount || "0",
        likeCount: details?.statistics?.likeCount || "0",
        commentCount: details?.statistics?.commentCount || "0",
        relevanceScore: Math.round(contextualScore * 100) / 100,
        engagementScore: Math.round(engagementScore * 100) / 100,
        category: categorizeVideo(snippet),
        tags: snippet.tags?.slice(0, 5) || [],
        finalScore: Math.round(finalScore * 100) / 100,
      }
    })
    .filter(Boolean) // Remove null entries

  // Sort by final score (highest first)
  return scoredVideos.sort((a, b) => b.finalScore - a.finalScore)
}

function calculateContextualRelevance(snippet: any, searchTerms: any): number {
  if (!snippet || !snippet.title) return 0

  const title = (snippet.title || "").toLowerCase()
  const description = (snippet.description || "").toLowerCase()
  const channel = (snippet.channelTitle || "").toLowerCase()

  let score = 0

  // Primary query exact match (highest weight)
  const primaryQuery = searchTerms.primary.toLowerCase()
  if (title.includes(primaryQuery)) score += 0.4
  if (description.includes(primaryQuery)) score += 0.2

  // Keywords matching
  searchTerms.keywords.forEach((keyword: string) => {
    const keywordLower = keyword.toLowerCase()
    if (title.includes(keywordLower)) score += 0.15
    if (description.includes(keywordLower)) score += 0.08
  })

  // Extracted keywords from images/text
  searchTerms.extractedKeywords.forEach((keyword: string) => {
    const keywordLower = keyword.toLowerCase()
    if (title.includes(keywordLower)) score += 0.12
    if (description.includes(keywordLower)) score += 0.06
  })

  // Educational indicators
  const educationalTerms = [
    "tutorial",
    "guide",
    "how to",
    "explained",
    "learn",
    "course",
    "lesson",
    "beginner",
    "advanced",
    "step by step",
  ]
  educationalTerms.forEach((term) => {
    if (title.includes(term)) score += 0.08
    if (description.includes(term)) score += 0.04
  })

  // Channel credibility indicators
  const credibleChannelTerms = [
    "official",
    "academy",
    "university",
    "education",
    "learning",
    "tech",
    "coding",
    "programming",
  ]
  credibleChannelTerms.forEach((term) => {
    if (channel.includes(term)) score += 0.05
  })

  return Math.min(score, 1) // Cap at 1
}

function calculateEducationalValue(snippet: any, details: any): number {
  if (!snippet) return 0

  const title = (snippet.title || "").toLowerCase()
  const description = (snippet.description || "").toLowerCase()

  let score = 0.3 // Base score

  // Educational content indicators
  const educationalIndicators = [
    { terms: ["tutorial", "how to", "guide"], weight: 0.2 },
    { terms: ["explained", "explanation", "understand"], weight: 0.15 },
    { terms: ["course", "lesson", "class", "training"], weight: 0.15 },
    { terms: ["beginner", "basics", "introduction", "getting started"], weight: 0.1 },
    { terms: ["advanced", "expert", "professional", "master"], weight: 0.1 },
    { terms: ["step by step", "complete", "comprehensive", "full"], weight: 0.1 },
    { terms: ["demo", "demonstration", "example", "practice"], weight: 0.08 },
    { terms: ["tips", "tricks", "best practices", "techniques"], weight: 0.08 },
  ]

  educationalIndicators.forEach(({ terms, weight }) => {
    terms.forEach((term) => {
      if (title.includes(term) || description.includes(term)) {
        score += weight
      }
    })
  })

  // Duration bonus for educational content (10-30 minutes is ideal)
  if (details?.contentDetails) {
    const duration = parseDuration(details.contentDetails.duration)
    if (duration >= 600 && duration <= 1800) {
      // 10-30 minutes
      score += 0.1
    }
  }

  return Math.min(score, 1)
}

function calculateEngagementScore(statistics: any): number {
  if (!statistics) return 0.5

  const views = Number.parseInt(statistics.viewCount || "0")
  const likes = Number.parseInt(statistics.likeCount || "0")
  const comments = Number.parseInt(statistics.commentCount || "0")

  // Normalize scores with better thresholds
  const viewScore = Math.min(Math.log10(views + 1) / 7, 1) // Log scale for views
  const likeScore = Math.min(likes / 1000, 1) // 1K likes = max score
  const commentScore = Math.min(comments / 100, 1) // 100 comments = max score

  // Calculate engagement ratio
  const engagementRatio = views > 0 ? (likes + comments * 5) / views : 0 // Comments worth 5x likes
  const ratioScore = Math.min(engagementRatio * 200, 1) // 0.5% engagement = max score

  return viewScore * 0.3 + likeScore * 0.25 + commentScore * 0.25 + ratioScore * 0.2
}

function calculateRecencyScore(publishedAt: string): number {
  const publishDate = new Date(publishedAt)
  const now = new Date()
  const daysDiff = (now.getTime() - publishDate.getTime()) / (1000 * 60 * 60 * 24)

  // Prefer recent but not too recent (avoid very new videos with low engagement)
  if (daysDiff <= 7) return 0.8 // Last week
  if (daysDiff <= 30) return 1 // Last month (optimal)
  if (daysDiff <= 90) return 0.9 // Last 3 months
  if (daysDiff <= 365) return 0.7 // Last year
  if (daysDiff <= 730) return 0.5 // Last 2 years
  return 0.3 // Older videos
}

function calculateUserPreferenceScore(snippet: any, details: any, preferences: UserPreferences): number {
  if (!snippet) return 0.5

  let score = 0.5 // Base score

  // Duration preference
  if (preferences.maxDuration && details?.contentDetails) {
    const duration = parseDuration(details.contentDetails.duration)
    if (duration <= preferences.maxDuration * 60) {
      score += 0.2
    }
  }

  // View count preference
  if (preferences.minViews && details?.statistics) {
    const views = Number.parseInt(details.statistics.viewCount || "0")
    if (views >= preferences.minViews) {
      score += 0.2
    }
  }

  // Content type preference
  if (preferences.contentTypes?.length) {
    const title = (snippet.title || "").toLowerCase()
    const description = (snippet.description || "").toLowerCase()

    preferences.contentTypes.forEach((type) => {
      if (title.includes(type.toLowerCase()) || description.includes(type.toLowerCase())) {
        score += 0.15
      }
    })
  }

  // Difficulty preference
  if (preferences.difficulty) {
    const title = (snippet.title || "").toLowerCase()
    const description = (snippet.description || "").toLowerCase()

    if (title.includes(preferences.difficulty) || description.includes(preferences.difficulty)) {
      score += 0.1
    }
  }

  return Math.min(score, 1)
}

function categorizeVideo(snippet: any): string {
  if (!snippet || !snippet.title) return "General"

  const title = snippet.title.toLowerCase()
  const description = (snippet.description || "").toLowerCase()

  if (title.includes("tutorial") || title.includes("how to")) return "Tutorial"
  if (title.includes("review") || title.includes("comparison")) return "Review"
  if (title.includes("explained") || title.includes("explanation")) return "Explanation"
  if (title.includes("demo") || title.includes("demonstration")) return "Demo"
  if (title.includes("course") || title.includes("lesson")) return "Course"
  if (title.includes("tips") || title.includes("tricks")) return "Tips"
  if (title.includes("beginner") || title.includes("basics")) return "Beginner"
  if (title.includes("advanced") || title.includes("expert")) return "Advanced"

  return "General"
}

function formatDuration(duration: string): string {
  const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!match) return "N/A"

  const hours = Number.parseInt(match[1] || "0")
  const minutes = Number.parseInt(match[2] || "0")
  const seconds = Number.parseInt(match[3] || "0")

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`
  } else {
    return `${minutes}:${seconds.toString().padStart(2, "0")}`
  }
}

function parseDuration(duration: string): number {
  const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!match) return 0

  const hours = Number.parseInt(match[1] || "0")
  const minutes = Number.parseInt(match[2] || "0")
  const seconds = Number.parseInt(match[3] || "0")

  return hours * 3600 + minutes * 60 + seconds
}

function generateContextualFallbackVideos(searchTerms: any, limit: number): EnhancedVideoRecommendation[] {
  const mainTopic = searchTerms.primary || searchTerms.allTerms[0] || "tutorial"
  const keywords = searchTerms.keywords || []

  const fallbackVideos: EnhancedVideoRecommendation[] = [
    {
      id: `contextual-fallback-${Date.now()}-1`,
      title: `Complete ${mainTopic} Tutorial - Step by Step Guide`,
      thumbnail: "/placeholder.svg?height=180&width=320",
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(mainTopic + " tutorial")}`,
      channel: "Educational Hub",
      duration: "18:45",
      description: `Comprehensive tutorial covering ${mainTopic} with practical examples and step-by-step instructions`,
      publishedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(), // 1 week ago
      relevanceScore: 0.95,
      engagementScore: 0.88,
      category: "Tutorial",
      finalScore: 0.92,
    },
    {
      id: `contextual-fallback-${Date.now()}-2`,
      title: `${mainTopic} Explained Simply - Beginner's Guide`,
      thumbnail: "/placeholder.svg?height=180&width=320",
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(mainTopic + " explained")}`,
      channel: "Learn With Experts",
      duration: "12:30",
      description: `Simple explanation of ${mainTopic} concepts perfect for beginners`,
      publishedAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(), // 2 weeks ago
      relevanceScore: 0.89,
      engagementScore: 0.82,
      category: "Explanation",
      finalScore: 0.86,
    },
    {
      id: `contextual-fallback-${Date.now()}-3`,
      title: `Advanced ${mainTopic} Techniques and Best Practices`,
      thumbnail: "/placeholder.svg?height=180&width=320",
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(mainTopic + " advanced")}`,
      channel: "Pro Development",
      duration: "25:15",
      description: `Advanced techniques and professional best practices for ${mainTopic}`,
      publishedAt: new Date(Date.now() - 21 * 24 * 60 * 60 * 1000).toISOString(), // 3 weeks ago
      relevanceScore: 0.84,
      engagementScore: 0.79,
      category: "Advanced",
      finalScore: 0.82,
    },
  ]

  // Add keyword-specific videos if available
  if (keywords.length > 0) {
    keywords.slice(0, 3).forEach((keyword, index) => {
      fallbackVideos.push({
        id: `contextual-fallback-${Date.now()}-${index + 4}`,
        title: `${keyword} in ${mainTopic} - Practical Examples`,
        thumbnail: "/placeholder.svg?height=180&width=320",
        url: `https://www.youtube.com/results?search_query=${encodeURIComponent(keyword + " " + mainTopic)}`,
        channel: "Practical Learning",
        duration: `${Math.floor(Math.random() * 10) + 10}:${Math.floor(Math.random() * 60)
          .toString()
          .padStart(2, "0")}`,
        description: `Learn about ${keyword} in the context of ${mainTopic} with real-world examples`,
        publishedAt: new Date(Date.now() - (index + 4) * 7 * 24 * 60 * 60 * 1000).toISOString(),
        relevanceScore: 0.8 - index * 0.05,
        engagementScore: 0.75 - index * 0.03,
        category: "Example",
        finalScore: 0.78 - index * 0.04,
      })
    })
  }

  return fallbackVideos.slice(0, limit).sort((a, b) => b.finalScore - a.finalScore)
}
