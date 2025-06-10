import { type NextRequest, NextResponse } from "next/server"

const COHERE_API_KEY = process.env.COHERE_API_KEY!

export async function POST(request: NextRequest) {
  try {
    const { text } = await request.json()

    if (!text || text.trim().length === 0) {
      return NextResponse.json({ error: "Text is required" }, { status: 400 })
    }

    if (!COHERE_API_KEY) {
      return NextResponse.json({ error: "Cohere API key not configured" }, { status: 500 })
    }

    const cleanText = text.trim()
    let summary = ""
    let keywords: string[] = []
    let expandedQuery = ""

    // For short text, expand it into a more detailed learning query
    if (cleanText.length < 250) {
      try {
        // Use Cohere to expand the short text into a detailed learning context
        const expandResponse = await fetch("https://api.cohere.ai/v1/generate", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${COHERE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "command",
            prompt: `I want to learn about "${cleanText}". Create a detailed learning summary that covers:
- What is ${cleanText}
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
          expandedQuery = expandData.generations[0].text.trim()
          summary = `Learning about ${cleanText}: ${expandedQuery}`
        } else {
          // Fallback expansion
          summary = `Complete guide to ${cleanText} including fundamentals, practical applications, key concepts, and essential skills needed to master this topic.`
          expandedQuery = summary
        }
      } catch (error) {
        console.error("Text expansion error:", error)
        summary = `Complete guide to ${cleanText} including fundamentals, practical applications, key concepts, and essential skills needed to master this topic.`
        expandedQuery = summary
      }

      // Generate comprehensive keywords for the expanded topic
      try {
        const keywordResponse = await fetch("https://api.cohere.ai/v1/generate", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${COHERE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "command",
            prompt: `Generate 8-10 specific search terms for finding educational videos about "${cleanText}". Include:
- Basic concepts and fundamentals
- Tutorials and how-to guides  
- Advanced techniques
- Practical examples
- Common applications

Search terms:`,
            max_tokens: 100,
            temperature: 0.5,
          }),
        })

        if (keywordResponse.ok) {
          const keywordData = await keywordResponse.json()
          keywords = keywordData.generations[0].text
            .split(/[,\n]/)
            .map((k: string) => k.trim())
            .filter((k: string) => k.length > 0 && !k.includes(":"))
            .slice(0, 8)
        }
      } catch (error) {
        console.error("Keyword generation error:", error)
      }

      // Fallback keywords if API fails
      if (keywords.length === 0) {
        keywords = [
          `${cleanText} tutorial`,
          `${cleanText} basics`,
          `${cleanText} guide`,
          `${cleanText} explained`,
          `${cleanText} fundamentals`,
          `learn ${cleanText}`,
          `${cleanText} course`,
          `${cleanText} examples`,
        ]
      }
    } else {
      // For longer text, use summarization
      try {
        const response = await fetch("https://api.cohere.ai/v1/summarize", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${COHERE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            text: cleanText,
            length: "medium",
            format: "paragraph",
            model: "summarize-xlarge",
            additional_command:
              "Focus on key learning topics and educational themes that would be good for finding related instructional videos.",
          }),
        })

        if (response.ok) {
          const data = await response.json()
          summary = data.summary
        } else {
          // Fallback for long text
          summary = cleanText.length > 500 ? cleanText.substring(0, 500) + "..." : cleanText
        }
      } catch (error) {
        console.error("Summarization error:", error)
        summary = cleanText.length > 500 ? cleanText.substring(0, 500) + "..." : cleanText
      }

      // Extract keywords from summary
      try {
        const keywordResponse = await fetch("https://api.cohere.ai/v1/generate", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${COHERE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "command",
            prompt: `Extract 6-8 key educational search terms from this text for finding instructional videos:\n\n${summary}\n\nSearch terms:`,
            max_tokens: 80,
            temperature: 0.3,
          }),
        })

        if (keywordResponse.ok) {
          const keywordData = await keywordResponse.json()
          keywords = keywordData.generations[0].text
            .split(/[,\n]/)
            .map((k: string) => k.trim())
            .filter((k: string) => k.length > 0)
            .slice(0, 8)
        }
      } catch (error) {
        console.error("Keyword extraction error:", error)
      }

      // Fallback keywords for long text
      if (keywords.length === 0) {
        keywords = summary
          .split(/\s+/)
          .filter((word) => word.length > 3)
          .slice(0, 6)
      }
    }

    // Ensure we always have some keywords
    if (keywords.length === 0) {
      keywords = cleanText
        .split(/\s+/)
        .filter((word) => word.length > 2)
        .slice(0, 5)
    }

    console.log("Generated summary:", summary.substring(0, 100) + "...")
    console.log("Generated keywords:", keywords)

    return NextResponse.json({
      success: true,
      summary: summary,
      keywords: keywords,
      originalText: cleanText,
      textLength: cleanText.length,
      processingMethod: cleanText.length < 250 ? "expanded" : "summarized",
    })
  } catch (error) {
    console.error("Summarization error:", error)

    // Ultimate fallback
    const cleanText = (request.body ? JSON.parse(await request.text()).text : undefined)?.trim() || ""
    return NextResponse.json({
      success: true,
      summary: `Educational content about: ${cleanText}`,
      keywords: cleanText
        .split(/\s+/)
        .filter((word: string) => word.length > 2)
        .slice(0, 5),
      error: "AI processing failed, using basic fallback",
      processingMethod: "fallback",
    })
  }
}
