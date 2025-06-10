import os
import logging
import aiohttp
import asyncio
from typing import Dict, List, Optional
import json
from datetime import datetime
import re

logger = logging.getLogger(__name__)

class YouTubeAPI:
    """YouTube API integration for video recommendations"""
    
    def __init__(self):
        # YouTube Data API v3 (Free tier: 10,000 units/day)
        self.youtube_api_key = os.environ.get('YOUTUBE_API_KEY')
        self.youtube_api_url = "https://www.googleapis.com/youtube/v3/"
        
        # Fallback to youtube-search-python for basic search
        self.use_fallback = True
        
        # Initialize fallback searcher
        try:
            from youtubesearchpython import VideosSearch
            self.fallback_available = True
        except ImportError:
            logger.warning("youtube-search-python not available")
            self.fallback_available = False
    
    def is_available(self) -> bool:
        """Check if YouTube API or fallback is available"""
        return self.youtube_api_key is not None or self.fallback_available
    
    async def search_videos(self, query: str, keywords: List[str] = None, 
                          limit: int = 10, category: str = None) -> Dict:
        """Search for YouTube videos based on query and keywords"""
        if not query.strip():
            return {
                'success': False,
                'message': 'Empty search query',
                'videos': []
            }
        
        # Enhance query with keywords
        enhanced_query = self._enhance_query(query, keywords)
        
        # Try YouTube Data API first
        if self.youtube_api_key:
            try:
                result = await self._search_with_youtube_api(enhanced_query, limit, category)
                if result['success']:
                    return result
            except Exception as e:
                logger.warning(f"YouTube API failed: {str(e)}")
        
        # Fallback to youtube-search-python
        if self.fallback_available:
            try:
                result = await self._search_with_fallback(enhanced_query, limit)
                if result['success']:
                    return result
            except Exception as e:
                logger.warning(f"Fallback search failed: {str(e)}")
        
        # Return mock data if all else fails
        return self._get_mock_videos(query, limit)
    
    def _enhance_query(self, query: str, keywords: List[str] = None) -> str:
        """Enhance search query with keywords and filters"""
        enhanced = query.strip()
        
        # Add relevant keywords
        if keywords:
            # Add top 3 most relevant keywords
            relevant_keywords = [kw for kw in keywords[:3] if kw.lower() not in enhanced.lower()]
            if relevant_keywords:
                enhanced += " " + " ".join(relevant_keywords)
        
        # Add educational filters
        educational_terms = ["tutorial", "explained", "guide", "learn"]
        if not any(term in enhanced.lower() for term in educational_terms):
            enhanced += " tutorial"
        
        return enhanced[:100]  # Limit query length
    
    async def _search_with_youtube_api(self, query: str, limit: int, category: str = None) -> Dict:
        """Search using official YouTube Data API"""
        params = {
            'part': 'snippet,statistics',
            'q': query,
            'type': 'video',
            'maxResults': min(limit, 50),  # API limit
            'order': 'relevance',
            'videoDefinition': 'any',
            'videoEmbeddable': 'true',
            'key': self.youtube_api_key
        }
        
        # Add category filter if specified
        if category:
            category_map = {
                'education': '27',
                'science': '28',
                'technology': '28',
                'howto': '26'
            }
            if category.lower() in category_map:
                params['videoCategoryId'] = category_map[category.lower()]
        
        async with aiohttp.ClientSession() as session:
            async with session.get(
                f"{self.youtube_api_url}search",
                params=params,
                timeout=30
            ) as response:
                if response.status == 200:
                    data = await response.json()
                    
                    videos = []
                    for item in data.get('items', []):
                        video = self._format_video_data(item, source='youtube_api')
                        if video:
                            videos.append(video)
                    
                    return {
                        'success': True,
                        'videos': videos,
                        'total_results': data.get('pageInfo', {}).get('totalResults', 0),
                        'service': 'youtube_api'
                    }
                else:
                    error_text = await response.text()
                    logger.error(f"YouTube API error: {response.status} - {error_text}")
                    return {
                        'success': False,
                        'message': f'YouTube API error: {response.status}',
                        'videos': []
                    }
    
    async def _search_with_fallback(self, query: str, limit: int) -> Dict:
        """Search using youtube-search-python fallback"""
        try:
            from youtubesearchpython import VideosSearch
            
            # Run in thread pool to avoid blocking
            loop = asyncio.get_event_loop()
            
            def search_sync():
                search = VideosSearch(query, limit=limit)
                return search.result()
            
            result = await loop.run_in_executor(None, search_sync)
            
            videos = []
            for item in result.get('result', []):
                video = self._format_video_data(item, source='fallback')
                if video:
                    videos.append(video)
            
            return {
                'success': True,
                'videos': videos,
                'service': 'fallback'
            }
            
        except Exception as e:
            logger.error(f"Fallback search error: {str(e)}")
            return {
                'success': False,
                'message': str(e),
                'videos': []
            }
    
    def _format_video_data(self, item: Dict, source: str) -> Optional[Dict]:
        """Format video data from different sources into consistent structure"""
        try:
            if source == 'youtube_api':
                snippet = item.get('snippet', {})
                video_id = item.get('id', {}).get('videoId', '')
                
                return {
                    'id': video_id,
                    'title': snippet.get('title', 'Unknown Title'),
                    'description': snippet.get('description', '')[:200] + '...',
                    'thumbnail': self._get_best_thumbnail(snippet.get('thumbnails', {})),
                    'url': f"https://www.youtube.com/watch?v={video_id}",
                    'channel': snippet.get('channelTitle', 'Unknown Channel'),
                    'published': snippet.get('publishedAt', ''),
                    'duration': 'Unknown',  # Would need additional API call
                    'views': 'Unknown',     # Would need additional API call
                    'source': 'youtube_api'
                }
                
            elif source == 'fallback':
                return {
                    'id': self._extract_video_id(item.get('link', '')),
                    'title': item.get('title', 'Unknown Title'),
                    'description': item.get('descriptionSnippet', [{}])[0].get('text', '')[:200] + '...',
                    'thumbnail': self._get_best_thumbnail_fallback(item.get('thumbnails', [])),
                    'url': item.get('link', ''),
                    'channel': item.get('channel', {}).get('name', 'Unknown Channel'),
                    'published': item.get('publishedTime', 'Unknown'),
                    'duration': item.get('duration', 'Unknown'),
                    'views': item.get('viewCount', {}).get('text', 'Unknown'),
                    'source': 'fallback'
                }
                
        except Exception as e:
            logger.warning(f"Error formatting video data: {str(e)}")
            return None
    
    def _get_best_thumbnail(self, thumbnails: Dict) -> str:
        """Get best quality thumbnail from YouTube API response"""
        if not thumbnails:
            return '/placeholder.svg?height=180&width=320'
        
        # Prefer higher quality thumbnails
        for quality in ['maxres', 'standard', 'high', 'medium', 'default']:
            if quality in thumbnails:
                return thumbnails[quality].get('url', '/placeholder.svg?height=180&width=320')
        
        return '/placeholder.svg?height=180&width=320'
    
    def _get_best_thumbnail_fallback(self, thumbnails: List[Dict]) -> str:
        """Get best quality thumbnail from fallback response"""
        if not thumbnails:
            return '/placeholder.svg?height=180&width=320'
        
        # Get the largest thumbnail
        best_thumbnail = max(thumbnails, key=lambda x: x.get('width', 0) * x.get('height', 0))
        return best_thumbnail.get('url', '/placeholder.svg?height=180&width=320')
    
    def _extract_video_id(self, url: str) -> str:
        """Extract video ID from YouTube URL"""
        try:
            patterns = [
                r'(?:youtube\.com/watch\?v=|youtu\.be/)([a-zA-Z0-9_-]{11})',
                r'youtube\.com/embed/([a-zA-Z0-9_-]{11})',
                r'youtube\.com/v/([a-zA-Z0-9_-]{11})'
            ]
            
            for pattern in patterns:
                match = re.search(pattern, url)
                if match:
                    return match.group(1)
            
            return ''
        except Exception:
            return ''
    
    def _get_mock_videos(self, query: str, limit: int) -> Dict:
        """Return mock videos when all services fail"""
        mock_videos = [
            {
                'id': f'mock_{i}',
                'title': f'Educational Video about {query} - Part {i+1}',
                'description': f'Learn about {query} in this comprehensive tutorial...',
                'thumbnail': '/placeholder.svg?height=180&width=320',
                'url': f'https://youtube.com/watch?v=mock_{i}',
                'channel': 'Educational Channel',
                'published': '1 week ago',
                'duration': f'{10 + i*5}:30',
                'views': f'{(i+1)*100}K views',
                'source': 'mock'
            }
            for i in range(min(limit, 5))
        ]
        
        return {
            'success': True,
            'videos': mock_videos,
            'service': 'mock',
            'message': 'Using mock data - API services unavailable'
        }
    
    async def get_video_details(self, video_id: str) -> Dict:
        """Get detailed information about a specific video"""
        if not self.youtube_api_key:
            return {'success': False, 'message': 'YouTube API not available'}
        
        params = {
            'part': 'snippet,statistics,contentDetails',
            'id': video_id,
            'key': self.youtube_api_key
        }
        
        async with aiohttp.ClientSession() as session:
            async with session.get(
                f"{self.youtube_api_url}videos",
                params=params,
                timeout=15
            ) as response:
                if response.status == 200:
                    data = await response.json()
                    
                    if data.get('items'):
                        item = data['items'][0]
                        snippet = item.get('snippet', {})
                        statistics = item.get('statistics', {})
                        content_details = item.get('contentDetails', {})
                        
                        return {
                            'success': True,
                            'video': {
                                'id': video_id,
                                'title': snippet.get('title', ''),
                                'description': snippet.get('description', ''),
                                'channel': snippet.get('channelTitle', ''),
                                'published': snippet.get('publishedAt', ''),
                                'duration': content_details.get('duration', ''),
                                'views': statistics.get('viewCount', '0'),
                                'likes': statistics.get('likeCount', '0'),
                                'comments': statistics.get('commentCount', '0'),
                                'tags': snippet.get('tags', [])
                            }
                        }
                    else:
                        return {'success': False, 'message': 'Video not found'}
                else:
                    return {'success': False, 'message': f'API error: {response.status}'}

# Global instance
youtube_api = YouTubeAPI()
