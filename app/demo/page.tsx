"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Sparkles, Send, Loader2, Video, ExternalLink, ArrowLeft, FileText } from "lucide-react"
import Link from "next/link"

interface VideoRecommendation {
  id: string
  title: string
  thumbnail: string
  url: string
  channel: string
  duration: string
}

export default function DemoPage() {
  const [textInput, setTextInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [summary, setSummary] = useState("")
  const [videoRecommendations, setVideoRecommendations] = useState<VideoRecommendation[]>([])

  const handleSubmit = async () => {
    if (!textInput.trim()) {
      alert("Please enter some text to analyze")
      return
    }

    setIsLoading(true)

    // Simulate API processing
    await new Promise((resolve) => setTimeout(resolve, 3000))

    // Mock summary
    setSummary(
      "This content discusses artificial intelligence, machine learning algorithms, and their applications in modern technology. Key topics include neural networks, data processing, and automation systems.",
    )

    // Mock video recommendations
    setVideoRecommendations([
      {
        id: "1",
        title: "Introduction to Machine Learning - Complete Course",
        thumbnail: "/placeholder.svg?height=180&width=320",
        url: "https://youtube.com/watch?v=example1",
        channel: "AI Academy",
        duration: "2:45:30",
      },
      {
        id: "2",
        title: "Neural Networks Explained Simply",
        thumbnail: "/placeholder.svg?height=180&width=320",
        url: "https://youtube.com/watch?v=example2",
        channel: "Tech Simplified",
        duration: "15:42",
      },
      {
        id: "3",
        title: "Deep Learning with Python Tutorial",
        thumbnail: "/placeholder.svg?height=180&width=320",
        url: "https://youtube.com/watch?v=example3",
        channel: "Code Masters",
        duration: "1:23:15",
      },
    ])

    setIsLoading(false)
  }

  const clearDemo = () => {
    setTextInput("")
    setSummary("")
    setVideoRecommendations([])
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-800 text-white">
      {/* Header */}
      <header className="bg-black/20 backdrop-blur-lg border-b border-white/10 p-4">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Link href="/">
              <Button variant="ghost" size="sm" className="text-white hover:bg-white/10">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back
              </Button>
            </Link>
            <div className="flex items-center space-x-2">
              <Sparkles className="w-6 h-6 text-purple-400" />
              <span className="text-xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
                AI VideoRec Demo
              </span>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Button onClick={clearDemo} variant="outline" className="border-white/20 text-white hover:bg-white/10">
              Clear
            </Button>
            <Link href="/signup">
              <Button className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600">
                Sign Up for Full Access
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="container mx-auto p-6 space-y-6">
        {/* Demo Notice */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-r from-purple-500/20 to-pink-500/20 border border-purple-500/30 rounded-lg p-4"
        >
          <h2 className="text-lg font-semibold text-white mb-2">🚀 Demo Mode</h2>
          <p className="text-gray-300">
            This is a limited demo. Sign up for full access to file uploads, voice input, OCR, and more features!
          </p>
        </motion.div>

        {/* Input Section */}
        <Card className="bg-white/5 backdrop-blur-lg border-white/10">
          <CardHeader>
            <CardTitle className="text-white flex items-center space-x-2">
              <Sparkles className="w-5 h-5 text-purple-400" />
              <span>Try AI Video Recommendations</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="demo-input" className="text-white">
                Enter a topic or describe what you want to learn about
              </Label>
              <Textarea
                id="demo-input"
                placeholder="Example: I want to learn about machine learning and artificial intelligence..."
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                className="mt-2 bg-white/5 border-white/20 text-white placeholder:text-gray-400 min-h-[120px]"
              />
            </div>

            <Button
              onClick={handleSubmit}
              disabled={isLoading || !textInput.trim()}
              className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 disabled:opacity-50"
            >
              {isLoading ? (
                <div className="flex items-center space-x-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing content...</span>
                </div>
              ) : (
                <div className="flex items-center space-x-2">
                  <Send className="w-4 h-4" />
                  <span>Get Video Recommendations</span>
                </div>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Summary Section */}
        {summary && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <Card className="bg-white/5 backdrop-blur-lg border-white/10">
              <CardHeader>
                <CardTitle className="text-white flex items-center space-x-2">
                  <FileText className="w-5 h-5 text-green-400" />
                  <span>Content Summary</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-300 leading-relaxed">{summary}</p>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Video Recommendations */}
        {videoRecommendations.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <Card className="bg-white/5 backdrop-blur-lg border-white/10">
              <CardHeader>
                <CardTitle className="text-white flex items-center space-x-2">
                  <Video className="w-5 h-5 text-red-400" />
                  <span>Recommended Videos</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {videoRecommendations.map((video, index) => (
                    <motion.div
                      key={video.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, delay: index * 0.1 }}
                    >
                      <Card className="bg-white/5 backdrop-blur-lg border-white/10 hover:bg-white/10 transition-all duration-300 group">
                        <CardContent className="p-4">
                          <div className="relative mb-3">
                            <img
                              src={video.thumbnail || "/placeholder.svg"}
                              alt={video.title}
                              className="w-full h-32 object-cover rounded-lg"
                            />
                            <div className="absolute bottom-2 right-2 bg-black/80 text-white text-xs px-2 py-1 rounded">
                              {video.duration}
                            </div>
                          </div>
                          <h3 className="text-white font-semibold text-sm mb-2 line-clamp-2 group-hover:text-purple-300 transition-colors">
                            {video.title}
                          </h3>
                          <p className="text-gray-400 text-xs mb-3">{video.channel}</p>
                          <Button asChild size="sm" className="w-full bg-red-600 hover:bg-red-700">
                            <a href={video.url} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="w-3 h-3 mr-2" />
                              Watch on YouTube
                            </a>
                          </Button>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </div>
    </div>
  )
}
