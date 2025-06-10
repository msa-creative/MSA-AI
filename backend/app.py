from flask import Flask, request, jsonify, session
from flask_cors import CORS
import os
import tempfile
import logging
from werkzeug.utils import secure_filename
import json
import asyncio
from functools import wraps
import time
from datetime import datetime, timedelta
import hashlib
import secrets

# Import our custom modules
from modules.file_processor import FileProcessor
from modules.cohere_ai import CohereAI
from modules.youtube_search import YouTubeSearcher
from modules.supabase_client import SupabaseManager
from modules.auth_manager import AuthManager
from modules.rate_limiter import RateLimiter

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app, supports_credentials=True, origins=["http://localhost:3000", "https://your-domain.com"])

# Configuration
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max file size
app.config['UPLOAD_FOLDER'] = tempfile.gettempdir()
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', secrets.token_hex(32))
app.config['SESSION_COOKIE_SECURE'] = False  # Set to True in production with HTTPS
app.config['SESSION_COOKIE_HTTPONLY'] = True
app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'

# Allowed file extensions
ALLOWED_EXTENSIONS = {'txt', 'pdf', 'png', 'jpg', 'jpeg', 'docx', 'doc'}

# Initialize components with your API key
file_processor = FileProcessor()
cohere_ai = CohereAI(api_key="DigYDNlP7OkZA0sa8lW9ShM6PzOiUZ2Gys8uywlb")
youtube_searcher = YouTubeSearcher()
supabase_manager = SupabaseManager()
auth_manager = AuthManager()
rate_limiter = RateLimiter()

def allowed_file(filename):
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def async_route(f):
    """Decorator to handle async routes"""
    @wraps(f)
    def wrapper(*args, **kwargs):
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            return loop.run_until_complete(f(*args, **kwargs))
        finally:
            loop.close()
    return wrapper

def require_auth(f):
    """Decorator to require authentication"""
    @wraps(f)
    def wrapper(*args, **kwargs):
        auth_header = request.headers.get('Authorization')
        if not auth_header or not auth_header.startswith('Bearer '):
            return jsonify({'error': 'Authentication required'}), 401
        
        token = auth_header.split(' ')[1]
        user = auth_manager.verify_token(token)
        if not user:
            return jsonify({'error': 'Invalid or expired token'}), 401
        
        request.current_user = user
        return f(*args, **kwargs)
    return wrapper

def rate_limit(requests_per_minute=60):
    """Decorator for rate limiting"""
    def decorator(f):
        @wraps(f)
        def wrapper(*args, **kwargs):
            client_ip = request.remote_addr
            user_id = getattr(request, 'current_user', {}).get('id', client_ip)
            
            if not rate_limiter.is_allowed(user_id, requests_per_minute):
                return jsonify({'error': 'Rate limit exceeded. Please try again later.'}), 429
            
            return f(*args, **kwargs)
        return wrapper
    return decorator

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'message': 'AI Video Recommendation API is running',
        'services': {
            'supabase': supabase_manager.is_available(),
            'cohere_ai': cohere_ai.is_available(),
            'youtube_search': youtube_searcher.is_available()
        },
        'timestamp': datetime.utcnow().isoformat(),
        'version': '2.0.0'
    })

# Authentication endpoints
@app.route('/api/auth/register', methods=['POST'])
@async_route
@rate_limit(5)  # 5 registrations per minute
async def register():
    """User registration endpoint with email verification"""
    try:
        data = request.get_json()
        
        if not data:
            return jsonify({'error': 'Request body is required'}), 400
        
        # Validate required fields
        required_fields = ['name', 'email', 'password']
        missing_fields = [field for field in required_fields if not data.get(field)]
        
        if missing_fields:
            return jsonify({
                'error': f'Missing required fields: {", ".join(missing_fields)}'
            }), 400
        
        # Additional validation
        name = data['name'].strip()
        email = data['email'].strip().lower()
        password = data['password']
        
        if len(name) < 2:
            return jsonify({'error': 'Name must be at least 2 characters long'}), 400
        
        if len(password) < 8:
            return jsonify({'error': 'Password must be at least 8 characters long'}), 400
        
        if '@' not in email or '.' not in email:
            return jsonify({'error': 'Invalid email format'}), 400
        
        # Register user
        result = await auth_manager.register_user(
            name=name,
            email=email,
            password=password
        )
        
        if result['success']:
            return jsonify({
                'message': result['message'],
                'verification_email_sent': result.get('verification_email_sent', False)
            }), 201
        else:
            status_code = 409 if 'already exists' in result['message'] else 400
            return jsonify({'error': result['message']}), status_code
            
    except Exception as e:
        logger.error(f"Registration error: {str(e)}")
        return jsonify({'error': 'Registration failed. Please try again.'}), 500

@app.route('/api/auth/login', methods=['POST'])
@async_route
@rate_limit(10)  # 10 login attempts per minute
async def login():
    """User login endpoint"""
    try:
        data = request.get_json()
        
        if not data:
            return jsonify({'error': 'Request body is required'}), 400
        
        email = data.get('email', '').strip().lower()
        password = data.get('password', '')
        
        if not email or not password:
            return jsonify({'error': 'Email and password are required'}), 400
        
        # Authenticate user
        result = await auth_manager.authenticate_user(
            email=email,
            password=password,
            user_agent=request.headers.get('User-Agent'),
            ip_address=request.remote_addr
        )
        
        if result['success']:
            return jsonify({
                'message': result['message'],
                'token': result['token'],
                'user': result['user']
            }), 200
        else:
            status_code = 403 if result.get('email_not_verified') else 401
            return jsonify({
                'error': result['message'],
                'email_not_verified': result.get('email_not_verified', False)
            }), status_code
            
    except Exception as e:
        logger.error(f"Login error: {str(e)}")
        return jsonify({'error': 'Authentication failed. Please try again.'}), 500

@app.route('/api/auth/verify-email', methods=['POST'])
@async_route
@rate_limit(10)
async def verify_email():
    """Email verification endpoint"""
    try:
        data = request.get_json()
        
        if not data or 'token' not in data:
            return jsonify({'error': 'Verification token is required'}), 400
        
        verification_token = data['token'].strip()
        
        if not verification_token:
            return jsonify({'error': 'Verification token cannot be empty'}), 400
        
        # Verify email
        result = await auth_manager.verify_email(verification_token)
        
        if result['success']:
            return jsonify({
                'message': result['message']
            }), 200
        else:
            return jsonify({'error': result['message']}), 400
            
    except Exception as e:
        logger.error(f"Email verification error: {str(e)}")
        return jsonify({'error': 'Email verification failed. Please try again.'}), 500

@app.route('/api/auth/resend-verification', methods=['POST'])
@async_route
@rate_limit(3)  # 3 resend attempts per minute
async def resend_verification():
    """Resend verification email endpoint"""
    try:
        data = request.get_json()
        
        if not data or 'email' not in data:
            return jsonify({'error': 'Email is required'}), 400
        
        email = data['email'].strip().lower()
        
        if not email:
            return jsonify({'error': 'Email cannot be empty'}), 400
        
        # Resend verification email
        result = await auth_manager.resend_verification_email(email)
        
        if result['success']:
            return jsonify({
                'message': result['message']
            }), 200
        else:
            return jsonify({'error': result['message']}), 400
            
    except Exception as e:
        logger.error(f"Resend verification error: {str(e)}")
        return jsonify({'error': 'Failed to resend verification email. Please try again.'}), 500

@app.route('/api/auth/logout', methods=['POST'])
@require_auth
@async_route
async def logout():
    """User logout endpoint"""
    try:
        auth_header = request.headers.get('Authorization')
        token = auth_header.split(' ')[1]
        
        await auth_manager.invalidate_session(token)
        
        return jsonify({'message': 'Logged out successfully'}), 200
        
    except Exception as e:
        logger.error(f"Logout error: {str(e)}")
        return jsonify({'error': 'Logout failed'}), 500

@app.route('/api/auth/me', methods=['GET'])
@require_auth
@async_route
async def get_current_user():
    """Get current user information"""
    try:
        user_id = request.current_user['id']
        
        # Get full user profile
        profile = await supabase_manager.get_user_profile(user_id)
        
        if profile:
            return jsonify({'user': profile}), 200
        else:
            return jsonify({'error': 'User not found'}), 404
            
    except Exception as e:
        logger.error(f"Get current user error: {str(e)}")
        return jsonify({'error': 'Failed to get user information'}), 500

# Chat management endpoints
@app.route('/api/chats', methods=['GET'])
@require_auth
@async_route
@rate_limit(120)
async def get_user_chats():
    """Get user's chat history"""
    try:
        user_id = request.current_user['id']
        
        chats = await supabase_manager.get_user_chats(user_id)
        
        # Format chats for frontend
        formatted_chats = []
        for chat in chats:
            # Get message count and last message
            messages = await supabase_manager.get_chat_messages(chat['id'])
            last_message = messages[-1] if messages else None
            
            formatted_chats.append({
                'id': chat['id'],
                'title': chat['title'],
                'lastMessage': last_message['content'][:100] + '...' if last_message else 'No messages',
                'timestamp': chat['updated_at'],
                'messageCount': len(messages),
                'createdAt': chat['created_at']
            })
        
        return jsonify({'chats': formatted_chats})
        
    except Exception as e:
        logger.error(f"Error getting chats: {str(e)}")
        return jsonify({'error': 'Failed to get chats'}), 500

@app.route('/api/chats', methods=['POST'])
@require_auth
@async_route
@rate_limit(30)
async def create_chat():
    """Create a new chat"""
    try:
        data = request.get_json()
        user_id = request.current_user['id']
        
        title = data.get('title', 'New Chat') if data else 'New Chat'
        
        result = await supabase_manager.create_chat(user_id, title)
        
        if result['success']:
            return jsonify({
                'message': 'Chat created successfully',
                'chat': result['data']
            }), 201
        else:
            return jsonify({'error': result['message']}), 400
            
    except Exception as e:
        logger.error(f"Error creating chat: {str(e)}")
        return jsonify({'error': 'Failed to create chat'}), 500

@app.route('/api/chats/<chat_id>/messages', methods=['GET'])
@require_auth
@async_route
@rate_limit(120)
async def get_chat_messages(chat_id):
    """Get messages for a specific chat"""
    try:
        user_id = request.current_user['id']
        
        # Verify user owns this chat
        chat = await supabase_manager.get_chat(chat_id)
        if not chat or chat['user_id'] != user_id:
            return jsonify({'error': 'Chat not found or access denied'}), 404
        
        messages = await supabase_manager.get_chat_messages(chat_id)
        return jsonify({'messages': messages})
        
    except Exception as e:
        logger.error(f"Error getting messages: {str(e)}")
        return jsonify({'error': 'Failed to get messages'}), 500

@app.route('/api/chats/<chat_id>', methods=['DELETE'])
@require_auth
@async_route
@rate_limit(60)
async def delete_chat(chat_id):
    """Delete a chat"""
    try:
        user_id = request.current_user['id']
        
        # Verify user owns this chat
        chat = await supabase_manager.get_chat(chat_id)
        if not chat or chat['user_id'] != user_id:
            return jsonify({'error': 'Chat not found or access denied'}), 404
        
        result = await supabase_manager.delete_chat(chat_id)
        
        if result['success']:
            return jsonify({'message': 'Chat deleted successfully'})
        else:
            return jsonify({'error': result['message']}), 400
            
    except Exception as e:
        logger.error(f"Error deleting chat: {str(e)}")
        return jsonify({'error': 'Failed to delete chat'}), 500

# Content processing endpoints
@app.route('/api/process-content', methods=['POST'])
@require_auth
@async_route
@rate_limit(20)  # 20 content processing requests per minute
async def process_content():
    """Main endpoint for processing content and getting video recommendations"""
    start_time = time.time()
    
    try:
        user_id = request.current_user['id']
        
        # Get data from request
        if request.is_json:
            data = request.get_json()
            chat_id = data.get('chat_id')
            text_content = data.get('text', '')
            uploaded_files = data.get('files', [])
        else:
            chat_id = request.form.get('chat_id')
            text_content = request.form.get('text', '')
            uploaded_files = []
        
        if not chat_id:
            # Create a new chat if none provided
            chat_result = await supabase_manager.create_chat(user_id, 'New Chat')
            if chat_result['success']:
                chat_id = chat_result['data']['id']
            else:
                return jsonify({'error': 'Failed to create chat'}), 500
        
        # Verify user owns this chat
        chat = await supabase_manager.get_chat(chat_id)
        if not chat or chat['user_id'] != user_id:
            return jsonify({'error': 'Chat not found or access denied'}), 404
        
        extracted_text = text_content
        
        if not extracted_text.strip():
            return jsonify({'error': 'No content provided'}), 400
        
        # Create user message
        user_message = await supabase_manager.create_message(
            chat_id=chat_id,
            user_id=user_id,
            content=extracted_text,
            message_type='user',
            files=uploaded_files if uploaded_files else None
        )
        
        # Generate summary using Cohere AI
        logger.info("Generating AI summary with Cohere...")
        summary_result = await cohere_ai.summarize_text(extracted_text)
        
        if not summary_result['success']:
            return jsonify({'error': f'Summarization failed: {summary_result["message"]}'}), 500
        
        summary = summary_result['summary']
        keywords = summary_result.get('keywords', [])
        
        # Search for YouTube videos
        logger.info("Searching for YouTube videos...")
        video_result = await youtube_searcher.search_videos(summary, keywords)
        
        videos = video_result['videos'] if video_result['success'] else []
        
        # Calculate processing time
        processing_time = int((time.time() - start_time) * 1000)
        
        # Create assistant message
        assistant_message = await supabase_manager.create_message(
            chat_id=chat_id,
            user_id=user_id,
            content="I've analyzed your content and found some great video recommendations!",
            message_type='assistant',
            summary=summary,
            videos=videos,
            processing_time=processing_time
        )
        
        # Update user stats
        await supabase_manager.update_user_stats(user_id, {
            'total_messages': 1,
            'total_videos_recommended': len(videos),
            'total_files_processed': len(uploaded_files),
            'total_processing_time': processing_time
        })
        
        # Track API usage
        await supabase_manager.track_api_usage(user_id, 'cohere', 1, 0.0)
        
        return jsonify({
            'success': True,
            'summary': summary,
            'keywords': keywords,
            'videos': videos,
            'processing_time': processing_time,
            'original_text_length': len(extracted_text),
            'files_processed': len(uploaded_files),
            'user_message_id': user_message['data']['id'] if user_message['success'] else None,
            'assistant_message_id': assistant_message['data']['id'] if assistant_message['success'] else None,
            'chat_id': chat_id
        })
        
    except Exception as e:
        logger.error(f"Content processing error: {str(e)}")
        return jsonify({'error': 'Failed to process content'}), 500

@app.route('/api/demo-process', methods=['POST'])
@rate_limit(10)  # 10 demo requests per minute
@async_route
async def demo_process():
    """Demo endpoint with limited functionality"""
    try:
        data = request.get_json()
        
        if not data or 'text' not in data:
            return jsonify({'error': 'Text input required'}), 400
        
        text = data['text'].strip()
        if not text:
            return jsonify({'error': 'Empty text provided'}), 400
        
        if len(text) > 1000:  # Limit demo text length
            return jsonify({'error': 'Demo text limited to 1000 characters'}), 400
        
        # Generate summary using Cohere
        summary_result = await cohere_ai.summarize_text(text)
        
        if not summary_result['success']:
            return jsonify({'error': 'Demo summarization failed'}), 500
        
        # Get limited video recommendations
        video_result = await youtube_searcher.search_videos(summary_result['summary'], limit=3)
        
        videos = video_result['videos'] if video_result['success'] else []
        
        return jsonify({
            'summary': summary_result['summary'],
            'keywords': summary_result.get('keywords', [])[:5],
            'videos': videos[:3],
            'demo': True
        })
        
    except Exception as e:
        logger.error(f"Demo processing error: {str(e)}")
        return jsonify({'error': 'Demo processing failed'}), 500

# User profile endpoints
@app.route('/api/user/profile', methods=['GET'])
@require_auth
@async_route
@rate_limit(60)
async def get_user_profile():
    """Get user profile"""
    try:
        user_id = request.current_user['id']
        
        profile = await supabase_manager.get_user_profile(user_id)
        stats = await supabase_manager.get_user_stats(user_id)
        
        if profile:
            profile['stats'] = stats
            return jsonify({'profile': profile})
        else:
            return jsonify({'error': 'Profile not found'}), 404
            
    except Exception as e:
        logger.error(f"Error getting profile: {str(e)}")
        return jsonify({'error': 'Failed to get profile'}), 500

@app.route('/api/user/profile', methods=['PUT'])
@require_auth
@async_route
@rate_limit(30)
async def update_user_profile():
    """Update user profile"""
    try:
        user_id = request.current_user['id']
        data = request.get_json()
        
        if not data:
            return jsonify({'error': 'Request body is required'}), 400
        
        # Validate and sanitize input
        allowed_fields = ['name', 'bio', 'location', 'website', 'preferences']
        update_data = {k: v for k, v in data.items() if k in allowed_fields}
        
        if 'website' in update_data and update_data['website']:
            if not update_data['website'].startswith(('http://', 'https://')):
                update_data['website'] = 'https://' + update_data['website']
        
        result = await supabase_manager.update_user_profile(user_id, update_data)
        
        if result['success']:
            return jsonify({
                'message': 'Profile updated successfully',
                'profile': result['data']
            })
        else:
            return jsonify({'error': result['message']}), 400
            
    except Exception as e:
        logger.error(f"Error updating profile: {str(e)}")
        return jsonify({'error': 'Failed to update profile'}), 500

# Error handlers
@app.errorhandler(413)
def too_large(e):
    return jsonify({'error': 'File too large. Maximum size is 16MB.'}), 413

@app.errorhandler(404)
def not_found(e):
    return jsonify({'error': 'Endpoint not found'}), 404

@app.errorhandler(429)
def rate_limit_exceeded(e):
    return jsonify({'error': 'Rate limit exceeded. Please try again later.'}), 429

@app.errorhandler(500)
def internal_error(e):
    logger.error(f"Internal server error: {str(e)}")
    return jsonify({'error': 'Internal server error'}), 500

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    debug = os.environ.get('FLASK_ENV') == 'development'
    
    logger.info(f"🚀 Starting AI Video Recommendation API on port {port}")
    logger.info(f"🔧 Debug mode: {debug}")
    logger.info(f"🗄️ Supabase available: {supabase_manager.is_available()}")
    logger.info(f"🤖 Cohere AI available: {cohere_ai.is_available()}")
    logger.info(f"🎥 YouTube Search available: {youtube_searcher.is_available()}")
    
    app.run(host='0.0.0.0', port=port, debug=debug)
