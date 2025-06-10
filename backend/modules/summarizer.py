import logging
import re
from typing import List, Dict
from collections import Counter
import nltk
from nltk.tokenize import sent_tokenize, word_tokenize
from nltk.corpus import stopwords
from nltk.stem import PorterStemmer

# Download required NLTK data
try:
    nltk.data.find('tokenizers/punkt')
except LookupError:
    nltk.download('punkt')

try:
    nltk.data.find('corpora/stopwords')
except LookupError:
    nltk.download('stopwords')

logger = logging.getLogger(__name__)

class TextSummarizer:
    """Handles text summarization using extractive methods"""
    
    def __init__(self):
        self.stop_words = set(stopwords.words('english'))
        self.stemmer = PorterStemmer()
        self.min_sentence_length = 10
        self.max_summary_sentences = 3
    
    def summarize_text(self, text: str, max_sentences: int = 3) -> str:
        """
        Summarize text using extractive summarization
        
        Args:
            text: Input text to summarize
            max_sentences: Maximum number of sentences in summary
            
        Returns:
            Summarized text
        """
        try:
            if not text or len(text.strip()) < 50:
                return "Text too short to summarize effectively."
            
            # Clean and preprocess text
            cleaned_text = self._clean_text(text)
            
            # Split into sentences
            sentences = sent_tokenize(cleaned_text)
            
            if len(sentences) <= max_sentences:
                return cleaned_text
            
            # Score sentences
            sentence_scores = self._score_sentences(sentences)
            
            # Select top sentences
            top_sentences = self._select_top_sentences(
                sentences, sentence_scores, max_sentences
            )
            
            # Join and return summary
            summary = ' '.join(top_sentences)
            
            logger.info(f"Generated summary with {len(top_sentences)} sentences")
            return summary
            
        except Exception as e:
            logger.error(f"Error in text summarization: {str(e)}")
            return "Error occurred during text summarization."
    
    def _clean_text(self, text: str) -> str:
        """Clean and preprocess text"""
        # Remove extra whitespace and newlines
        text = re.sub(r'\s+', ' ', text)
        
        # Remove special characters but keep punctuation
        text = re.sub(r'[^\w\s.,!?;:]', ' ', text)
        
        return text.strip()
    
    def _score_sentences(self, sentences: List[str]) -> Dict[int, float]:
        """Score sentences based on word frequency and position"""
        # Calculate word frequencies
        word_freq = self._calculate_word_frequencies(sentences)
        
        sentence_scores = {}
        
        for i, sentence in enumerate(sentences):
            if len(sentence.split()) < self.min_sentence_length:
                sentence_scores[i] = 0
                continue
            
            words = word_tokenize(sentence.lower())
            words = [word for word in words if word.isalnum() and word not in self.stop_words]
            
            # Calculate sentence score based on word frequencies
            score = 0
            for word in words:
                stemmed_word = self.stemmer.stem(word)
                if stemmed_word in word_freq:
                    score += word_freq[stemmed_word]
            
            # Normalize by sentence length
            if len(words) > 0:
                score = score / len(words)
            
            # Boost score for sentences at the beginning (often contain important info)
            if i < len(sentences) * 0.3:
                score *= 1.2
            
            sentence_scores[i] = score
        
        return sentence_scores
    
    def _calculate_word_frequencies(self, sentences: List[str]) -> Dict[str, float]:
        """Calculate word frequencies across all sentences"""
        word_count = Counter()
        
        for sentence in sentences:
            words = word_tokenize(sentence.lower())
            words = [word for word in words if word.isalnum() and word not in self.stop_words]
            
            # Stem words for better matching
            stemmed_words = [self.stemmer.stem(word) for word in words]
            word_count.update(stemmed_words)
        
        # Convert to frequencies
        max_freq = max(word_count.values()) if word_count else 1
        word_freq = {word: count / max_freq for word, count in word_count.items()}
        
        return word_freq
    
    def _select_top_sentences(self, sentences: List[str], scores: Dict[int, float], 
                            max_sentences: int) -> List[str]:
        """Select top scoring sentences while maintaining order"""
        # Sort by score and select top sentences
        sorted_indices = sorted(scores.keys(), key=lambda x: scores[x], reverse=True)
        top_indices = sorted_indices[:max_sentences]
        
        # Sort selected indices to maintain original order
        top_indices.sort()
        
        return [sentences[i] for i in top_indices]
    
    def extract_keywords(self, text: str, max_keywords: int = 10) -> List[str]:
        """Extract key terms from text"""
        try:
            words = word_tokenize(text.lower())
            words = [word for word in words if word.isalnum() and word not in self.stop_words]
            
            # Stem words and count frequencies
            stemmed_words = [self.stemmer.stem(word) for word in words]
            word_freq = Counter(stemmed_words)
            
            # Get most common words
            keywords = [word for word, _ in word_freq.most_common(max_keywords)]
            
            return keywords
            
        except Exception as e:
            logger.error(f"Error extracting keywords: {str(e)}")
            return []
