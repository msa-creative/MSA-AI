import os
import logging
from supabase import create_client, Client
from typing import Dict, List, Optional, Any
import json
from datetime import datetime, timedelta
import secrets
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

logger = logging.getLogger(__name__)

class SupabaseManager:
    """Enhanced Supabase database operations manager with email verification"""
    
    def __init__(self):
        self.supabase_url = os.environ.get('SUPABASE_URL')
        self.supabase_key = os.environ.get('SUPABASE_ANON_KEY')
        
        # Email configuration
        self.smtp_server = os.environ.get('SMTP_SERVER', 'smtp.gmail.com')
        self.smtp_port = int(os.environ.get('SMTP_PORT', '587'))
        self.smtp_username = os.environ.get('SMTP_USERNAME')
        self.smtp_password = os.environ.get('SMTP_PASSWORD')
        self.from_email = os.environ.get('FROM_EMAIL', self.smtp_username)
        
        if not self.supabase_url or not self.supabase_key:
            logger.warning("Supabase credentials not found. Database operations will fail.")
            self.client = None
        else:
            try:
                self.client: Client = create_client(self.supabase_url, self.supabase_key)
                logger.info("Supabase client initialized successfully")
            except Exception as e:
                logger.error(f"Failed to initialize Supabase client: {str(e)}")
                self.client = None
    
    def is_available(self) -> bool:
        """Check if Supabase is available"""
        return self.client is not None
    
    async def send_verification_email(self, email: str, verification_token: str) -> bool:
        """Send email verification"""
        try:
            if not all([self.smtp_username, self.smtp_password]):
                logger.warning("Email credentials not configured, skipping email verification")
                return True  # Skip email verification if not configured
            
            # Create verification link
            base_url = os.environ.get('FRONTEND_URL', 'http://localhost:3000')
            verification_link = f"{base_url}/verify-email?token={verification_token}"
            
            # Create email content
            subject = "Verify Your AI VideoRec Account"
            html_body = f"""
            <html>
                <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                    <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 20px; text-align: center;">
                        <h1 style="color: white; margin: 0;">AI VideoRec</h1>
                    </div>
                    <div style="padding: 30px; background-color: #f9f9f9;">
                        <h2 style="color: #333;">Welcome to AI VideoRec!</h2>
                        <p style="color: #666; line-height: 1.6;">
                            Thank you for signing up! Please verify your email address by clicking the button below:
                        </p>
                        <div style="text-align: center; margin: 30px 0;">
                            <a href="{verification_link}" 
                               style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
                                      color: white; 
                                      padding: 12px 30px; 
                                      text-decoration: none; 
                                      border-radius: 5px; 
                                      display: inline-block;">
                                Verify Email Address
                            </a>
                        </div>
                        <p style="color: #666; font-size: 14px;">
                            If the button doesn't work, copy and paste this link into your browser:<br>
                            <a href="{verification_link}" style="color: #667eea;">{verification_link}</a>
                        </p>
                        <p style="color: #666; font-size: 14px;">
                            This verification link will expire in 24 hours.
                        </p>
                    </div>
                    <div style="background-color: #333; color: white; padding: 20px; text-align: center; font-size: 14px;">
                        <p>© 2024 AI VideoRec. All rights reserved.</p>
                    </div>
                </body>
            </html>
            """
            
            # Create message
            msg = MIMEMultipart('alternative')
            msg['Subject'] = subject
            msg['From'] = self.from_email
            msg['To'] = email
            
            # Add HTML part
            html_part = MIMEText(html_body, 'html')
            msg.attach(html_part)
            
            # Send email
            with smtplib.SMTP(self.smtp_server, self.smtp_port) as server:
                server.starttls()
                server.login(self.smtp_username, self.smtp_password)
                server.send_message(msg)
            
            logger.info(f"Verification email sent to {email}")
            return True
            
        except Exception as e:
            logger.error(f"Failed to send verification email: {str(e)}")
            return False
    
    # User Management with Email Verification
    async def create_user_profile(self, email: str, name: str, password_hash: str) -> Dict:
        """Create a new user profile with email verification"""
        if not self.is_available():
            return {'success': False, 'message': 'Database not available'}
        
        try:
            # Generate verification token
            verification_token = secrets.token_urlsafe(32)
            expires_at = datetime.utcnow() + timedelta(hours=24)
            
            # Create user profile
            user_result = self.client.table('users').insert({
                'email': email,
                'name': name,
                'password_hash': password_hash,
                'is_verified': False,
                'verification_token': verification_token,
                'verification_expires_at': expires_at.isoformat()
            }).execute()
            
            if user_result.data:
                user_id = user_result.data[0]['id']
                
                # Initialize user stats
                stats_result = self.client.table('user_stats').insert({
                    'user_id': user_id,
                    'total_chats': 0,
                    'total_messages': 0,
                    'total_videos_recommended': 0,
                    'total_files_processed': 0,
                    'total_processing_time': 0
                }).execute()
                
                # Send verification email
                email_sent = await self.send_verification_email(email, verification_token)
                
                return {
                    'success': True, 
                    'data': user_result.data[0],
                    'verification_email_sent': email_sent,
                    'message': 'User created successfully. Please check your email to verify your account.'
                }
            else:
                return {'success': False, 'message': 'Failed to create user'}
                
        except Exception as e:
            logger.error(f"Error creating user profile: {str(e)}")
            if 'duplicate key' in str(e).lower() or 'unique constraint' in str(e).lower():
                return {'success': False, 'message': 'An account with this email already exists'}
            return {'success': False, 'message': 'Failed to create user account'}
    
    async def verify_email(self, verification_token: str) -> Dict:
        """Verify user email with token"""
        if not self.is_available():
            return {'success': False, 'message': 'Database not available'}
        
        try:
            # Find user with verification token
            result = self.client.table('users').select('*').eq('verification_token', verification_token).execute()
            
            if not result.data:
                return {'success': False, 'message': 'Invalid verification token'}
            
            user = result.data[0]
            
            # Check if token is expired
            expires_at = datetime.fromisoformat(user['verification_expires_at'].replace('Z', '+00:00'))
            if datetime.utcnow() > expires_at.replace(tzinfo=None):
                return {'success': False, 'message': 'Verification token has expired'}
            
            # Check if already verified
            if user['is_verified']:
                return {'success': False, 'message': 'Email is already verified'}
            
            # Update user as verified
            update_result = self.client.table('users').update({
                'is_verified': True,
                'verification_token': None,
                'verification_expires_at': None,
                'verified_at': datetime.utcnow().isoformat()
            }).eq('id', user['id']).execute()
            
            if update_result.data:
                return {
                    'success': True,
                    'message': 'Email verified successfully! You can now log in.',
                    'user': update_result.data[0]
                }
            else:
                return {'success': False, 'message': 'Failed to verify email'}
                
        except Exception as e:
            logger.error(f"Error verifying email: {str(e)}")
            return {'success': False, 'message': 'Email verification failed'}
    
    async def resend_verification_email(self, email: str) -> Dict:
        """Resend verification email"""
        if not self.is_available():
            return {'success': False, 'message': 'Database not available'}
        
        try:
            # Find user by email
            result = self.client.table('users').select('*').eq('email', email).execute()
            
            if not result.data:
                return {'success': False, 'message': 'User not found'}
            
            user = result.data[0]
            
            if user['is_verified']:
                return {'success': False, 'message': 'Email is already verified'}
            
            # Generate new verification token
            verification_token = secrets.token_urlsafe(32)
            expires_at = datetime.utcnow() + timedelta(hours=24)
            
            # Update user with new token
            update_result = self.client.table('users').update({
                'verification_token': verification_token,
                'verification_expires_at': expires_at.isoformat()
            }).eq('id', user['id']).execute()
            
            if update_result.data:
                # Send verification email
                email_sent = await self.send_verification_email(email, verification_token)
                
                return {
                    'success': True,
                    'message': 'Verification email sent successfully',
                    'email_sent': email_sent
                }
            else:
                return {'success': False, 'message': 'Failed to update verification token'}
                
        except Exception as e:
            logger.error(f"Error resending verification email: {str(e)}")
            return {'success': False, 'message': 'Failed to resend verification email'}
    
    async def get_user_by_email(self, email: str) -> Optional[Dict]:
        """Get user by email"""
        if not self.is_available():
            return None
        
        try:
            result = self.client.table('users').select('*').eq('email', email).execute()
            return result.data[0] if result.data else None
        except Exception as e:
            logger.error(f"Error getting user by email: {str(e)}")
            return None
    
    async def get_user_profile(self, user_id: str) -> Optional[Dict]:
        """Get user profile by ID"""
        if not self.is_available():
            return None
        
        try:
            result = self.client.table('users').select('*').eq('id', user_id).execute()
            if result.data:
                user = result.data[0]
                # Remove sensitive data from response
                user.pop('password_hash', None)
                user.pop('verification_token', None)
                return user
            return None
        except Exception as e:
            logger.error(f"Error getting user profile: {str(e)}")
            return None
    
    async def update_user_profile(self, user_id: str, updates: Dict) -> Dict:
        """Update user profile"""
        if not self.is_available():
            return {'success': False, 'message': 'Database not available'}
        
        try:
            updates['updated_at'] = datetime.utcnow().isoformat()
            result = self.client.table('users').update(updates).eq('id', user_id).execute()
            
            if result.data:
                user = result.data[0]
                user.pop('password_hash', None)
                user.pop('verification_token', None)
                return {'success': True, 'data': user}
            else:
                return {'success': False, 'message': 'User not found'}
                
        except Exception as e:
            logger.error(f"Error updating user profile: {str(e)}")
            return {'success': False, 'message': str(e)}
    
    # Session Management
    async def create_session(self, user_id: str, token_hash: str, expires_at: datetime,
                           user_agent: str = None, ip_address: str = None) -> Dict:
        """Create a new user session"""
        if not self.is_available():
            return {'success': False, 'message': 'Database not available'}
        
        try:
            session_data = {
                'user_id': user_id,
                'token_hash': token_hash,
                'expires_at': expires_at.isoformat(),
                'user_agent': user_agent,
                'ip_address': ip_address
            }
            
            result = self.client.table('user_sessions').insert(session_data).execute()
            return {'success': True, 'data': result.data[0] if result.data else None}
            
        except Exception as e:
            logger.error(f"Error creating session: {str(e)}")
            return {'success': False, 'message': str(e)}
    
    async def invalidate_session(self, token_hash: str) -> Dict:
        """Invalidate a session"""
        if not self.is_available():
            return {'success': False, 'message': 'Database not available'}
        
        try:
            result = self.client.table('user_sessions').update({
                'is_active': False
            }).eq('token_hash', token_hash).execute()
            
            return {'success': True}
            
        except Exception as e:
            logger.error(f"Error invalidating session: {str(e)}")
            return {'success': False, 'message': str(e)}
    
    async def cleanup_expired_sessions(self) -> Dict:
        """Clean up expired sessions"""
        if not self.is_available():
            return {'success': False, 'message': 'Database not available'}
        
        try:
            current_time = datetime.utcnow().isoformat()
            result = self.client.table('user_sessions').delete().lt('expires_at', current_time).execute()
            
            return {'success': True}
            
        except Exception as e:
            logger.error(f"Error cleaning up sessions: {str(e)}")
            return {'success': False, 'message': str(e)}
    
    # Chat Management
    async def create_chat(self, user_id: str, title: str) -> Dict:
        """Create a new chat"""
        if not self.is_available():
            return {'success': False, 'message': 'Database not available'}
        
        try:
            result = self.client.table('chats').insert({
                'user_id': user_id,
                'title': title
            }).execute()
            
            if result.data:
                # Update user stats
                await self.increment_user_stat(user_id, 'total_chats', 1)
                return {'success': True, 'data': result.data[0]}
            else:
                return {'success': False, 'message': 'Failed to create chat'}
                
        except Exception as e:
            logger.error(f"Error creating chat: {str(e)}")
            return {'success': False, 'message': str(e)}
    
    async def get_chat(self, chat_id: str) -> Optional[Dict]:
        """Get a specific chat"""
        if not self.is_available():
            return None
        
        try:
            result = self.client.table('chats').select('*').eq('id', chat_id).execute()
            return result.data[0] if result.data else None
        except Exception as e:
            logger.error(f"Error getting chat: {str(e)}")
            return None
    
    async def get_user_chats(self, user_id: str, limit: int = 50) -> List[Dict]:
        """Get all chats for a user"""
        if not self.is_available():
            return []
        
        try:
            result = self.client.table('chats').select('*').eq('user_id', user_id).order('updated_at', desc=True).limit(limit).execute()
            return result.data or []
        except Exception as e:
            logger.error(f"Error getting user chats: {str(e)}")
            return []
    
    async def update_chat(self, chat_id: str, updates: Dict) -> Dict:
        """Update chat information"""
        if not self.is_available():
            return {'success': False, 'message': 'Database not available'}
        
        try:
            updates['updated_at'] = datetime.utcnow().isoformat()
            result = self.client.table('chats').update(updates).eq('id', chat_id).execute()
            return {'success': True, 'data': result.data[0] if result.data else None}
        except Exception as e:
            logger.error(f"Error updating chat: {str(e)}")
            return {'success': False, 'message': str(e)}
    
    async def delete_chat(self, chat_id: str) -> Dict:
        """Delete a chat and all its messages"""
        if not self.is_available():
            return {'success': False, 'message': 'Database not available'}
        
        try:
            # Delete messages first (cascade should handle this, but being explicit)
            self.client.table('messages').delete().eq('chat_id', chat_id).execute()
            
            # Delete file uploads
            self.client.table('file_uploads').delete().eq('chat_id', chat_id).execute()
            
            # Delete chat
            result = self.client.table('chats').delete().eq('id', chat_id).execute()
            return {'success': True}
        except Exception as e:
            logger.error(f"Error deleting chat: {str(e)}")
            return {'success': False, 'message': str(e)}
    
    # Message Management
    async def create_message(self, chat_id: str, user_id: str, content: str, 
                           message_type: str, summary: str = None, 
                           videos: List[Dict] = None, files: List[Dict] = None,
                           processing_time: int = None) -> Dict:
        """Create a new message"""
        if not self.is_available():
            return {'success': False, 'message': 'Database not available'}
        
        try:
            message_data = {
                'chat_id': chat_id,
                'user_id': user_id,
                'content': content,
                'type': message_type
            }
            
            if summary:
                message_data['summary'] = summary
            if videos:
                message_data['videos'] = videos
            if files:
                message_data['files'] = files
            if processing_time:
                message_data['processing_time'] = processing_time
            
            result = self.client.table('messages').insert(message_data).execute()
            
            if result.data:
                # Update chat timestamp
                await self.update_chat(chat_id, {})
                
                # Update user stats
                await self.increment_user_stat(user_id, 'total_messages', 1)
                
                return {'success': True, 'data': result.data[0]}
            else:
                return {'success': False, 'message': 'Failed to create message'}
                
        except Exception as e:
            logger.error(f"Error creating message: {str(e)}")
            return {'success': False, 'message': str(e)}
    
    async def get_chat_messages(self, chat_id: str, limit: int = 100) -> List[Dict]:
        """Get all messages for a chat"""
        if not self.is_available():
            return []
        
        try:
            result = self.client.table('messages').select('*').eq('chat_id', chat_id).order('created_at', desc=False).limit(limit).execute()
            return result.data or []
        except Exception as e:
            logger.error(f"Error getting chat messages: {str(e)}")
            return []
    
    # User Statistics
    async def get_user_stats(self, user_id: str) -> Dict:
        """Get user statistics"""
        if not self.is_available():
            return {
                'total_chats': 0,
                'total_messages': 0,
                'total_videos_recommended': 0,
                'total_files_processed': 0,
                'total_processing_time': 0
            }
        
        try:
            result = self.client.table('user_stats').select('*').eq('user_id', user_id).execute()
            if result.data:
                return result.data[0]
            else:
                # Create initial stats if they don't exist
                initial_stats = {
                    'user_id': user_id,
                    'total_chats': 0,
                    'total_messages': 0,
                    'total_videos_recommended': 0,
                    'total_files_processed': 0,
                    'total_processing_time': 0
                }
                self.client.table('user_stats').insert(initial_stats).execute()
                return initial_stats
        except Exception as e:
            logger.error(f"Error getting user stats: {str(e)}")
            return {
                'total_chats': 0,
                'total_messages': 0,
                'total_videos_recommended': 0,
                'total_files_processed': 0,
                'total_processing_time': 0
            }
    
    async def update_user_stats(self, user_id: str, increments: Dict) -> Dict:
        """Update user statistics with increments"""
        if not self.is_available():
            return {'success': False, 'message': 'Database not available'}
        
        try:
            # Get current stats
            current_stats = await self.get_user_stats(user_id)
            
            # Calculate new values
            updates = {'last_active': datetime.utcnow().isoformat()}
            for key, increment in increments.items():
                if key in current_stats:
                    updates[key] = current_stats[key] + increment
            
            # Update the stats
            result = self.client.table('user_stats').update(updates).eq('user_id', user_id).execute()
            
            return {'success': True, 'data': result.data[0] if result.data else None}
        except Exception as e:
            logger.error(f"Error updating user stats: {str(e)}")
            return {'success': False, 'message': str(e)}
    
    async def increment_user_stat(self, user_id: str, stat_name: str, increment: int = 1) -> Dict:
        """Increment a specific user statistic"""
        return await self.update_user_stats(user_id, {stat_name: increment})
    
    # API Usage Tracking
    async def track_api_usage(self, user_id: str, api_type: str, tokens_used: int = 1, cost: float = 0.0) -> Dict:
        """Track API usage for billing and analytics"""
        if not self.is_available():
            return {'success': False, 'message': 'Database not available'}
        
        try:
            today = datetime.utcnow().date().isoformat()
            
            # Try to update existing record for today
            existing_result = self.client.table('api_usage').select('*').eq('user_id', user_id).eq('api_type', api_type).eq('date', today).execute()
            
            if existing_result.data:
                # Update existing record
                existing = existing_result.data[0]
                result = self.client.table('api_usage').update({
                    'tokens_used': existing['tokens_used'] + tokens_used,
                    'cost': float(existing['cost']) + cost
                }).eq('id', existing['id']).execute()
            else:
                # Create new record
                result = self.client.table('api_usage').insert({
                    'user_id': user_id,
                    'api_type': api_type,
                    'tokens_used': tokens_used,
                    'cost': cost,
                    'date': today
                }).execute()
            
            return {'success': True, 'data': result.data[0] if result.data else None}
        except Exception as e:
            logger.error(f"Error tracking API usage: {str(e)}")
            return {'success': False, 'message': str(e)}

# Global instance
supabase_manager = SupabaseManager()
