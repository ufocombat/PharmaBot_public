# app/services/pdf_extractor.py
"""
Service for extracting text from PDF files
"""
from pathlib import Path
from pypdf import PdfReader
from typing import List, Tuple


class PDFExtractor:
    """Extract text content from PDF files"""

    @staticmethod
    def extract_text(pdf_path: str) -> str:
        """
        Extract all text from a PDF file

        Args:
            pdf_path: Path to the PDF file

        Returns:
            Extracted text as a single string

        Raises:
            FileNotFoundError: If PDF file doesn't exist
            Exception: If PDF reading fails
        """
        path = Path(pdf_path)

        if not path.exists():
            raise FileNotFoundError(f"PDF file not found: {pdf_path}")

        try:
            reader = PdfReader(str(path))

            # Extract text from all pages
            text_parts = []
            for page_num, page in enumerate(reader.pages, 1):
                page_text = page.extract_text()
                if page_text.strip():
                    text_parts.append(page_text)

            full_text = "\n\n".join(text_parts)

            return full_text

        except Exception as e:
            raise Exception(f"Failed to extract text from PDF: {str(e)}")

    @staticmethod
    def extract_text_by_pages(pdf_path: str) -> List[Tuple[int, str]]:
        """
        Extract text from PDF with page numbers

        Args:
            pdf_path: Path to the PDF file

        Returns:
            List of tuples (page_number, page_text)
        """
        path = Path(pdf_path)

        if not path.exists():
            raise FileNotFoundError(f"PDF file not found: {pdf_path}")

        try:
            reader = PdfReader(str(path))

            pages = []
            for page_num, page in enumerate(reader.pages, 1):
                page_text = page.extract_text()
                if page_text.strip():
                    pages.append((page_num, page_text))

            return pages

        except Exception as e:
            raise Exception(f"Failed to extract text from PDF: {str(e)}")

    @staticmethod
    def get_page_count(pdf_path: str) -> int:
        """Get the number of pages in a PDF file"""
        try:
            reader = PdfReader(str(pdf_path))
            return len(reader.pages)
        except Exception as e:
            raise Exception(f"Failed to read PDF: {str(e)}")
