#!/bin/bash

echo "🚀 Setting up AI Video Recommendation Tool"
echo "=========================================="

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

# Check if Python is installed
if ! command -v python3 &> /dev/null; then
    echo "❌ Python 3 is not installed. Please install Python 3.9+ first."
    exit 1
fi

echo "✅ Prerequisites check passed"

# Setup frontend
echo "📦 Installing frontend dependencies..."
npm install

# Setup backend
echo "🐍 Setting up Python backend..."
cd backend

# Create virtual environment
python3 -m venv venv

# Activate virtual environment
source venv/bin/activate

# Install Python dependencies
pip install -r requirements.txt

echo "✅ Backend setup complete"

cd ..

# Create environment files
echo "⚙️ Creating environment configuration..."

# Backend .env
cat > backend/.env << EOF
FLASK_ENV=development
SECRET_KEY=$(openssl rand -hex 32)
JWT_SECRET_KEY=$(openssl rand -hex 32)
PORT=5000
FLASK_DEBUG=1

# Add your Supabase credentials here
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key-here
EOF

# Frontend .env.local
cat > .env.local << EOF
NEXT_PUBLIC_API_URL=http://localhost:5000
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key-here
EOF

echo "✅ Environment files created"

echo ""
echo "🎉 Setup complete!"
echo ""
echo "Next steps:"
echo "1. Set up your Supabase project:"
echo "   - Go to https://supabase.com"
echo "   - Create a new project"
echo "   - Run the SQL schema from supabase/complete-schema.sql"
echo "   - Update the SUPABASE_URL and SUPABASE_ANON_KEY in both .env files"
echo ""
echo "2. Start the backend:"
echo "   cd backend"
echo "   source venv/bin/activate"
echo "   python app.py"
echo ""
echo "3. Start the frontend (in a new terminal):"
echo "   npm run dev"
echo ""
echo "4. Open http://localhost:3000 in your browser"
echo ""
echo "🔑 Your Cohere API key is already configured!"
echo "🎥 YouTube search works without API keys!"
echo "📄 OCR works in the browser with Tesseract.js!"
