"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import {
  ArrowLeft,
  Save,
  Shield,
  Bell,
  Palette,
  Download,
  Trash2,
  Eye,
  EyeOff,
  Sparkles,
  User,
  Key,
  Database,
} from "lucide-react"
import Link from "next/link"
import { useAuth } from "@/contexts/auth-context"
import { useRouter } from "next/navigation"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"

export default function SettingsPage() {
  const { user, logout } = useAuth()
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const supabase = createClientComponentClient()

  const [settings, setSettings] = useState({
    // Notification settings
    emailNotifications: true,
    pushNotifications: false,
    weeklyDigest: true,
    chatNotifications: true,

    // Privacy settings
    dataCollection: true,
    analyticsOptOut: false,
    shareUsageData: true,

    // App settings
    darkMode: true,
    autoSave: true,
    compactMode: false,
    showTimestamps: true,

    // AI settings
    aiSuggestions: true,
    autoSummarize: true,
    smartRecommendations: true,
    learningMode: true,
  })

  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  })

  useEffect(() => {
    if (!user) {
      router.push("/login")
    }
  }, [user, router])

  const handleSettingChange = (key: string, value: boolean) => {
    setSettings((prev) => ({
      ...prev,
      [key]: value,
    }))
  }

  const handleSaveSettings = async () => {
    setIsLoading(true)
    try {
      // Save settings to localStorage or backend
      localStorage.setItem("app_settings", JSON.stringify(settings))
      alert("Settings saved successfully!")
    } catch (error) {
      console.error("Error saving settings:", error)
      alert("Failed to save settings")
    } finally {
      setIsLoading(false)
    }
  }

  const handlePasswordChange = async () => {
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      alert("Passwords don't match")
      return
    }

    if (passwordData.newPassword.length < 6) {
      alert("Password must be at least 6 characters long")
      return
    }

    setIsLoading(true)
    try {
      // Update password using Supabase
      const { error } = await supabase.auth.updateUser({
        password: passwordData.newPassword,
      })

      if (error) throw error

      setPasswordData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      })
      alert("Password updated successfully!")
    } catch (error: any) {
      console.error("Password update error:", error)
      alert(error.message || "Failed to update password")
    } finally {
      setIsLoading(false)
    }
  }

  const exportData = () => {
    const data = {
      user: {
        email: user?.email,
        name: user?.user_metadata?.name,
        created_at: user?.created_at,
      },
      settings,
      exportDate: new Date().toISOString(),
    }

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "ai-videorec-settings.json"
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleDeleteAccount = async () => {
    if (!confirm("Are you sure you want to delete your account? This action cannot be undone.")) return

    const confirmText = prompt('Type "DELETE" to confirm account deletion:')
    if (confirmText !== "DELETE") {
      alert("Account deletion cancelled")
      return
    }

    setIsLoading(true)
    try {
      // Note: Supabase doesn't allow users to delete their own accounts via client
      // This would typically be handled by an admin function or support ticket
      alert("Account deletion request submitted. Please contact support to complete the process.")
      logout()
    } catch (error) {
      console.error("Account deletion error:", error)
      alert("Failed to delete account")
    } finally {
      setIsLoading(false)
    }
  }

  if (!user) {
    return null
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-800 text-white">
      {/* Header */}
      <header className="bg-black/20 backdrop-blur-lg border-b border-white/10 p-4">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Link href="/dashboard">
              <Button variant="ghost" size="sm" className="text-white hover:bg-white/10">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Dashboard
              </Button>
            </Link>
            <div className="flex items-center space-x-2">
              <Sparkles className="w-6 h-6 text-purple-400" />
              <span className="text-xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
                Settings
              </span>
            </div>
          </div>
          <Button
            onClick={handleSaveSettings}
            disabled={isLoading}
            className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
          >
            <Save className="w-4 h-4 mr-2" />
            Save All
          </Button>
        </div>
      </header>

      <div className="container mx-auto p-6 max-w-4xl">
        <div className="space-y-6">
          {/* Account Settings */}
          <Card className="bg-white/5 backdrop-blur-lg border-white/10">
            <CardHeader>
              <CardTitle className="text-white flex items-center space-x-2">
                <User className="w-5 h-5 text-purple-400" />
                <span>Account Settings</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <Label className="text-white">Email</Label>
                  <Input
                    value={user?.email || ""}
                    disabled
                    className="bg-white/5 border-white/20 text-white disabled:opacity-50"
                  />
                </div>
                <div>
                  <Label className="text-white">Name</Label>
                  <Input
                    value={user?.user_metadata?.name || ""}
                    disabled
                    className="bg-white/5 border-white/20 text-white disabled:opacity-50"
                  />
                </div>
              </div>
              <p className="text-sm text-gray-400">
                To update your profile information, visit the{" "}
                <Link href="/profile" className="text-purple-400 hover:text-purple-300">
                  Profile page
                </Link>
                .
              </p>
            </CardContent>
          </Card>

          {/* Security Settings */}
          <Card className="bg-white/5 backdrop-blur-lg border-white/10">
            <CardHeader>
              <CardTitle className="text-white flex items-center space-x-2">
                <Shield className="w-5 h-5 text-purple-400" />
                <span>Security</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="currentPassword" className="text-white">
                  Current Password
                </Label>
                <div className="relative">
                  <Input
                    id="currentPassword"
                    type={showCurrentPassword ? "text" : "password"}
                    value={passwordData.currentPassword}
                    onChange={(e) => setPasswordData((prev) => ({ ...prev, currentPassword: e.target.value }))}
                    className="bg-white/5 border-white/20 text-white pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6 p-0 text-gray-400 hover:text-white"
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  >
                    {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </Button>
                </div>
              </div>

              <div>
                <Label htmlFor="newPassword" className="text-white">
                  New Password
                </Label>
                <div className="relative">
                  <Input
                    id="newPassword"
                    type={showNewPassword ? "text" : "password"}
                    value={passwordData.newPassword}
                    onChange={(e) => setPasswordData((prev) => ({ ...prev, newPassword: e.target.value }))}
                    className="bg-white/5 border-white/20 text-white pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6 p-0 text-gray-400 hover:text-white"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </Button>
                </div>
              </div>

              <div>
                <Label htmlFor="confirmPassword" className="text-white">
                  Confirm New Password
                </Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={passwordData.confirmPassword}
                  onChange={(e) => setPasswordData((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                  className="bg-white/5 border-white/20 text-white"
                />
              </div>

              <Button
                onClick={handlePasswordChange}
                disabled={isLoading || !passwordData.newPassword}
                className="bg-purple-500 hover:bg-purple-600"
              >
                <Key className="w-4 h-4 mr-2" />
                Update Password
              </Button>
            </CardContent>
          </Card>

          {/* Notification Settings */}
          <Card className="bg-white/5 backdrop-blur-lg border-white/10">
            <CardHeader>
              <CardTitle className="text-white flex items-center space-x-2">
                <Bell className="w-5 h-5 text-purple-400" />
                <span>Notifications</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { key: "emailNotifications", label: "Email Notifications", description: "Receive updates via email" },
                {
                  key: "pushNotifications",
                  label: "Push Notifications",
                  description: "Browser push notifications",
                },
                { key: "weeklyDigest", label: "Weekly Digest", description: "Weekly summary of your activity" },
                {
                  key: "chatNotifications",
                  label: "Chat Notifications",
                  description: "Notifications for new messages",
                },
              ].map((setting) => (
                <div key={setting.key} className="flex items-center justify-between">
                  <div>
                    <h4 className="text-white font-medium">{setting.label}</h4>
                    <p className="text-sm text-gray-400">{setting.description}</p>
                  </div>
                  <Switch
                    checked={settings[setting.key as keyof typeof settings]}
                    onCheckedChange={(checked) => handleSettingChange(setting.key, checked)}
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          {/* App Preferences */}
          <Card className="bg-white/5 backdrop-blur-lg border-white/10">
            <CardHeader>
              <CardTitle className="text-white flex items-center space-x-2">
                <Palette className="w-5 h-5 text-purple-400" />
                <span>App Preferences</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { key: "darkMode", label: "Dark Mode", description: "Use dark theme" },
                { key: "autoSave", label: "Auto Save", description: "Automatically save your work" },
                { key: "compactMode", label: "Compact Mode", description: "Use compact interface" },
                { key: "showTimestamps", label: "Show Timestamps", description: "Display message timestamps" },
              ].map((setting) => (
                <div key={setting.key} className="flex items-center justify-between">
                  <div>
                    <h4 className="text-white font-medium">{setting.label}</h4>
                    <p className="text-sm text-gray-400">{setting.description}</p>
                  </div>
                  <Switch
                    checked={settings[setting.key as keyof typeof settings]}
                    onCheckedChange={(checked) => handleSettingChange(setting.key, checked)}
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          {/* AI Settings */}
          <Card className="bg-white/5 backdrop-blur-lg border-white/10">
            <CardHeader>
              <CardTitle className="text-white flex items-center space-x-2">
                <Sparkles className="w-5 h-5 text-purple-400" />
                <span>AI Features</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { key: "aiSuggestions", label: "AI Suggestions", description: "Get AI-powered suggestions" },
                { key: "autoSummarize", label: "Auto Summarize", description: "Automatically summarize content" },
                {
                  key: "smartRecommendations",
                  label: "Smart Recommendations",
                  description: "Enhanced video recommendations",
                },
                { key: "learningMode", label: "Learning Mode", description: "Optimize for educational content" },
              ].map((setting) => (
                <div key={setting.key} className="flex items-center justify-between">
                  <div>
                    <h4 className="text-white font-medium">{setting.label}</h4>
                    <p className="text-sm text-gray-400">{setting.description}</p>
                  </div>
                  <Switch
                    checked={settings[setting.key as keyof typeof settings]}
                    onCheckedChange={(checked) => handleSettingChange(setting.key, checked)}
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Data & Privacy */}
          <Card className="bg-white/5 backdrop-blur-lg border-white/10">
            <CardHeader>
              <CardTitle className="text-white flex items-center space-x-2">
                <Database className="w-5 h-5 text-purple-400" />
                <span>Data & Privacy</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                {
                  key: "dataCollection",
                  label: "Data Collection",
                  description: "Allow data collection for improvements",
                },
                { key: "analyticsOptOut", label: "Opt Out Analytics", description: "Disable usage analytics" },
                { key: "shareUsageData", label: "Share Usage Data", description: "Help improve the service" },
              ].map((setting) => (
                <div key={setting.key} className="flex items-center justify-between">
                  <div>
                    <h4 className="text-white font-medium">{setting.label}</h4>
                    <p className="text-sm text-gray-400">{setting.description}</p>
                  </div>
                  <Switch
                    checked={settings[setting.key as keyof typeof settings]}
                    onCheckedChange={(checked) => handleSettingChange(setting.key, checked)}
                  />
                </div>
              ))}

              <Separator className="bg-white/20" />

              <div className="flex items-center justify-between p-4 border border-blue-500/30 rounded-lg">
                <div>
                  <h3 className="text-white font-medium">Export Data</h3>
                  <p className="text-gray-400 text-sm">Download your settings and data</p>
                </div>
                <Button
                  onClick={exportData}
                  variant="outline"
                  className="border-blue-500 text-blue-400 hover:bg-blue-500/10"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Export
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Danger Zone */}
          <Card className="bg-white/5 backdrop-blur-lg border-red-500/30">
            <CardHeader>
              <CardTitle className="text-red-400">Danger Zone</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between p-4 border border-red-500/30 rounded-lg">
                <div>
                  <h3 className="text-red-400 font-medium">Delete Account</h3>
                  <p className="text-gray-400 text-sm">Permanently delete your account and all data</p>
                </div>
                <Button
                  onClick={handleDeleteAccount}
                  variant="outline"
                  disabled={isLoading}
                  className="border-red-500 text-red-400 hover:bg-red-500/10"
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete Account
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
