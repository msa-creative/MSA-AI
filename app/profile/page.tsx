"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import {
  ArrowLeft,
  Camera,
  Save,
  User,
  Calendar,
  MapPin,
  Globe,
  Shield,
  Bell,
  Palette,
  Download,
  Trash2,
  Eye,
  EyeOff,
  Sparkles,
  MessageSquare,
  Video,
  Clock,
  Upload,
} from "lucide-react"
import Link from "next/link"

interface UserStats {
  totalChats: number
  totalVideosRecommended: number
  totalFilesProcessed: number
  joinDate: string
}

interface ActivityItem {
  id: string
  type: "chat" | "upload" | "recommendation"
  title: string
  description: string
  timestamp: Date
}

export default function ProfilePage() {
  const supabase = createClientComponentClient()
  const [isEditing, setIsEditing] = useState(false)
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [profileData, setProfileData] = useState({
    name: "",
    email: "",
    bio: "",
    location: "",
    website: "",
    avatar: "/placeholder.svg",
  })
  const [userStats, setUserStats] = useState<UserStats>({
    totalChats: 0,
    totalVideosRecommended: 0,
    totalFilesProcessed: 0,
    joinDate: "",
  })
  const [recentActivity, setRecentActivity] = useState<ActivityItem[]>([])
  const [loading, setLoading] = useState(true)

  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  })

  const [preferences, setPreferences] = useState({
    emailNotifications: true,
    pushNotifications: false,
    weeklyDigest: true,
    darkMode: true,
    autoPlay: false,
  })

  const fileInputRef = useRef<HTMLInputElement>(null)

  // Fetch user profile and stats from Supabase
  useEffect(() => {
    const fetchProfile = async () => {
      setLoading(true)
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setLoading(false)
        return
      }

      // Fetch profile
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single()

      if (profile && !profileError) {
        setProfileData({
          name: profile.name || user.user_metadata?.name || "",
          email: profile.email || user.email || "",
          bio: profile.bio || "",
          location: profile.location || "",
          website: profile.website || "",
          avatar: profile.avatar_url || "/placeholder.svg",
        })
      } else {
        setProfileData((prev) => ({
          ...prev,
          name: user.user_metadata?.name || "",
          email: user.email || "",
        }))
      }

      // Fetch stats
      const { data: stats } = await supabase
        .from("user_stats")
        .select("*")
        .eq("user_id", user.id)
        .single()

      setUserStats({
        totalChats: stats?.total_chats || 0,
        totalVideosRecommended: stats?.total_videos_recommended || 0,
        totalFilesProcessed: stats?.total_files_processed || 0,
        joinDate: profile?.created_at
          ? new Date(profile.created_at).toLocaleString("default", { month: "long", year: "numeric" })
          : "",
      })

      // Fetch recent activity
      const { data: activities } = await supabase
        .from("activity")
        .select("*")
        .eq("user_id", user.id)
        .order("timestamp", { ascending: false })
        .limit(10)

      setRecentActivity(
        (activities || []).map((a: any) => ({
          id: a.id,
          type: a.type,
          title: a.title,
          description: a.description,
          timestamp: new Date(a.timestamp),
        }))
      )

      setLoading(false)
    }

    fetchProfile()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleAvatarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (e) => {
        setProfileData((prev) => ({
          ...prev,
          avatar: e.target?.result as string,
        }))
      }
      reader.readAsDataURL(file)
    }
  }

  const handleSaveProfile = async () => {
    setIsEditing(false)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    await supabase
      .from("profiles")
      .update({
        name: profileData.name,
        bio: profileData.bio,
        location: profileData.location,
        website: profileData.website,
        avatar_url: profileData.avatar,
      })
      .eq("id", user.id)
  }

  const handlePasswordChange = async () => {
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      alert("Passwords don't match")
      return
    }
    // Update password in Supabase
    await supabase.auth.updateUser({ password: passwordData.newPassword })
    setPasswordData({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    })
    // Show success message
  }

  const handleDeleteAccount = async () => {
    if (confirm("Are you sure you want to delete your account? This action cannot be undone.")) {
      // You may need to call a backend API to delete the user from Supabase
    }
  }

  const exportData = () => {
    const data = {
      profile: profileData,
      stats: userStats,
      activity: recentActivity,
      exportDate: new Date().toISOString(),
    }

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "ai-videorec-data.json"
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-900 via-black to-gray-800 text-white">
        Loading profile...
      </div>
    )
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
                Profile Settings
              </span>
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto p-6 max-w-6xl">
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Profile Overview */}
          <div className="lg:col-span-1">
            <Card className="bg-white/5 backdrop-blur-lg border-white/10">
              <CardContent className="p-6 text-center">
                <div className="relative inline-block mb-4">
                  <Avatar className="w-24 h-24">
                    <AvatarImage src={profileData.avatar || "/placeholder.svg"} />
                    <AvatarFallback className="text-2xl">
                      {profileData.name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")}
                    </AvatarFallback>
                  </Avatar>
                  {isEditing && (
                    <Button
                      onClick={() => fileInputRef.current?.click()}
                      size="sm"
                      className="absolute -bottom-2 -right-2 rounded-full w-8 h-8 p-0 bg-purple-500 hover:bg-purple-600"
                    >
                      <Camera className="w-4 h-4" />
                    </Button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarChange}
                    className="hidden"
                  />
                </div>

                <h2 className="text-xl font-bold text-white mb-2">{profileData.name}</h2>
                <p className="text-gray-400 mb-4">{profileData.email}</p>

                {profileData.bio && <p className="text-sm text-gray-300 mb-4">{profileData.bio}</p>}

                <div className="space-y-2 text-sm text-gray-400">
                  {profileData.location && (
                    <div className="flex items-center justify-center space-x-2">
                      <MapPin className="w-4 h-4" />
                      <span>{profileData.location}</span>
                    </div>
                  )}
                  {profileData.website && (
                    <div className="flex items-center justify-center space-x-2">
                      <Globe className="w-4 h-4" />
                      <a
                        href={profileData.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-purple-400 hover:text-purple-300"
                      >
                        Website
                      </a>
                    </div>
                  )}
                  <div className="flex items-center justify-center space-x-2">
                    <Calendar className="w-4 h-4" />
                    <span>Joined {userStats.joinDate}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Stats */}
            <Card className="bg-white/5 backdrop-blur-lg border-white/10 mt-6">
              <CardHeader>
                <CardTitle className="text-white flex items-center space-x-2">
                  <Sparkles className="w-5 h-5 text-purple-400" />
                  <span>Your Stats</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <MessageSquare className="w-4 h-4 text-blue-400" />
                    <span className="text-gray-300">Total Chats</span>
                  </div>
                  <Badge variant="secondary">{userStats.totalChats}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Video className="w-4 h-4 text-red-400" />
                    <span className="text-gray-300">Videos Recommended</span>
                  </div>
                  <Badge variant="secondary">{userStats.totalVideosRecommended}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Upload className="w-4 h-4 text-green-400" />
                    <span className="text-gray-300">Files Processed</span>
                  </div>
                  <Badge variant="secondary">{userStats.totalFilesProcessed}</Badge>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-2">
            <Tabs defaultValue="profile" className="space-y-6">
              <TabsList className="grid w-full grid-cols-4 bg-white/10">
                <TabsTrigger value="profile" className="data-[state=active]:bg-purple-500">
                  Profile
                </TabsTrigger>
                <TabsTrigger value="security" className="data-[state=active]:bg-purple-500">
                  Security
                </TabsTrigger>
                <TabsTrigger value="preferences" className="data-[state=active]:bg-purple-500">
                  Preferences
                </TabsTrigger>
                <TabsTrigger value="activity" className="data-[state=active]:bg-purple-500">
                  Activity
                </TabsTrigger>
              </TabsList>

              {/* Profile Tab */}
              <TabsContent value="profile">
                <Card className="bg-white/5 backdrop-blur-lg border-white/10">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="text-white flex items-center space-x-2">
                      <User className="w-5 h-5 text-purple-400" />
                      <span>Profile Information</span>
                    </CardTitle>
                    <Button
                      onClick={() => setIsEditing(!isEditing)}
                      variant={isEditing ? "outline" : "default"}
                      className={
                        isEditing ? "border-white/20 text-white hover:bg-white/10" : "bg-purple-500 hover:bg-purple-600"
                      }
                    >
                      {isEditing ? "Cancel" : "Edit Profile"}
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="name" className="text-white">
                          Full Name
                        </Label>
                        <Input
                          id="name"
                          value={profileData.name}
                          onChange={(e) => setProfileData((prev) => ({ ...prev, name: e.target.value }))}
                          disabled={!isEditing}
                          className="bg-white/5 border-white/20 text-white disabled:opacity-50"
                        />
                      </div>
                      <div>
                        <Label htmlFor="email" className="text-white">
                          Email
                        </Label>
                        <Input
                          id="email"
                          type="email"
                          value={profileData.email}
                          onChange={(e) => setProfileData((prev) => ({ ...prev, email: e.target.value }))}
                          disabled={!isEditing}
                          className="bg-white/5 border-white/20 text-white disabled:opacity-50"
                        />
                      </div>
                    </div>

                    <div>
                      <Label htmlFor="bio" className="text-white">
                        Bio
                      </Label>
                      <Textarea
                        id="bio"
                        value={profileData.bio}
                        onChange={(e) => setProfileData((prev) => ({ ...prev, bio: e.target.value }))}
                        disabled={!isEditing}
                        className="bg-white/5 border-white/20 text-white disabled:opacity-50"
                        rows={3}
                      />
                    </div>

                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="location" className="text-white">
                          Location
                        </Label>
                        <Input
                          id="location"
                          value={profileData.location}
                          onChange={(e) => setProfileData((prev) => ({ ...prev, location: e.target.value }))}
                          disabled={!isEditing}
                          className="bg-white/5 border-white/20 text-white disabled:opacity-50"
                        />
                      </div>
                      <div>
                        <Label htmlFor="website" className="text-white">
                          Website
                        </Label>
                        <Input
                          id="website"
                          value={profileData.website}
                          onChange={(e) => setProfileData((prev) => ({ ...prev, website: e.target.value }))}
                          disabled={!isEditing}
                          className="bg-white/5 border-white/20 text-white disabled:opacity-50"
                        />
                      </div>
                    </div>

                    {isEditing && (
                      <div className="flex justify-end space-x-2">
                        <Button onClick={handleSaveProfile} className="bg-green-600 hover:bg-green-700">
                          <Save className="w-4 h-4 mr-2" />
                          Save Changes
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Security Tab */}
              <TabsContent value="security">
                <div className="space-y-6">
                  <Card className="bg-white/5 backdrop-blur-lg border-white/10">
                    <CardHeader>
                      <CardTitle className="text-white flex items-center space-x-2">
                        <Shield className="w-5 h-5 text-purple-400" />
                        <span>Change Password</span>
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

                      <Button onClick={handlePasswordChange} className="bg-purple-500 hover:bg-purple-600">
                        Update Password
                      </Button>
                    </CardContent>
                  </Card>

                  <Card className="bg-white/5 backdrop-blur-lg border-white/10">
                    <CardHeader>
                      <CardTitle className="text-white text-red-400">Danger Zone</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex items-center justify-between p-4 border border-red-500/30 rounded-lg">
                        <div>
                          <h3 className="text-white font-medium">Export Data</h3>
                          <p className="text-gray-400 text-sm">Download all your data in JSON format</p>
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

                      <div className="flex items-center justify-between p-4 border border-red-500/30 rounded-lg">
                        <div>
                          <h3 className="text-red-400 font-medium">Delete Account</h3>
                          <p className="text-gray-400 text-sm">Permanently delete your account and all data</p>
                        </div>
                        <Button
                          onClick={handleDeleteAccount}
                          variant="outline"
                          className="border-red-500 text-red-400 hover:bg-red-500/10"
                        >
                          <Trash2 className="w-4 h-4 mr-2" />
                          Delete
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              {/* Preferences Tab */}
              <TabsContent value="preferences">
                <Card className="bg-white/5 backdrop-blur-lg border-white/10">
                  <CardHeader>
                    <CardTitle className="text-white flex items-center space-x-2">
                      <Palette className="w-5 h-5 text-purple-400" />
                      <span>Preferences</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div>
                      <h3 className="text-white font-medium mb-4 flex items-center space-x-2">
                        <Bell className="w-4 h-4" />
                        <span>Notifications</span>
                      </h3>
                      <div className="space-y-3">
                        {Object.entries(preferences).map(([key, value]) => (
                          <div key={key} className="flex items-center justify-between">
                            <span className="text-gray-300 capitalize">{key.replace(/([A-Z])/g, " $1").trim()}</span>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setPreferences((prev) => ({ ...prev, [key]: !value }))}
                              className={`${
                                value ? "bg-purple-500 border-purple-500 text-white" : "border-white/20 text-gray-400"
                              }`}
                            >
                              {value ? "Enabled" : "Disabled"}
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Activity Tab */}
              <TabsContent value="activity">
                <Card className="bg-white/5 backdrop-blur-lg border-white/10">
                  <CardHeader>
                    <CardTitle className="text-white flex items-center space-x-2">
                      <Clock className="w-5 h-5 text-purple-400" />
                      <span>Recent Activity</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {recentActivity.map((activity) => (
                        <div
                          key={activity.id}
                          className="flex items-start space-x-3 p-3 rounded-lg hover:bg-white/5 transition-colors"
                        >
                          <div className="flex-shrink-0">
                            {activity.type === "chat" && <MessageSquare className="w-5 h-5 text-blue-400" />}
                            {activity.type === "upload" && <Upload className="w-5 h-5 text-green-400" />}
                            {activity.type === "recommendation" && <Video className="w-5 h-5 text-red-400" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="text-white font-medium">{activity.title}</h4>
                            <p className="text-gray-400 text-sm">{activity.description}</p>
                            <span className="text-gray-500 text-xs">{activity.timestamp.toLocaleString()}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  )
}