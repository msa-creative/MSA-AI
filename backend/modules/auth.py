import logging
import hashlib
import secrets
import jwt
import datetime
from typing import Dict, Optional
import json
import os

logger = logging.getLogger(__name__)

class AuthManager:
    """Handles user authentication and authorization"""
    
    def __init__(self):
        self.secret_key = os.environ.get('SECRET_KEY', 'dev-secret-key')
        self.users_file = 'users.json'
        self.users = self._load_users()
    
    def _load_users(self) -> Dict:
        """Load users from file or create empty dict"""
        try:
            if os.path.exists(self.users_file):
                with open(self.users_file, 'r') as f:
                    return json.load(f)
            return {}
        except Exception as e:
            logger.error(f"Error loading users: {str(e)}")
            return {}
    
    def _save_users(self) -> bool:
        """Save users to file"""
        try:
            with open(self.users_file, 'w') as f:
                json.dump(self.users, f, indent=2)
            return True
        except Exception as e:
            logger.error(f"Error saving users: {str(e)}")
            return False
    
    def _hash_password(self, password: str, salt: str = None) -> tuple:
        """Hash password with salt"""
        if salt is None:
            salt = secrets.token_hex(16)
        
        # Combine password and salt
        password_salt = password + salt
        
        # Hash using SHA-256
        hashed = hashlib.sha256(password_salt.encode()).hexdigest()
        
        return hashed, salt
    
    def _verify_password(self, password: str, hashed_password: str, salt: str) -> bool:
        """Verify password against hash"""
        test_hash, _ = self._hash_password(password, salt)
        return test_hash == hashed_password
    
    def register_user(self, name: str, email: str, password: str) -> Dict:
        """Register a new user"""
        try:
            # Validate input
            if not all([name, email, password]):
                return {'success': False, 'message': 'All fields are required'}
            
            if len(password) < 6:
                return {'success': False, 'message': 'Password must be at least 6 characters'}
            
            # Check if user already exists
            if email in self.users:
                return {'success': False, 'message': 'User already exists'}
            
            # Hash password
            hashed_password, salt = self._hash_password(password)
            
            # Create user
            user_id = secrets.token_hex(8)
            user_data = {
                'id': user_id,
                'name': name,
                'email': email,
                'password': hashed_password,
                'salt': salt,
                'created_at': datetime.datetime.utcnow().isoformat(),
                'is_active': True
            }
            
            # Save user
            self.users[email] = user_data
            
            if self._save_users():
                logger.info(f"User registered successfully: {email}")
                return {'success': True, 'user_id': user_id}
            else:
                return {'success': False, 'message': 'Failed to save user data'}
                
        except Exception as e:
            logger.error(f"Registration error: {str(e)}")
            return {'success': False, 'message': 'Registration failed'}
    
    def authenticate_user(self, email: str, password: str) -> Dict:
        """Authenticate user login"""
        try:
            # Check if user exists
            if email not in self.users:
                return {'success': False, 'message': 'Invalid credentials'}
            
            user_data = self.users[email]
            
            # Check if user is active
            if not user_data.get('is_active', True):
                return {'success': False, 'message': 'Account is deactivated'}
            
            # Verify password
            if not self._verify_password(password, user_data['password'], user_data['salt']):
                return {'success': False, 'message': 'Invalid credentials'}
            
            # Generate JWT token
            token = self._generate_token(user_data)
            
            # Return success with token and user info
            user_info = {
                'id': user_data['id'],
                'name': user_data['name'],
                'email': user_data['email']
            }
            
            logger.info(f"User authenticated successfully: {email}")
            return {
                'success': True,
                'token': token,
                'user': user_info
            }
            
        except Exception as e:
            logger.error(f"Authentication error: {str(e)}")
            return {'success': False, 'message': 'Authentication failed'}
    
    def _generate_token(self, user_data: Dict) -> str:
        """Generate JWT token for user"""
        try:
            payload = {
                'user_id': user_data['id'],
                'email': user_data['email'],
                'exp': datetime.datetime.utcnow() + datetime.timedelta(days=7),
                'iat': datetime.datetime.utcnow()
            }
            
            token = jwt.encode(payload, self.secret_key, algorithm='HS256')
            return token
            
        except Exception as e:
            logger.error(f"Token generation error: {str(e)}")
            return ''
    
    def verify_token(self, token: str) -> Optional[Dict]:
        """Verify JWT token and return user data"""
        try:
            payload = jwt.decode(token, self.secret_key, algorithms=['HS256'])
            
            # Check if user still exists and is active
            email = payload.get('email')
            if email and email in self.users:
                user_data = self.users[email]
                if user_data.get('is_active', True):
                    return {
                        'id': user_data['id'],
                        'name': user_data['name'],
                        'email': user_data['email']
                    }
            
            return None
            
        except jwt.ExpiredSignatureError:
            logger.warning("Token has expired")
            return None
        except jwt.InvalidTokenError:
            logger.warning("Invalid token")
            return None
        except Exception as e:
            logger.error(f"Token verification error: {str(e)}")
            return None
    
    def reset_password(self, email: str, new_password: str) -> Dict:
        """Reset user password"""
        try:
            if email not in self.users:
                return {'success': False, 'message': 'User not found'}
            
            if len(new_password) < 6:
                return {'success': False, 'message': 'Password must be at least 6 characters'}
            
            # Hash new password
            hashed_password, salt = self._hash_password(new_password)
            
            # Update user data
            self.users[email]['password'] = hashed_password
            self.users[email]['salt'] = salt
            self.users[email]['password_reset_at'] = datetime.datetime.utcnow().isoformat()
            
            if self._save_users():
                logger.info(f"Password reset successfully for: {email}")
                return {'success': True, 'message': 'Password reset successfully'}
            else:
                return {'success': False, 'message': 'Failed to save new password'}
                
        except Exception as e:
            logger.error(f"Password reset error: {str(e)}")
            return {'success': False, 'message': 'Password reset failed'}
