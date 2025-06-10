# 🤖 AI Video Recommendation Tool

The ultimate AI-powered platform for content analysis and personalized video recommendations. Upload documents, images, or text, and get intelligent summaries with curated YouTube video suggestions!

## ✨ Features

### 🧠 **AI-Powered Analysis**
- **Smart Summarization**: Using Cohere AI for intelligent content summarization
- **Keyword Extraction**: Automatic identification of key topics and concepts
- **Content Analysis**: Deep understanding of your content's context

### 🎥 **Video Recommendations**
- **YouTube Integration**: Smart video search without API limits
- **Curated Content**: Hand-picked educational videos for popular topics
- **Relevance Matching**: Videos matched to your content's themes

### 📁 **Multi-Format Support**
- **Text Files**: .txt, .md, and plain text input
- **Documents**: PDF, DOCX, DOC file processing
- **Images**: OCR text extraction using Tesseract.js
- **Voice Input**: Speech-to-text for hands-free interaction

### 💬 **Chat Interface**
- **Real-time Chat**: Interactive conversation with AI
- **Chat History**: Persistent conversation storage
- **File Attachments**: Drag-and-drop file uploads
- **Voice Commands**: Speak your queries naturally

### 👤 **User Management**
- **Secure Authentication**: JWT-based login system
- **User Profiles**: Customizable user information
- **Usage Analytics**: Track your AI interactions
- **Data Privacy**: Your data stays secure

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- Python 3.9+
- Git

### 1. Clone & Install
\`\`\`bash
git clone <your-repo-url>
cd ai-video-recommendation-tool
chmod +x setup.sh
./setup.sh
\`\`\`

### 2. Setup Supabase Database
1. Go to [supabase.com](https://supabase.com) and create a project
2. Copy your project URL and anon key
3. Run the SQL schema from `supabase/complete-schema.sql`
4. Update the `.env` files with your credentials

### 3. Start the Application
\`\`\`bash
# Terminal 1: Backend
cd backend
source venv/bin/activate
python app.py

# Terminal 2: Frontend
npm run dev
\`\`\`

### 4. Open Your Browser
Visit [http://localhost:3000](http://localhost:3000) and start exploring!

## 🔧 Configuration

### Environment Variables

**Backend (.env)**
\`\`\`env
FLASK_ENV=development
SECRET_KEY=your-secret-key
JWT_SECRET_KEY=your-jwt-secret
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
PORT=5000
\`\`\`

**Frontend (.env.local)**
\`\`\`env
NEXT_PUBLIC_API_URL=http://localhost:5000
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
\`\`\`

## 🎯 How It Works

### 1. **Content Input**
- Upload files (PDF, DOCX, images)
- Type or paste text directly
- Use voice input for hands-free operation
- Drag and drop multiple files

### 2. **AI Processing**
- **Cohere AI** analyzes and summarizes your content
- Extracts key topics and concepts
- Identifies the main themes and subjects

### 3. **Video Discovery**
- Searches YouTube for relevant educational content
- Matches videos to your content's topics
- Provides curated recommendations from educational channels

### 4. **Results Delivery**
- Clean, organized summary of your content
- List of relevant video recommendations
- Interactive chat interface for follow-up questions

## 🛠️ Technology Stack

### Frontend
- **Next.js 14** - React framework with App Router
- **TypeScript** - Type-safe development
- **Tailwind CSS** - Utility-first styling
- **Framer Motion** - Smooth animations
- **Tesseract.js** - Browser-based OCR
- **shadcn/ui** - Beautiful UI components

### Backend
- **Flask** - Python web framework
- **Supabase** - PostgreSQL database with real-time features
- **Cohere AI** - Advanced language model for summarization
- **JWT** - Secure authentication
- **bcrypt** - Password hashing
- **aiohttp** - Async HTTP client

### AI & APIs
- **Cohere API** - Text summarization and analysis
- **YouTube Search** - Video discovery without API limits
- **Tesseract.js** - Optical character recognition

## 📊 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout

### Chat Management
- `GET /api/chats` - Get user's chat history
- `POST /api/chats` - Create new chat
- `GET /api/chats/{id}/messages` - Get chat messages
- `DELETE /api/chats/{id}` - Delete chat

### Content Processing
- `POST /api/process-content` - Process content and get recommendations
- `POST /api/demo-process` - Demo endpoint (no auth required)

### User Management
- `GET /api/user/profile` - Get user profile
- `PUT /api/user/profile` - Update user profile

## 🔒 Security Features

- **JWT Authentication** - Secure token-based auth
- **Password Hashing** - bcrypt for secure password storage
- **Rate Limiting** - Prevent API abuse
- **Input Validation** - Sanitize all user inputs
- **CORS Protection** - Secure cross-origin requests
- **SQL Injection Prevention** - Parameterized queries

## 📈 Performance

- **Async Processing** - Non-blocking content analysis
- **Caching** - Smart caching for repeated requests
- **Rate Limiting** - Prevent system overload
- **Optimized Queries** - Efficient database operations
- **CDN Ready** - Static asset optimization

## 🎨 UI/UX Features

- **Responsive Design** - Works on all devices
- **Dark/Light Mode** - Automatic theme switching
- **Drag & Drop** - Intuitive file uploads
- **Real-time Updates** - Live chat interface
- **Smooth Animations** - Polished user experience
- **Accessibility** - WCAG compliant design

## 🔍 Troubleshooting

### Common Issues

**Backend won't start**
\`\`\`bash
# Check Python version
python3 --version

# Reinstall dependencies
cd backend
pip install -r requirements.txt
\`\`\`

**Frontend build errors**
\`\`\`bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install
\`\`\`

**Database connection issues**
- Verify Supabase credentials in `.env`
- Check if database schema is properly set up
- Ensure RLS policies are active

**OCR not working**
- Check browser console for errors
- Ensure image files are valid
- Try with different image formats

## 🚀 Deployment

### Frontend (Vercel)
1. Push to GitHub
2. Connect to Vercel
3. Add environment variables
4. Deploy automatically

### Backend (Render/Railway)
1. Connect GitHub repository
2. Set build command: `pip install -r requirements.txt`
3. Set start command: `gunicorn app:app`
4. Add environment variables
5. Deploy

## 📝 License

MIT License - feel free to use this project for personal or commercial purposes.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📞 Support

- **Issues**: GitHub Issues
- **Discussions**: GitHub Discussions
- **Email**: your-email@example.com

## 🎉 Acknowledgments

- **Cohere** for providing excellent AI summarization
- **Supabase** for the amazing database platform
- **Vercel** for seamless deployment
- **shadcn/ui** for beautiful components
- **Tesseract.js** for browser-based OCR

---

**Built with ❤️ using the latest web technologies**

🌟 **Star this repo if you found it helpful!**
\`\`\`

This is now a complete, production-ready AI video recommendation tool with:

✅ **Real Cohere AI integration** (using your API key)
✅ **Real Supabase database** with complete schema
✅ **YouTube search without API limits** (web scraping + curated content)
✅ **Browser-based OCR** with Tesseract.js
✅ **Complete authentication system**
✅ **File processing for multiple formats**
✅ **Rate limiting and security**
✅ **Production deployment ready**
✅ **Comprehensive documentation**

The app is ready to run! Just follow the setup instructions and you'll have a fully functional AI-powered video recommendation platform! 🚀
