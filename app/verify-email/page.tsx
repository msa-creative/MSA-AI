"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { CheckCircle, AlertCircle, Mail } from "lucide-react"
import Link from "next/link"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"

export default function VerifyEmailPage() {
  const [isLoading, setIsLoading] = useState(false)
  const [success, setSuccess] = useState("")
  const [error, setError] = useState("")
  const [email, setEmail] = useState("")
  const supabase = createClientComponentClient()

  const handleResend = async () => {
    setIsLoading(true)
    setError("")
    setSuccess("")
    if (!email) {
      setError("Please enter your email address.")
      setIsLoading(false)
      return
    }
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/login`
      }
    })
    if (error) {
      setError(error.message)
    } else {
      setSuccess("Verification email resent! Please check your inbox.")
    }
    setIsLoading(false)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-800 flex items-center justify-center p-6">
      <Card className="bg-white/10 backdrop-blur-lg border-white/20 shadow-2xl w-full max-w-md">
        <CardHeader className="text-center pb-8">
          <Mail className="w-10 h-10 text-purple-400 mx-auto mb-2" />
          <CardTitle className="text-2xl font-bold text-white mb-2">Verify Your Email</CardTitle>
          <p className="text-gray-300">
            We’ve sent a verification link to your email. Please check your inbox and click the link to activate your account.
          </p>
        </CardHeader>
        <CardContent>
          {error && (
            <Alert className="mb-4 border-red-500/50 bg-red-500/10">
              <AlertCircle className="h-4 w-4 text-red-400" />
              <AlertDescription className="text-red-300">{error}</AlertDescription>
            </Alert>
          )}
          {success && (
            <Alert className="mb-4 border-green-500/50 bg-green-500/10">
              <CheckCircle className="h-4 w-4 text-green-400" />
              <AlertDescription className="text-green-300">{success}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-4">
            <input
              type="email"
              placeholder="Enter your email to resend"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full px-3 py-2 rounded bg-white/10 border border-white/20 text-white placeholder:text-gray-400"
              disabled={isLoading}
            />
            <Button
              onClick={handleResend}
              disabled={isLoading || !email}
              className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
            >
              {isLoading ? "Resending..." : "Resend Verification Email"}
            </Button>
            <Link href="/login" className="block text-center text-purple-400 hover:text-purple-300 mt-4">
              Back to Login
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
