import os
import logging
from typing import Dict, Optional
import tempfile
from pathlib import Path

logger = logging.getLogger(__name__)

class FileProcessor:
    """File processing for text extraction"""
    
    def __init__(self):
        self.supported_formats = {
            '.txt': self._process_text_file,
            '.pdf': self._process_pdf_file,
            '.docx': self._process_docx_file,
            '.doc': self._process_doc_file
        }
    
    async def process_file_async(self, file_path: str) -> str:
        """Process file asynchronously and extract text"""
        try:
            file_extension = Path(file_path).suffix.lower()
            
            if file_extension not in self.supported_formats:
                raise ValueError(f"Unsupported file format: {file_extension}")
            
            processor = self.supported_formats[file_extension]
            return processor(file_path)
            
        except Exception as e:
            logger.error(f"File processing error: {str(e)}")
            raise
    
    def _process_text_file(self, file_path: str) -> str:
        """Process plain text file"""
        try:
            with open(file_path, 'r', encoding='utf-8') as file:
                return file.read()
        except UnicodeDecodeError:
            # Try with different encoding
            with open(file_path, 'r', encoding='latin-1') as file:
                return file.read()
    
    def _process_pdf_file(self, file_path: str) -> str:
        """Process PDF file"""
        try:
            import PyPDF2
            
            text = ""
            with open(file_path, 'rb') as file:
                pdf_reader = PyPDF2.PdfReader(file)
                
                for page in pdf_reader.pages:
                    text += page.extract_text() + "\n"
            
            return text.strip()
            
        except ImportError:
            logger.warning("PyPDF2 not installed, cannot process PDF files")
            return "PDF processing not available - PyPDF2 not installed"
        except Exception as e:
            logger.error(f"PDF processing error: {str(e)}")
            return f"Error processing PDF: {str(e)}"
    
    def _process_docx_file(self, file_path: str) -> str:
        """Process DOCX file"""
        try:
            from docx import Document
            
            doc = Document(file_path)
            text = ""
            
            for paragraph in doc.paragraphs:
                text += paragraph.text + "\n"
            
            return text.strip()
            
        except ImportError:
            logger.warning("python-docx not installed, cannot process DOCX files")
            return "DOCX processing not available - python-docx not installed"
        except Exception as e:
            logger.error(f"DOCX processing error: {str(e)}")
            return f"Error processing DOCX: {str(e)}"
    
    def _process_doc_file(self, file_path: str) -> str:
        """Process DOC file (legacy Word format)"""
        try:
            import subprocess
            
            # Try to use antiword if available
            result = subprocess.run(['antiword', file_path], 
                                  capture_output=True, text=True, timeout=30)
            
            if result.returncode == 0:
                return result.stdout
            else:
                return "DOC file processing failed - antiword not available"
                
        except (subprocess.TimeoutExpired, FileNotFoundError):
            logger.warning("antiword not available, cannot process DOC files")
            return "DOC processing not available - antiword not installed"
        except Exception as e:
            logger.error(f"DOC processing error: {str(e)}")
            return f"Error processing DOC: {str(e)}"

# Global instance
file_processor = FileProcessor()
