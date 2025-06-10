# AI Video Recommendation Tool - Complete Setup Guide

This guide will walk you through setting up the complete AI Video Recommendation Tool with real databases and APIs.

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm
- Python 3.9+
- Git

### 1. Clone and Setup Frontend

\`\`\`bash
git clone <your-repo-url>
cd ai-video-recommendation-tool

# Install frontend dependencies
npm install

# Start development server
npm run dev
\`\`\`

### 2. Setup Backend

\`\`\`bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Install system dependencies (for OCR)
# Ubuntu/Debian:
sudo apt-get install tesseract-ocr tesseract-ocr-eng

# macOS:
brew install tesseract

# Windows: Download from https://github.com/UB-Mannheim/tesseract/wiki
\`\`\`

## 🗄️ Database Setup (Supabase)

### 1. Create Supabase Project

1. Go to [supabase.com](https://supabase.com)
2. Click "Start your project"
3. Create a new organization (if needed)
4. Create a new project
5. Wait for the project to be ready

### 2. Get Supabase Credentials

1. Go to Project Settings → API
2. Copy your Project URL
3. Copy your anon/public key

### 3. Setup Database Schema

1. Go to SQL Editor in your Supabase dashboard
2. Copy the contents of \`supabase/complete-schema.sql\`
3. Paste and run the SQL script

### 4. Configure Environment

Create \`backend/.env\`:
\`\`\`env
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_ANON_KEY=your-anon-key-here
SECRET_KEY=your-secret-key-here
JWT_SECRET_KEY=your-jwt-secret-key-here
\`\`\`

## 🎥 YouTube API Setup (Recommended)

### 1. Get YouTube Data API Key

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing
3. Enable YouTube Data API v3:
   - Go to APIs & Services → Library
   - Search "YouTube Data API v3"
   - Click and enable it
4. Create credentials:
   - Go to APIs & Services → Credentials
   - Click "Create Credentials" → API Key
   - Copy your API key

### 2. Add to Environment

Add to \`backend/.env\`:
\`\`\`env
YOUTUBE_API_KEY=your-youtube-api-key-here
\`\`\`

**Free Tier Limits:**
- 10,000 units per day
- Search costs 100 units per request
- ~100 searches per day

## 🤖 AI Summarization Setup

Choose one or more of these free AI services:

### Option 1: Cohere API (Recommended - Free Tier)

1. Go to [Cohere Dashboard](https://dashboard.cohere.ai/)
2. Sign up for free account
3. Go to API Keys section
4. Create a new API key

Add to \`backend/.env\`:
\`\`\`env
COHERE_API_KEY=your-cohere-api-key
\`\`\`

**Free Tier:**
- 100 requests per month
- Good for testing and small usage

### Option 2: Hugging Face API (Free Tier)

1. Go to [Hugging Face](https://huggingface.co/)
2. Create account and go to Settings → Access Tokens
3. Create a new token

Add to \`backend/.env\`:
\`\`\`env
HUGGINGFACE_API_KEY=your-hf-token
\`\`\`

**Free Tier:**
- Rate limited but generous
- Good for development

### Option 3: OpenAI API (Paid - Optional)

1. Go to [OpenAI Platform](https://platform.openai.com/)
2. Create account and add payment method
3. Go to API Keys and create new key

Add to \`backend/.env\`:
\`\`\`env
OPENAI_API_KEY=your-openai-key
\`\`\`

**Note:** This is a paid service (~$0.002 per request)

## 🔧 Frontend Configuration

Create \`frontend/.env.local\`:
\`\`\`env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
NEXT_PUBLIC_API_URL=http://localhost:5000
\`\`\`

## 🚀 Running the Application

### 1. Start Backend

\`\`\`bash
cd backend
source venv/bin/activate  # On Windows: venv\Scripts\activate
python app.py
\`\`\`

Backend will run on http://localhost:5000

### 2. Start Frontend

\`\`\`bash
# In a new terminal
npm run dev
\`\`\`

Frontend will run on http://localhost:3000

## 📱 Testing the Application

1. Open http://localhost:3000
2. Click "Sign Up" and create an account
3. Login with your credentials
4. Start a new chat
5. Try different input methods:
   - Type text and get recommendations
   - Upload a PDF file
   - Upload an image with text
   - Use voice input (if supported by browser)

## 🔍 Troubleshooting

### Common Issues

**1. Supabase Connection Error**
- Check your SUPABASE_URL and SUPABASE_ANON_KEY
- Ensure the database schema is properly set up
- Check network connectivity

**2. YouTube API Quota Exceeded**
- You've hit the daily limit (10,000 units)
- Wait until next day or upgrade quota
- The app will fall back to alternative search

**3. AI Summarization Not Working**
- Check your API keys are correct
- Verify you haven't exceeded free tier limits
- The app will fall back to local NLTK summarization

**4. File Upload Issues**
- Ensure Tesseract is properly installed
- Check file size limits (16MB max)
- Verify file format is supported

**5. Authentication Issues**
- Check JWT_SECRET_KEY is set
- Verify Supabase RLS policies are active
- Clear browser cookies and try again

### Debug Mode

Enable debug logging:
\`\`\`env
FLASK_ENV=development
FLASK_DEBUG=1
\`\`\`

### Health Check

Visit http://localhost:5000/health to check service status:
\`\`\`json
{
  "status": "healthy",
  "services": {
    "supabase": true,
    "youtube_api": true,
    "ai_summarizer": true
  }
}
\`\`\`

## 🌐 Deployment

### Frontend (Vercel)

1. Push code to GitHub
2. Connect repository to Vercel
3. Add environment variables in Vercel dashboard
4. Deploy

### Backend (Render)

1. Create new Web Service on Render
2. Connect GitHub repository
3. Set build command: \`pip install -r requirements.txt\`
4. Set start command: \`gunicorn --bind 0.0.0.0:$PORT app:app\`
5. Add environment variables
6. Deploy

## 💰 Cost Breakdown

**Free Tier Usage:**
- Supabase: 500MB database, 2GB bandwidth
- YouTube API: 10,000 units/day (100 searches)
- Cohere: 100 requests/month
- Hugging Face: Rate limited but free
- Vercel: Hobby plan (free)
- Render: 750 hours/month (free)

**Estimated Monthly Cost: $0** for light usage

## 📊 Monitoring

Monitor your usage:
- Supabase: Dashboard → Usage
- YouTube API: Google Cloud Console → APIs & Services → Quotas
- Cohere: Dashboard → Usage
- Hugging Face: Settings → Billing

## 🔒 Security Notes

1. Never commit API keys to version control
2. Use environment variables for all secrets
3. Enable Supabase RLS policies
4. Use HTTPS in production
5. Regularly rotate API keys
6. Monitor for unusual usage patterns

## 🆘 Support

If you encounter issues:
1. Check the troubleshooting section above
2. Review the logs for error messages
3. Verify all environment variables are set
4. Test each service individually using the health endpoint
5. Check API service status pages

## 🎯 Next Steps

Once everything is working:
1. Customize the UI to match your brand
2. Add more file format support
3. Implement user preferences
4. Add analytics and monitoring
5. Scale up API quotas as needed
6. Add more AI models for better results

Happy coding! 🚀
\`\`\`

This complete implementation provides:

## ✅ **What's Included:**

### 🗄️ **Real Database (Supabase)**
- Complete schema with RLS policies
- User authentication and profiles
- Chat history and message storage
- File upload tracking
- API usage monitoring
- User statistics and analytics

### 🎥 **Real YouTube Integration**
- YouTube Data API v3 integration
- Fallback to youtube-search-python
- Video metadata and thumbnails
- Search optimization with keywords
- Rate limiting and error handling

### 🤖 **Real AI Services**
- Cohere API for summarization (Free tier)
- Hugging Face API integration (Free tier)
- OpenAI API support (Paid)
- Local NLTK fallback
- Keyword extraction

### 🔐 **Complete Authentication**
- JWT-based authentication
- Password hashing with bcrypt
- Session management
- Rate limiting
- Password reset functionality

### 📁 **File Processing**
- PDF text extraction
- OCR for images
- Document processing
- File metadata storage

### 🛡️ **Production Ready**
- Error handling and logging
- Rate limiting
- Health checks
- Environment configuration
- Security best practices

## 🆓 **Free Services Used:**

1. **Supabase** - Free tier (500MB database)
2. **YouTube Data API** - Free tier (10,000 units/day)
3. **Cohere API** - Free tier (100 requests/month)
4. **Hugging Face** - Free tier (rate limited)
5. **Vercel** - Free hosting for frontend
6. **Render** - Free hosting for backend

Follow the setup guide to get all your API keys and start using the application with real data and AI services!
