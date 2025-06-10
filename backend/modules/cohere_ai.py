import os
import logging
import cohere
from typing import Dict, List, Optional
import asyncio
from datetime import datetime

logger = logging.getLogger(__name__)

class CohereAI:
    """Cohere AI integration for text summarization and analysis"""
    
    def __init__(self, api_key: str = None):
        # Use the provided API key
        self.api_key = api_key or "DigYDNlP7OkZA0sa8lW9ShM6PzOiUZ2Gys8uywlb"
        
        try:
            self.client = cohere.Client(self.api_key)
            logger.info("Cohere AI client initialized successfully with provided API key")
        except Exception as e:
            logger.error(f"Failed to initialize Cohere client: {str(e)}")
            self.client = None
    
    def is_available(self) -> bool:
        """Check if Cohere AI is available"""
        return self.client is not None
    
    async def summarize_text(self, text: str, max_length: int = 200) -> Dict:
        """Summarize text using Cohere AI"""
        if not self.is_available():
            return {'success': False, 'message': 'Cohere AI not available'}
        
        try:
            # Clean and prepare text
            cleaned_text = text.strip()
            if len(cleaned_text) < 50:
                return {
                    'success': True,
                    'summary': cleaned_text,
                    'keywords': self._extract_simple_keywords(cleaned_text)
                }
            
            # Use Cohere's summarize endpoint
            response = self.client.summarize(
                text=cleaned_text,
                length='medium',
                format='paragraph',
                model='summarize-xlarge',
                additional_command='Focus on the main topics and key concepts that would be relevant for finding educational videos.'
            )
            
            summary = response.summary
            
            # Extract keywords using Cohere
            keywords = await self._extract_keywords(cleaned_text)
            
            return {
                'success': True,
                'summary': summary,
                'keywords': keywords,
                'original_length': len(cleaned_text),
                'summary_length': len(summary)
            }
            
        except Exception as e:
            logger.error(f"Cohere summarization error: {str(e)}")
            
            # Fallback to simple summarization
            fallback_summary = self._simple_summarize(text, max_length)
            return {
                'success': True,
                'summary': fallback_summary,
                'keywords': self._extract_simple_keywords(text),
                'fallback': True
            }
    
    async def _extract_keywords(self, text: str) -> List[str]:
        """Extract keywords using Cohere"""
        try:
            # Use Cohere's generate endpoint for keyword extraction
            prompt = f"""Extract the most important keywords and topics from this text that would be useful for finding educational videos. Return only the keywords separated by commas:

Text: {text[:1000]}

Keywords:"""
            
            response = self.client.generate(
                model='command',
                prompt=prompt,
                max_tokens=50,
                temperature=0.3,
                stop_sequences=['\n']
            )
            
            keywords_text = response.generations[0].text.strip()
            keywords = [kw.strip() for kw in keywords_text.split(',') if kw.strip()]
            
            return keywords[:10]  # Limit to 10 keywords
            
        except Exception as e:
            logger.error(f"Keyword extraction error: {str(e)}")
            return self._extract_simple_keywords(text)
    
    def _extract_simple_keywords(self, text: str) -> List[str]:
        """Simple keyword extraction fallback"""
        import re
        
        # Remove common words
        stop_words = {
            'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 
            'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 
            'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
            'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they'
        }
        
        # Extract words
        words = re.findall(r'\b[a-zA-Z]{3,}\b', text.lower())
        
        # Filter and count
        word_freq = {}
        for word in words:
            if word not in stop_words and len(word) > 2:
                word_freq[word] = word_freq.get(word, 0) + 1
        
        # Return top keywords
        sorted_words = sorted(word_freq.items(), key=lambda x: x[1], reverse=True)
        return [word for word, freq in sorted_words[:10]]
    
    def _simple_summarize(self, text: str, max_length: int = 200) -> str:
        """Simple text summarization fallback"""
        sentences = text.split('.')
        
        if len(sentences) <= 3:
            return text
        
        # Take first few sentences that fit within max_length
        summary = ""
        for sentence in sentences[:5]:
            sentence = sentence.strip()
            if sentence and len(summary + sentence) < max_length:
                summary += sentence + ". "
            else:
                break
        
        return summary.strip() or text[:max_length] + "..."
    
    async def generate_video_search_query(self, summary: str, keywords: List[str]) -> str:
        """Generate optimized search query for YouTube"""
        try:
            if not self.is_available():
                return f"{' '.join(keywords[:3])} tutorial"
            
            prompt = f"""Based on this summary and keywords, create a short search query (3-5 words) that would find the best educational videos on YouTube:

Summary: {summary[:200]}
Keywords: {', '.join(keywords[:5])}

Search query:"""
            
            response = self.client.generate(
                model='command',
                prompt=prompt,
                max_tokens=20,
                temperature=0.3,
                stop_sequences=['\n']
            )
            
            query = response.generations[0].text.strip()
            return query or f"{' '.join(keywords[:3])} tutorial"
            
        except Exception as e:
            logger.error(f"Query generation error: {str(e)}")
            return f"{' '.join(keywords[:3])} tutorial"

# Global instance with integrated API key
cohere_ai = CohereAI()
