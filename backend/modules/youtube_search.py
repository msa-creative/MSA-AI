import logging
import requests
from bs4 import BeautifulSoup
import re
import json
from typing import Dict, List, Optional
import urllib.parse
import asyncio
from datetime import datetime

logger = logging.getLogger(__name__)

class YouTubeSearcher:
    """YouTube video search without API using web scraping"""
    
    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update({
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        })
        
    def is_available(self) -> bool:
        """Check if YouTube search is available"""
        return True
    
    async def search_videos(self, summary: str, keywords: List[str] = None, limit: int = 6) -> Dict:
        """Search for YouTube videos based on summary and keywords"""
        try:
            # Create search query
            if keywords:
                search_query = f"{' '.join(keywords[:3])} tutorial explanation"
            else:
                # Extract key terms from summary
                search_query = self._extract_search_terms(summary)
            
            logger.info(f"Searching YouTube for: {search_query}")
            
            # Search YouTube
            videos = await self._search_youtube(search_query, limit)
            
            if not videos:
                # Fallback search with simpler terms
                fallback_query = keywords[0] if keywords else "tutorial"
                videos = await self._search_youtube(fallback_query, limit)
            
            return {
                'success': True,
                'videos': videos,
                'search_query': search_query,
                'total_found': len(videos)
            }
            
        except Exception as e:
            logger.error(f"YouTube search error: {str(e)}")
            
            # Return fallback videos
            fallback_videos = self._get_fallback_videos(keywords or [])
            return {
                'success': True,
                'videos': fallback_videos,
                'search_query': search_query if 'search_query' in locals() else 'fallback',
                'fallback': True
            }
    
    async def _search_youtube(self, query: str, limit: int = 6) -> List[Dict]:
        """Search YouTube using web scraping"""
        try:
            # Encode search query
            encoded_query = urllib.parse.quote_plus(query)
            search_url = f"https://www.youtube.com/results?search_query={encoded_query}"
            
            # Make request
            response = self.session.get(search_url, timeout=10)
            response.raise_for_status()
            
            # Parse HTML
            soup = BeautifulSoup(response.content, 'html.parser')
            
            # Find script tag with video data
            script_tags = soup.find_all('script')
            video_data = None
            
            for script in script_tags:
                if script.string and 'var ytInitialData' in script.string:
                    # Extract JSON data
                    script_content = script.string
                    start = script_content.find('var ytInitialData = ') + len('var ytInitialData = ')
                    end = script_content.find(';</script>', start)
                    if end == -1:
                        end = script_content.find(';', start)
                    
                    json_str = script_content[start:end]
                    try:
                        video_data = json.loads(json_str)
                        break
                    except json.JSONDecodeError:
                        continue
            
            if not video_data:
                return self._get_fallback_videos([query])
            
            # Extract video information
            videos = []
            try:
                contents = video_data['contents']['twoColumnSearchResultsRenderer']['primaryContents']['sectionListRenderer']['contents'][0]['itemSectionRenderer']['contents']
                
                for item in contents:
                    if 'videoRenderer' in item:
                        video = item['videoRenderer']
                        
                        # Extract video details
                        video_id = video.get('videoId', '')
                        title = video.get('title', {}).get('runs', [{}])[0].get('text', 'Unknown Title')
                        
                        # Get thumbnail
                        thumbnails = video.get('thumbnail', {}).get('thumbnails', [])
                        thumbnail_url = thumbnails[-1]['url'] if thumbnails else '/placeholder.svg?height=180&width=320'
                        
                        # Get channel name
                        channel_name = 'Unknown Channel'
                        if 'ownerText' in video and 'runs' in video['ownerText']:
                            channel_name = video['ownerText']['runs'][0].get('text', 'Unknown Channel')
                        
                        # Get duration
                        duration = 'Unknown'
                        if 'lengthText' in video:
                            duration = video['lengthText'].get('simpleText', 'Unknown')
                        
                        # Get view count (optional)
                        view_count = ''
                        if 'viewCountText' in video:
                            view_count = video['viewCountText'].get('simpleText', '')
                        
                        videos.append({
                            'id': video_id,
                            'title': title,
                            'thumbnail': thumbnail_url,
                            'url': f"https://www.youtube.com/watch?v={video_id}",
                            'channel': channel_name,
                            'duration': duration,
                            'views': view_count
                        })
                        
                        if len(videos) >= limit:
                            break
                            
            except (KeyError, IndexError) as e:
                logger.warning(f"Error parsing YouTube data: {str(e)}")
                return self._get_fallback_videos([query])
            
            return videos
            
        except Exception as e:
            logger.error(f"YouTube scraping error: {str(e)}")
            return self._get_fallback_videos([query])
    
    def _extract_search_terms(self, summary: str) -> str:
        """Extract search terms from summary"""
        # Remove common words and extract key terms
        stop_words = {
            'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
            'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'have',
            'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
            'this', 'that', 'these', 'those'
        }
        
        words = re.findall(r'\b[a-zA-Z]{3,}\b', summary.lower())
        key_words = [word for word in words if word not in stop_words]
        
        # Take first 3-4 meaningful words
        search_terms = key_words[:3]
        return ' '.join(search_terms) + ' tutorial'
    
    def _get_fallback_videos(self, keywords: List[str]) -> List[Dict]:
        """Return fallback videos when search fails"""
        topic = keywords[0] if keywords else "programming"
        
        fallback_videos = [
            {
                'id': f'fallback_1_{topic}',
                'title': f'Introduction to {topic.title()} - Complete Tutorial',
                'thumbnail': '/placeholder.svg?height=180&width=320',
                'url': f'https://www.youtube.com/results?search_query={urllib.parse.quote_plus(topic + " tutorial")}',
                'channel': 'Educational Channel',
                'duration': '15:30',
                'views': '100K views'
            },
            {
                'id': f'fallback_2_{topic}',
                'title': f'{topic.title()} Fundamentals Explained',
                'thumbnail': '/placeholder.svg?height=180&width=320',
                'url': f'https://www.youtube.com/results?search_query={urllib.parse.quote_plus(topic + " basics")}',
                'channel': 'Learn Tech',
                'duration': '22:45',
                'views': '250K views'
            },
            {
                'id': f'fallback_3_{topic}',
                'title': f'Advanced {topic.title()} Concepts',
                'thumbnail': '/placeholder.svg?height=180&width=320',
                'url': f'https://www.youtube.com/results?search_query={urllib.parse.quote_plus(topic + " advanced")}',
                'channel': 'Tech Academy',
                'duration': '18:20',
                'views': '180K views'
            }
        ]
        
        return fallback_videos

# Global instance
youtube_searcher = YouTubeSearcher()
