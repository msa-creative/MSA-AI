import time
import logging
from typing import Dict, Optional
from collections import defaultdict, deque
from datetime import datetime, timedelta

logger = logging.getLogger(__name__)

class RateLimiter:
    """In-memory rate limiter for API endpoints"""
    
    def __init__(self):
        # Store request timestamps for each user/IP
        self.request_history = defaultdict(deque)
        self.cleanup_interval = 300  # Clean up every 5 minutes
        self.last_cleanup = time.time()
    
    def is_allowed(self, identifier: str, requests_per_minute: int = 60) -> bool:
        """Check if request is allowed based on rate limit"""
        current_time = time.time()
        
        # Clean up old entries periodically
        if current_time - self.last_cleanup > self.cleanup_interval:
            self._cleanup_old_entries()
            self.last_cleanup = current_time
        
        # Get request history for this identifier
        history = self.request_history[identifier]
        
        # Remove requests older than 1 minute
        cutoff_time = current_time - 60  # 60 seconds
        while history and history[0] < cutoff_time:
            history.popleft()
        
        # Check if under rate limit
        if len(history) < requests_per_minute:
            history.append(current_time)
            return True
        
        return False
    
    def _cleanup_old_entries(self):
        """Clean up old request history entries"""
        current_time = time.time()
        cutoff_time = current_time - 3600  # Remove entries older than 1 hour
        
        identifiers_to_remove = []
        
        for identifier, history in self.request_history.items():
            # Remove old requests
            while history and history[0] < cutoff_time:
                history.popleft()
            
            # If no recent requests, mark for removal
            if not history:
                identifiers_to_remove.append(identifier)
        
        # Remove empty histories
        for identifier in identifiers_to_remove:
            del self.request_history[identifier]
        
        logger.info(f"Rate limiter cleanup: removed {len(identifiers_to_remove)} inactive identifiers")
    
    def get_remaining_requests(self, identifier: str, requests_per_minute: int = 60) -> int:
        """Get remaining requests for an identifier"""
        current_time = time.time()
        history = self.request_history[identifier]
        
        # Remove requests older than 1 minute
        cutoff_time = current_time - 60
        while history and history[0] < cutoff_time:
            history.popleft()
        
        return max(0, requests_per_minute - len(history))
    
    def reset_limit(self, identifier: str):
        """Reset rate limit for an identifier"""
        if identifier in self.request_history:
            del self.request_history[identifier]

# Global instance
rate_limiter = RateLimiter()
