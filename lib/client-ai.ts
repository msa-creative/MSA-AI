// Client-side AI processing utilities
const COHERE_API_KEY = process.env.NEXT_PUBLIC_COHERE_API_KEY || process.env.COHERE_API_KEY

export interface VideoRecommendation {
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

export interface ProcessingResult {
  success: boolean
  summary: string
  keywords: string[]
  videos: VideoRecommendation[]
  processingTime: number
  extractedTextLength?: number
}

export class ClientAIProcessor {
  private static instance: ClientAIProcessor

  static getInstance(): ClientAIProcessor {
    if (!ClientAIProcessor.instance) {
      ClientAIProcessor.instance = new ClientAIProcessor()
    }
    return ClientAIProcessor.instance
  }

  async processContent(text: string, extractedText = ""): Promise<ProcessingResult> {
    const startTime = Date.now()

    try {
      // Generate summary and keywords
      const { summary, keywords } = await this.generateSummaryAndKeywords(text, extractedText)

      // Search for videos
      const videos = await this.searchVideos(summary, keywords, extractedText)

      const processingTime = Date.now() - startTime

      return {
        success: true,
        summary,
        keywords,
        videos,
        processingTime,
        extractedTextLength: extractedText.length,
      }
    } catch (error) {
      console.error("AI processing error:", error)

      // Fallback processing
      const fallbackResult = this.generateFallbackResult(text, extractedText)
      return {
        ...fallbackResult,
        processingTime: Date.now() - startTime,
      }
    }
  }

  private async generateSummaryAndKeywords(
    text: string,
    extractedText = "",
  ): Promise<{
    summary: string
    keywords: string[]
  }> {
    const combinedText = (text + " " + extractedText).trim()

    if (!COHERE_API_KEY) {
      return this.generateFallbackSummaryAndKeywords(combinedText)
    }

    try {
      if (combinedText.length < 250) {
        // Expand short text into learning context
        const expandResponse = await fetch("https://api.cohere.ai/v1/generate", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${COHERE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "command",
            prompt: `I want to learn about "${combinedText}". Create a detailed learning summary that covers:
- What is ${combinedText}
- Key concepts and fundamentals
- Practical applications
- Important topics to understand
- Skills needed to master this subject

Learning Summary:`,
            max_tokens: 300,
            temperature: 0.7,
          }),
        })

        if (expandResponse.ok) {
          const expandData = await expandResponse.json()
          const expandedQuery = expandData.generations[0].text.trim()
          const summary = `Learning about ${combinedText}: ${expandedQuery}`

          // Generate keywords for expanded topic
          const keywords = await this.generateKeywords(combinedText, true)

          return { summary, keywords }
        }
      } else {
        // Summarize longer text
        const summaryResponse = await fetch("https://api.cohere.ai/v1/summarize", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${COHERE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            text: combinedText,
            length: "medium",
            format: "paragraph",
            model: "summarize-xlarge",
            additional_command:
              "Focus on key learning topics and educational themes that would be good for finding related instructional videos.",
          }),
        })

        if (summaryResponse.ok) {
          const summaryData = await summaryResponse.json()
          const summary = summaryData.summary
          const keywords = await this.generateKeywords(summary, false)

          return { summary, keywords }
        }
      }
    } catch (error) {
      console.error("Cohere API error:", error)
    }

    return this.generateFallbackSummaryAndKeywords(combinedText)
  }

  private async generateKeywords(text: string, isExpanded: boolean): Promise<string[]> {
    if (!COHERE_API_KEY) {
      return this.extractKeywordsFromText(text)
    }

    try {
      const prompt = isExpanded
        ? `Generate 8-10 specific search terms for finding educational videos about "${text}". Include:
- Basic concepts and fundamentals
- Tutorials and how-to guides  
- Advanced techniques
- Practical examples
- Common applications

Search terms:`
        : `Extract 6-8 key educational search terms from this text for finding instructional videos:\n\n${text}\n\nSearch terms:`

      const keywordResponse = await fetch("https://api.cohere.ai/v1/generate", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${COHERE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "command",
          prompt,
          max_tokens: isExpanded ? 100 : 80,
          temperature: isExpanded ? 0.5 : 0.3,
        }),
      })

      if (keywordResponse.ok) {
        const keywordData = await keywordResponse.json()
        return keywordData.generations[0].text
          .split(/[,\n]/)
          .map((k: string) => k.trim())
          .filter((k: string) => k.length > 0 && !k.includes(":"))
          .slice(0, 8)
      }
    } catch (error) {
      console.error("Keyword generation error:", error)
    }

    return this.extractKeywordsFromText(text)
  }

  private async searchVideos(
    summary: string,
    keywords: string[],
    extractedText: string,
  ): Promise<VideoRecommendation[]> {
    const YOUTUBE_API_KEY = process.env.NEXT_PUBLIC_YOUTUBE_API_KEY || "AIzaSyDpeBy8VXG3T7Pah_b-GE0C8sfGsrbSbho"

    if (!YOUTUBE_API_KEY || YOUTUBE_API_KEY === "your_youtube_api_key") {
      return this.generateFallbackVideos(summary, keywords, 6)
    }

    try {
      const searchTerms = this.buildSearchTerms(summary, keywords, extractedText)
      const allResults: any[] = []

      // Multiple search strategies
      const searchStrategies = [
        `${summary} tutorial guide how to`,
        `${summary} ${keywords.slice(0, 2).join(" ")} explained learn`,
        `${keywords.slice(0, 3).join(" ")} course demonstration`,
        searchTerms.slice(0, 5).join(" "),
      ]

      for (const searchQuery of searchStrategies) {
        if (!searchQuery.trim()) continue

        try {
          const results = await this.searchYouTubeAPI(searchQuery.trim(), 3, YOUTUBE_API_KEY)
          allResults.push(...results)
        } catch (error) {
          console.warn(`Search strategy failed: ${searchQuery}`, error)
        }
      }

      // Remove duplicates and rank videos
      const uniqueResults = allResults.filter(
        (video, index, self) =>
          video?.id?.videoId && index === self.findIndex((v) => v?.id?.videoId === video.id.videoId),
      )

      if (uniqueResults.length === 0) {
        return this.generateFallbackVideos(summary, keywords, 6)
      }

      const rankedVideos = await this.rankVideos(uniqueResults, summary, keywords, YOUTUBE_API_KEY)
      return rankedVideos.slice(0, 6)
    } catch (error) {
      console.error("YouTube search error:", error)
      return this.generateFallbackVideos(summary, keywords, 6)
    }
  }

  private async searchYouTubeAPI(searchQuery: string, maxResults: number, apiKey: string): Promise<any[]> {
    const encodedQuery = encodeURIComponent(searchQuery)
    const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&q=${encodedQuery}&maxResults=${maxResults}&key=${apiKey}&order=relevance&videoDuration=medium&videoDefinition=high&relevanceLanguage=en`

    const response = await fetch(searchUrl)

    if (!response.ok) {
      throw new Error(`YouTube API error: ${response.status}`)
    }

    const data = await response.json()
    return data.items || []
  }

  private async rankVideos(
    videos: any[],
    summary: string,
    keywords: string[],
    apiKey: string,
  ): Promise<VideoRecommendation[]> {
    const videoIds = videos.map((video) => video.id.videoId).join(",")

    // Get detailed video statistics
    let videoDetails: any = {}
    try {
      const detailsUrl = `https://www.googleapis.com/youtube/v3/videos?part=contentDetails,statistics,snippet&id=${videoIds}&key=${apiKey}`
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

    // Calculate scores and format videos
    const scoredVideos = videos
      .map((video) => {
        const videoId = video.id.videoId
        const details = videoDetails[videoId]
        const snippet = video.snippet

        if (!snippet || !snippet.title) {
          return null
        }

        const relevanceScore = this.calculateRelevanceScore(snippet, summary, keywords)
        const engagementScore = this.calculateEngagementScore(details?.statistics)
        const finalScore = relevanceScore * 0.7 + engagementScore * 0.3

        return {
          id: videoId,
          title: snippet.title,
          thumbnail:
            snippet.thumbnails?.medium?.url ||
            snippet.thumbnails?.default?.url ||
            "/placeholder.svg?height=180&width=320",
          url: `https://www.youtube.com/watch?v=${videoId}`,
          channel: snippet.channelTitle || "Unknown Channel",
          duration: details?.contentDetails ? this.formatDuration(details.contentDetails.duration) : "N/A",
          description: (snippet.description || "").substring(0, 150) + "...",
          publishedAt: snippet.publishedAt || new Date().toISOString(),
          viewCount: details?.statistics?.viewCount || "0",
          relevanceScore: Math.round(relevanceScore * 100) / 100,
          engagementScore: Math.round(engagementScore * 100) / 100,
          category: this.categorizeVideo(snippet),
          finalScore: Math.round(finalScore * 100) / 100,
        }
      })
      .filter(Boolean)

    return scoredVideos.sort((a, b) => b.finalScore - a.finalScore)
  }

  private calculateRelevanceScore(snippet: any, summary: string, keywords: string[]): number {
    const title = (snippet.title || "").toLowerCase()
    const description = (snippet.description || "").toLowerCase()
    const summaryLower = summary.toLowerCase()

    let score = 0

    // Summary matching
    if (title.includes(summaryLower)) score += 0.4
    if (description.includes(summaryLower)) score += 0.2

    // Keywords matching
    keywords.forEach((keyword) => {
      const keywordLower = keyword.toLowerCase()
      if (title.includes(keywordLower)) score += 0.15
      if (description.includes(keywordLower)) score += 0.08
    })

    // Educational indicators
    const educationalTerms = ["tutorial", "guide", "how to", "explained", "learn", "course", "lesson"]
    educationalTerms.forEach((term) => {
      if (title.includes(term)) score += 0.1
      if (description.includes(term)) score += 0.05
    })

    return Math.min(score, 1)
  }

  private calculateEngagementScore(statistics: any): number {
    if (!statistics) return 0.5

    const views = Number.parseInt(statistics.viewCount || "0")
    const likes = Number.parseInt(statistics.likeCount || "0")
    const comments = Number.parseInt(statistics.commentCount || "0")

    const viewScore = Math.min(Math.log10(views + 1) / 7, 1)
    const likeScore = Math.min(likes / 1000, 1)
    const commentScore = Math.min(comments / 100, 1)

    return viewScore * 0.5 + likeScore * 0.3 + commentScore * 0.2
  }

  private formatDuration(duration: string): string {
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

  private categorizeVideo(snippet: any): string {
    if (!snippet || !snippet.title) return "General"

    const title = snippet.title.toLowerCase()

    if (title.includes("tutorial") || title.includes("how to")) return "Tutorial"
    if (title.includes("explained") || title.includes("explanation")) return "Explanation"
    if (title.includes("demo") || title.includes("demonstration")) return "Demo"
    if (title.includes("course") || title.includes("lesson")) return "Course"
    if (title.includes("review")) return "Review"
    if (title.includes("beginner") || title.includes("basics")) return "Beginner"
    if (title.includes("advanced")) return "Advanced"

    return "General"
  }

  private buildSearchTerms(summary: string, keywords: string[], extractedText: string): string[] {
    return [summary, ...keywords, ...this.extractKeywordsFromText(extractedText).slice(0, 3)].filter(
      (term) => term && term.length > 2,
    )
  }

  private extractKeywordsFromText(text: string): string[] {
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
    ])

    const filteredWords = words.filter((word) => !stopWords.has(word))
    const wordCount: { [key: string]: number } = {}

    filteredWords.forEach((word) => {
      wordCount[word] = (wordCount[word] || 0) + 1
    })

    return Object.entries(wordCount)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([word]) => word)
  }

  private generateFallbackSummaryAndKeywords(text: string): { summary: string; keywords: string[] } {
    const keywords = this.extractKeywordsFromText(text)
    const summary =
      text.length < 250
        ? `Complete guide to ${text} including fundamentals, practical applications, key concepts, and essential skills needed to master this topic.`
        : text.length > 500
          ? text.substring(0, 500) + "..."
          : text

    return { summary, keywords }
  }

  private generateFallbackResult(text: string, extractedText: string): Omit<ProcessingResult, "processingTime"> {
    const { summary, keywords } = this.generateFallbackSummaryAndKeywords(text + " " + extractedText)
    const videos = this.generateFallbackVideos(summary, keywords, 6)

    return {
      success: true,
      summary,
      keywords,
      videos,
      extractedTextLength: extractedText.length,
    }
  }

  private generateFallbackVideos(query: string, keywords: string[], limit: number): VideoRecommendation[] {
    const mainTopic = keywords[0] || query.split(" ")[0] || "tutorial"

    return Array.from({ length: limit }, (_, i) => ({
      id: `fallback-${Date.now()}-${i + 1}`,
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
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
      channel: i % 2 === 0 ? "Educational Hub" : "Learning Academy",
      duration: `${Math.floor(Math.random() * 15) + 8}:${Math.floor(Math.random() * 60)
        .toString()
        .padStart(2, "0")}`,
      description: `Learn about ${mainTopic} with this comprehensive ${i === 0 ? "tutorial" : i === 1 ? "explanation" : "guide"}`,
      publishedAt: new Date(Date.now() - i * 7 * 24 * 60 * 60 * 1000).toISOString(),
      relevanceScore: 0.9 - i * 0.08,
      engagementScore: 0.85 - i * 0.05,
      category: i === 0 ? "Tutorial" : i === 1 ? "Explanation" : "Guide",
      finalScore: 0.9 - i * 0.08,
    }))
  }
}
