import os
import logging
import bcrypt
import jwt
from datetime import datetime, timedelta
from typing import Dict, Optional
import secrets
import hashlib
from modules.supabase_client import supabase_manager

logger = logging.getLogger(__name__)

class AuthManager:
    """Authentication and session management with email verification"""
    
    def __init__(self):
        self.jwt_secret = os.environ.get('JWT_SECRET_KEY', secrets.token_hex(32))
        self.jwt_algorithm = 'HS256'
        self.token_expiry_hours = 24 * 7  # 7 days
        
    async def register_user(self, name: str, email: str, password: str) -> Dict:
        """Register a new user with email verification"""
        try:
            # Validate input
            if not self._validate_email(email):
                return {'success': False, 'message': 'Invalid email format'}
            
            if len(password) < 8:
                return {'success': False, 'message': 'Password must be at least 8 characters long'}
            
            if len(name.strip()) < 2:
                return {'success': False, 'message': 'Name must be at least 2 characters long'}
            
            # Check if user already exists
            existing_user = await supabase_manager.get_user_by_email(email)
            if existing_user:
                if existing_user['is_verified']:
                    return {'success': False, 'message': 'An account with this email already exists'}
                else:
                    # User exists but not verified, resend verification
                    resend_result = await supabase_manager.resend_verification_email(email)
                    return {
                        'success': False, 
                        'message': 'An unverified account with this email exists. We\'ve sent a new verification email.',
                        'resent_verification': True
                    }
            
            # Hash password
            password_hash = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
            
            # Create user
            result = await supabase_manager.create_user_profile(
                email=email,
                name=name.strip(),
                password_hash=password_hash
            )
            
            if result['success']:
                return {
                    'success': True,
                    'message': result['message'],
                    'verification_email_sent': result.get('verification_email_sent', False)
                }
            else:
                return result
                
        except Exception as e:
            logger.error(f"Registration error: {str(e)}")
            return {'success': False, 'message': 'Registration failed. Please try again.'}
    
    async def authenticate_user(self, email: str, password: str, 
                              user_agent: str = None, ip_address: str = None) -> Dict:
        """Authenticate user and create session"""
        try:
            # Validate input
            if not email or not password:
                return {'success': False, 'message': 'Email and password are required'}
            
            # Get user by email
            user = await supabase_manager.get_user_by_email(email)
            if not user:
                return {'success': False, 'message': 'Invalid email or password'}
            
            # Check if email is verified
            if not user.get('is_verified', False):
                return {
                    'success': False, 
                    'message': 'Please verify your email address before logging in. Check your inbox for the verification link.',
                    'email_not_verified': True
                }
            
            # Check password
            if not bcrypt.checkpw(password.encode('utf-8'), user['password_hash'].encode('utf-8')):
                return {'success': False, 'message': 'Invalid email or password'}
            
            # Check if user is active
            if not user.get('is_active', True):
                return {'success': False, 'message': 'Your account has been deactivated. Please contact support.'}
            
            # Create session token
            token = self.create_session(user)
            
            # Save session to database
            await self._save_session(user['id'], token, user_agent, ip_address)
            
            # Update last login
            await supabase_manager.update_user_profile(user['id'], {
                'last_login': datetime.utcnow().isoformat()
            })
            
            # Remove sensitive data from response
            user_data = {k: v for k, v in user.items() if k not in ['password_hash', 'verification_token']}
            
            return {
                'success': True,
                'user': user_data,
                'token': token,
                'message': 'Login successful'
            }
            
        except Exception as e:
            logger.error(f"Authentication error: {str(e)}")
            return {'success': False, 'message': 'Authentication failed. Please try again.'}
    
    async def verify_email(self, verification_token: str) -> Dict:
        """Verify user email with token"""
        try:
            if not verification_token:
                return {'success': False, 'message': 'Verification token is required'}
            
            result = await supabase_manager.verify_email(verification_token)
            return result
            
        except Exception as e:
            logger.error(f"Email verification error: {str(e)}")
            return {'success': False, 'message': 'Email verification failed. Please try again.'}
    
    async def resend_verification_email(self, email: str) -> Dict:
        """Resend verification email"""
        try:
            if not email:
                return {'success': False, 'message': 'Email is required'}
            
            if not self._validate_email(email):
                return {'success': False, 'message': 'Invalid email format'}
            
            result = await supabase_manager.resend_verification_email(email)
            return result
            
        except Exception as e:
            logger.error(f"Resend verification error: {str(e)}")
            return {'success': False, 'message': 'Failed to resend verification email. Please try again.'}
    
    def create_session(self, user: Dict) -> str:
        """Create JWT session token"""
        try:
            payload = {
                'user_id': user['id'],
                'email': user['email'],
                'name': user['name'],
                'iat': datetime.utcnow(),
                'exp': datetime.utcnow() + timedelta(hours=self.token_expiry_hours)
            }
            
            token = jwt.encode(payload, self.jwt_secret, algorithm=self.jwt_algorithm)
            return token
            
        except Exception as e:
            logger.error(f"Token creation error: {str(e)}")
            raise
    
    def verify_token(self, token: str) -> Optional[Dict]:
        """Verify JWT token and return user data"""
        try:
            payload = jwt.decode(token, self.jwt_secret, algorithms=[self.jwt_algorithm])
            
            # Check if token is expired
            if datetime.utcnow() > datetime.fromtimestamp(payload['exp']):
                return None
            
            return {
                'id': payload['user_id'],
                'email': payload['email'],
                'name': payload['name']
            }
            
        except jwt.ExpiredSignatureError:
            logger.warning("Token expired")
            return None
        except jwt.InvalidTokenError:
            logger.warning("Invalid token")
            return None
        except Exception as e:
            logger.error(f"Token verification error: {str(e)}")
            return None
    
    async def _save_session(self, user_id: str, token: str, user_agent: str = None, ip_address: str = None):
        """Save session to database"""
        try:
            token_hash = hashlib.sha256(token.encode()).hexdigest()
            expires_at = datetime.utcnow() + timedelta(hours=self.token_expiry_hours)
            
            await supabase_manager.create_session(
                user_id=user_id,
                token_hash=token_hash,
                expires_at=expires_at,
                user_agent=user_agent,
                ip_address=ip_address
            )
            
        except Exception as e:
            logger.error(f"Session save error: {str(e)}")
    
    async def invalidate_session(self, token: str):
        """Invalidate a session token"""
        try:
            token_hash = hashlib.sha256(token.encode()).hexdigest()
            await supabase_manager.invalidate_session(token_hash)
            
        except Exception as e:
            logger.error(f"Session invalidation error: {str(e)}")
    
    async def cleanup_expired_sessions(self):
        """Clean up expired sessions"""
        try:
            await supabase_manager.cleanup_expired_sessions()
            
        except Exception as e:
            logger.error(f"Session cleanup error: {str(e)}")
    
    def _validate_email(self, email: str) -> bool:
        """Validate email format"""
        import re
        pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
        return re.match(pattern, email) is not None

# Global instance
auth_manager = AuthManager()
