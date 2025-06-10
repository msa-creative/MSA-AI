import os
import logging
import aiohttp
import asyncio
from typing import Dict, List
import json
import re
from datetime import datetime

logger = logging.getLogger(__name__)

class AISummarizer:
    """AI-powered text summarization using free APIs"""
    
    def __init__(self):
        # Hugging Face API (Free tier available)
        self.hf_api_key = os.environ.get('HUGGINGFACE_API_KEY')
        self.hf_api_url = "https://api-inference.huggingface.co/models/"
        
        # Cohere API (Free tier available)
        self.cohere_api_key = os.environ.get('COHERE_API_KEY')
        self.cohere_api_url = "https://api.cohere.ai/v1/"
        
        # OpenAI API (if available)
        self.openai_api_key = os.environ.get('OPENAI_API_KEY')
        self.openai_api_url = "https://api.openai.com/v1/"
        
        # Fallback to local NLTK summarization
        self.use_local_fallback = True
        
        # Initialize local summarizer as fallback
        try:
            from .summarizer import TextSummarizer
            self.local_summarizer = TextSummarizer()
        except ImportError:
            logger.warning("Local summarizer not available")
            self.local_summarizer = None
    
    def is_available(self) -> bool:
        """Check if any summarization service is available"""
        return (self.hf_api_key is not None or 
                self.cohere_api_key is not None or 
                self.openai_api_key is not None or 
                self.local_summarizer is not None)
    
    async def summarize_text(self, text: str, max_length: int = 150) -> Dict:
        """Summarize text using available AI services"""
        if not text or len(text.strip()) < 50:
            return {
                'success': False,
                'message': 'Text too short to summarize',
                'summary': text,
                'keywords': []
            }
        
        # Try different services in order of preference
        services = []
        
        if self.cohere_api_key:
            services.append(self._summarize_with_cohere)
        
        if self.hf_api_key:
            services.append(self._summarize_with_huggingface)
        
        if self.openai_api_key:
            services.append(self._summarize_with_openai)
        
        # Try each service
        for service in services:
            try:
                result = await service(text, max_length)
                if result['success']:
                    return result
            except Exception as e:
                logger.warning(f"Service failed: {str(e)}")
                continue
        
        # Fallback to local summarization
        if self.local_summarizer:
            try:
                summary = self.local_summarizer.summarize_text(text)
                keywords = self.local_summarizer.extract_keywords(text, max_keywords=10)
                
                return {
                    'success': True,
                    'summary': summary,
                    'keywords': keywords,
                    'service': 'local_nltk'
                }
            except Exception as e:
                logger.error(f"Local summarization failed: {str(e)}")
        
        return {
            'success': False,
            'message': 'All summarization services failed',
            'summary': text[:max_length] + '...' if len(text) > max_length else text,
            'keywords': []
        }
    
    async def _summarize_with_cohere(self, text: str, max_length: int) -> Dict:
        """Summarize using Cohere API (Free tier: 100 requests/month)"""
        headers = {
            'Authorization': f'Bearer {self.cohere_api_key}',
            'Content-Type': 'application/json'
        }
        
        # Cohere summarize endpoint
        data = {
            'text': text,
            'length': 'medium',
            'format': 'paragraph',
            'model': 'summarize-medium',
            'extractiveness': 'medium',
            'temperature': 0.3
        }
        
        async with aiohttp.ClientSession() as session:
            async with session.post(
                f"{self.cohere_api_url}summarize",
                headers=headers,
                json=data,
                timeout=30
            ) as response:
                if response.status == 200:
                    result = await response.json()
                    summary = result.get('summary', '')
                    
                    # Extract keywords using Cohere
                    keywords = await self._extract_keywords_cohere(text)
                    
                    return {
                        'success': True,
                        'summary': summary,
                        'keywords': keywords,
                        'service': 'cohere'
                    }
                else:
                    error_text = await response.text()
                    logger.error(f"Cohere API error: {response.status} - {error_text}")
                    return {'success': False, 'message': f'Cohere API error: {response.status}'}
    
    async def _extract_keywords_cohere(self, text: str) -> List[str]:
        """Extract keywords using Cohere API"""
        try:
            headers = {
                'Authorization': f'Bearer {self.cohere_api_key}',
                'Content-Type': 'application/json'
            }
            
            # Use Cohere's generate endpoint for keyword extraction
            data = {
                'model': 'command-light',
                'prompt': f"Extract the 10 most important keywords from this text:\n\n{text}\n\nKeywords:",
                'max_tokens': 50,
                'temperature': 0.1,
                'stop_sequences': ['\n']
            }
            
            async with aiohttp.ClientSession() as session:
                async with session.post(
                    f"{self.cohere_api_url}generate",
                    headers=headers,
                    json=data,
                    timeout=15
                ) as response:
                    if response.status == 200:
                        result = await response.json()
                        keywords_text = result.get('generations', [{}])[0].get('text', '')
                        
                        # Parse keywords from response
                        keywords = [kw.strip() for kw in keywords_text.split(',')]
                        return [kw for kw in keywords if kw and len(kw) > 2][:10]
        except Exception as e:
            logger.warning(f"Keyword extraction failed: {str(e)}")
        
        return []
    
    async def _summarize_with_huggingface(self, text: str, max_length: int) -> Dict:
        """Summarize using Hugging Face API (Free tier available)"""
        headers = {
            'Authorization': f'Bearer {self.hf_api_key}',
            'Content-Type': 'application/json'
        }
        
        # Use BART or T5 model for summarization
        model = "facebook/bart-large-cnn"  # Good for summarization
        
        data = {
            'inputs': text,
            'parameters': {
                'max_length': max_length,
                'min_length': 30,
                'do_sample': False
            }
        }
        
        async with aiohttp.ClientSession() as session:
            async with session.post(
                f"{self.hf_api_url}{model}",
                headers=headers,
                json=data,
                timeout=30
            ) as response:
                if response.status == 200:
                    result = await response.json()
                    
                    if isinstance(result, list) and len(result) > 0:
                        summary = result[0].get('summary_text', '')
                        
                        # Extract keywords using a separate model
                        keywords = await self._extract_keywords_huggingface(text)
                        
                        return {
                            'success': True,
                            'summary': summary,
                            'keywords': keywords,
                            'service': 'huggingface'
                        }
                else:
                    error_text = await response.text()
                    logger.error(f"Hugging Face API error: {response.status} - {error_text}")
                    return {'success': False, 'message': f'Hugging Face API error: {response.status}'}
    
    async def _extract_keywords_huggingface(self, text: str) -> List[str]:
        """Extract keywords using Hugging Face NER model"""
        try:
            headers = {
                'Authorization': f'Bearer {self.hf_api_key}',
                'Content-Type': 'application/json'
            }
            
            # Use NER model to extract entities as keywords
            model = "dbmdz/bert-large-cased-finetuned-conll03-english"
            
            data = {'inputs': text}
            
            async with aiohttp.ClientSession() as session:
                async with session.post(
                    f"{self.hf_api_url}{model}",
                    headers=headers,
                    json=data,
                    timeout=15
                ) as response:
                    if response.status == 200:
                        result = await response.json()
                        
                        # Extract unique entities as keywords
                        keywords = []
                        for entity in result:
                            if entity.get('score', 0) > 0.5:  # High confidence only
                                word = entity.get('word', '').replace('##', '')
                                if word and len(word) > 2 and word not in keywords:
                                    keywords.append(word)
                        
                        return keywords[:10]
        except Exception as e:
            logger.warning(f"Keyword extraction failed: {str(e)}")
        
        return []
    
    async def _summarize_with_openai(self, text: str, max_length: int) -> Dict:
        """Summarize using OpenAI API (if available)"""
        headers = {
            'Authorization': f'Bearer {self.openai_api_key}',
            'Content-Type': 'application/json'
        }
        
        # Use GPT-3.5-turbo for summarization
        data = {
            'model': 'gpt-3.5-turbo',
            'messages': [
                {
                    'role': 'system',
                    'content': 'You are a helpful assistant that summarizes text concisely and extracts key topics.'
                },
                {
                    'role': 'user',
                    'content': f'Please summarize the following text in about {max_length} characters and extract 5-10 key topics:\n\n{text}'
                }
            ],
            'max_tokens': max_length // 2,
            'temperature': 0.3
        }
        
        async with aiohttp.ClientSession() as session:
            async with session.post(
                f"{self.openai_api_url}chat/completions",
                headers=headers,
                json=data,
                timeout=30
            ) as response:
                if response.status == 200:
                    result = await response.json()
                    
                    content = result['choices'][0]['message']['content']
                    
                    # Try to separate summary and keywords
                    lines = content.split('\n')
                    summary = lines[0]
                    keywords = []
                    
                    for line in lines[1:]:
                        if 'keyword' in line.lower() or 'topic' in line.lower():
                            # Extract keywords from the line
                            words = re.findall(r'\b[A-Za-z]{3,}\b', line)
                            keywords.extend(words[:5])
                    
                    return {
                        'success': True,
                        'summary': summary,
                        'keywords': keywords[:10],
                        'service': 'openai'
                    }
                else:
                    error_text = await response.text()
                    logger.error(f"OpenAI API error: {response.status} - {error_text}")
                    return {'success': False, 'message': f'OpenAI API error: {response.status}'}

# Global instance
ai_summarizer = AISummarizer()
