import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { ExternalLink } from "lucide-react"

export function YouTubeApiGuide() {
  return (
    <Alert className="mb-6 bg-amber-50 border-amber-200">
      <AlertTitle className="text-amber-800 font-medium">YouTube API Key Required</AlertTitle>
      <AlertDescription className="text-amber-700">
        <p className="mb-2">To get real YouTube video recommendations, you need to set up a YouTube Data API v3 key:</p>
        <ol className="list-decimal pl-5 mb-4 space-y-1">
          <li>
            Go to the{" "}
            <a
              href="https://console.cloud.google.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:underline"
            >
              Google Cloud Console
            </a>
          </li>
          <li>Create a new project (or select an existing one)</li>
          <li>Enable the "YouTube Data API v3" for your project</li>
          <li>Create credentials → API Key (not OAuth client ID)</li>
          <li>Copy your API key</li>
          <li>
            Add it to your environment variables as{" "}
            <code className="bg-gray-100 px-1 py-0.5 rounded">YOUTUBE_API_KEY</code>
          </li>
        </ol>
        <div className="flex space-x-2">
          <Button variant="outline" asChild>
            <a
              href="https://console.cloud.google.com/apis/library/youtube.googleapis.com"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center"
            >
              Enable API <ExternalLink className="ml-1 h-3 w-3" />
            </a>
          </Button>
          <Button variant="outline" asChild>
            <a
              href="https://console.cloud.google.com/apis/credentials"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center"
            >
              Create API Key <ExternalLink className="ml-1 h-3 w-3" />
            </a>
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  )
}
