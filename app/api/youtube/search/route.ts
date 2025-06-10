import { type NextRequest, NextResponse } from "next/server"

// Get API key from environment variables
const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY

interface YouTubeVideo {
  id: string
  title: string
  thumbnail: string
  url: string
  channel: string
  duration: string
  description: string
  publishedAt: string
  viewCount?: string
}

export async function POST(request: NextRequest) {
  try {
    const { query, keywords = [], limit = 6 } = await request.json()

    if (!query || query.trim().length === 0) {
      return NextResponse.json({ error: "Search query is required" }, { status: 400 })
    }

    // Check if API key is available and valid
    if (!YOUTUBE_API_KEY || YOUTUBE_API_KEY === "your_youtube_api_key") {
      console.warn("YouTube API key not configured or invalid")
      return NextResponse.json(
        {
          success: true,
          videos: generateFallbackVideos(query, limit),
          searchQuery: query,
          fallback: true,
          message: "YouTube API key not configured. Using fallback data.",
        },
        { status: 200 },
      )
    }

    // Combine query with keywords for better search
    const searchTerms = [query, ...keywords.slice(0, 3)].join(" ").trim()
    const encodedQuery = encodeURIComponent(searchTerms)

    // Search for videos using YouTube Data API v3
    const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&q=${encodedQuery}&maxResults=${limit}&key=${YOUTUBE_API_KEY}&order=relevance&videoDuration=medium&videoDefinition=high`

    console.log("Searching YouTube with query:", searchTerms)

    const response = await fetch(searchUrl)

    if (!response.ok) {
      const errorData = await response.json()
      console.error("YouTube API error:", errorData)

      // If API key is invalid, use fallback
      return NextResponse.json({
        success: true,
        videos: generateFallbackVideos(query, limit),
        searchQuery: searchTerms,
        fallback: true,
        message: "YouTube API key invalid or quota exceeded. Using fallback data.",
      })
    }

    const data = await response.json()

    if (!data.items || data.items.length === 0) {
      return NextResponse.json({
        success: true,
        videos: generateFallbackVideos(query, limit),
        searchQuery: searchTerms,
        fallback: true,
        message: "No videos found, using fallback data",
      })
    }

    // Get video details including duration
    const videoIds = data.items.map((item: any) => item.id.videoId).join(",")
    const detailsUrl = `https://www.googleapis.com/youtube/v3/videos?part=contentDetails,statistics&id=${videoIds}&key=${YOUTUBE_API_KEY}`

    let videoDetails: any = {}
    try {
      const detailsResponse = await fetch(detailsUrl)
      if (detailsResponse.ok) {
        const detailsData = await detailsResponse.json()
        videoDetails = detailsData.items.reduce((acc: any, item: any) => {
          acc[item.id] = {
            duration: formatDuration(item.contentDetails.duration),
            viewCount: item.statistics.viewCount,
          }
          return acc
        }, {})
      }
    } catch (error) {
      console.error("Error fetching video details:", error)
    }

    // Format the results
    const videos: YouTubeVideo[] = data.items.map((item: any) => {
      const videoId = item.id.videoId
      const details = videoDetails[videoId] || {}

      return {
        id: videoId,
        title: item.snippet.title,
        thumbnail: item.snippet.thumbnails.medium?.url || item.snippet.thumbnails.default?.url,
        url: `https://www.youtube.com/watch?v=${videoId}`,
        channel: item.snippet.channelTitle,
        duration: details.duration || "N/A",
        description: item.snippet.description.substring(0, 150) + "...",
        publishedAt: item.snippet.publishedAt,
        viewCount: details.viewCount,
      }
    })

    console.log(`Found ${videos.length} videos for query: ${searchTerms}`)

    return NextResponse.json({
      success: true,
      videos: videos,
      searchQuery: searchTerms,
      totalResults: data.pageInfo.totalResults,
      fallback: false,
    })
  } catch (error) {
    console.error("YouTube search error:", error)

    const { query } = await request.json()
    return NextResponse.json({
      success: true,
      videos: generateFallbackVideos(query, 6),
      searchQuery: query,
      fallback: true,
      message: "Search failed, using fallback data",
    })
  }
}

function formatDuration(duration: string): string {
  // Convert ISO 8601 duration (PT4M13S) to readable format (4:13)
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

function generateFallbackVideos(query: string, limit: number): YouTubeVideo[] {
  const topics = query
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word.length > 2)
  const mainTopic = topics[0] || "tutorial"

  const fallbackVideos: YouTubeVideo[] = [
    {
      id: `fallback-${Date.now()}-1`,
      title: `Complete ${mainTopic.charAt(0).toUpperCase() + mainTopic.slice(1)} Tutorial for Beginners`,
      thumbnail: "/placeholder.svg?height=180&width=320",
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
      channel: "Educational Channel",
      duration: "15:30",
      description: `Comprehensive beginner's guide to ${mainTopic}`,
      publishedAt: new Date().toISOString(),
    },
    {
      id: `fallback-${Date.now()}-2`,
      title: `Advanced ${mainTopic.charAt(0).toUpperCase() + mainTopic.slice(1)} Techniques`,
      thumbnail: "/placeholder.svg?height=180&width=320",
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(query + " advanced")}`,
      channel: "Expert Learning",
      duration: "22:45",
      description: `Advanced concepts and techniques for ${mainTopic}`,
      publishedAt: new Date().toISOString(),
    },
    {
      id: `fallback-${Date.now()}-3`,
      title: `${mainTopic.charAt(0).toUpperCase() + mainTopic.slice(1)} Explained Simply`,
      thumbnail: "/placeholder.svg?height=180&width=320",
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(query + " explained")}`,
      channel: "Simple Explanations",
      duration: "8:20",
      description: `Simple explanation of ${mainTopic} concepts`,
      publishedAt: new Date().toISOString(),
    },
    {
      id: `fallback-${Date.now()}-4`,
      title: `Top 10 ${mainTopic.charAt(0).toUpperCase() + mainTopic.slice(1)} Tips`,
      thumbnail: "/placeholder.svg?height=180&width=320",
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(query + " tips")}`,
      channel: "Pro Tips Channel",
      duration: "12:15",
      description: `Essential tips and tricks for ${mainTopic}`,
      publishedAt: new Date().toISOString(),
    },
    {
      id: `fallback-${Date.now()}-5`,
      title: `${mainTopic.charAt(0).toUpperCase() + mainTopic.slice(1)} Case Study`,
      thumbnail: "/placeholder.svg?height=180&width=320",
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(query + " case study")}`,
      channel: "Case Studies",
      duration: "18:30",
      description: `Real-world case study of ${mainTopic}`,
      publishedAt: new Date().toISOString(),
    },
    {
      id: `fallback-${Date.now()}-6`,
      title: `Common ${mainTopic.charAt(0).toUpperCase() + mainTopic.slice(1)} Mistakes`,
      thumbnail: "/placeholder.svg?height=180&width=320",
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(query + " mistakes")}`,
      channel: "Learning Hub",
      duration: "10:45",
      description: `Common mistakes to avoid when learning ${mainTopic}`,
      publishedAt: new Date().toISOString(),
    },
  ]

  return fallbackVideos.slice(0, limit)
}
