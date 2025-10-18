# app/services/document_indexer.py
"""
Service for creating FAISS indexes from documents using LangChain and OpenAI embeddings
"""
import os
import json
from pathlib import Path
from datetime import datetime
from typing import Optional, Dict, Any

from langchain_openai import OpenAIEmbeddings
from langchain_community.vectorstores import FAISS
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain.schema import Document as LangchainDocument

from app.services.pdf_extractor import PDFExtractor


class DocumentIndexer:
    """Create and manage FAISS indexes for documents"""

    def __init__(self, openai_api_key: Optional[str] = None):
        """
        Initialize the indexer with OpenAI embeddings

        Args:
            openai_api_key: OpenAI API key (defaults to environment variable)
        """
        api_key = openai_api_key or os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise ValueError("OPENAI_API_KEY is not set")

        self.embeddings = OpenAIEmbeddings(
            openai_api_key=api_key,
            model="text-embedding-3-large"  # High quality embeddings for better search
        )

        self.text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=1000,
            chunk_overlap=200,
            length_function=len,
            separators=["\n\n", "\n", ".", "!", "?", ",", " ", ""]
        )

    def index_document(
        self,
        document_id: str,
        pdf_path: str,
        index_dir: str
    ) -> Dict[str, Any]:
        """
        Create FAISS index for a PDF document

        Args:
            document_id: Unique document identifier
            pdf_path: Path to the PDF file
            index_dir: Directory where the index will be saved

        Returns:
            Dict with indexing results:
                - chunk_count: Number of text chunks created
                - index_path: Path to the saved index
                - metadata: Additional metadata

        Raises:
            Exception: If indexing fails
        """
        try:
            # 1. Extract text from PDF
            pdf_extractor = PDFExtractor()
            document_text = pdf_extractor.extract_text(pdf_path)

            if not document_text or len(document_text.strip()) < 10:
                raise ValueError("PDF contains no readable text or text is too short")

            # 2. Split text into chunks
            chunks = self.text_splitter.split_text(document_text)

            if not chunks:
                raise ValueError("Failed to split document into chunks")

            # 3. Create LangChain documents with metadata
            docs = [
                LangchainDocument(
                    page_content=chunk,
                    metadata={
                        "document_id": document_id,
                        "chunk_id": i,
                        "total_chunks": len(chunks)
                    }
                )
                for i, chunk in enumerate(chunks)
            ]

            # 4. Create FAISS index from documents
            vectorstore = FAISS.from_documents(docs, self.embeddings)

            # 5. Create index directory
            index_path = Path(index_dir)
            index_path.mkdir(parents=True, exist_ok=True)

            # 6. Save the index
            vectorstore.save_local(str(index_path))

            # 7. Save metadata
            metadata = {
                "document_id": document_id,
                "chunk_count": len(chunks),
                "indexed_at": datetime.utcnow().isoformat(),
                "embedding_model": "text-embedding-3-large",
                "text_length": len(document_text),
                "pdf_path": pdf_path
            }

            metadata_path = index_path / "metadata.json"
            with open(metadata_path, "w", encoding="utf-8") as f:
                json.dump(metadata, f, indent=2, ensure_ascii=False)

            return {
                "chunk_count": len(chunks),
                "index_path": str(index_path),
                "metadata": metadata
            }

        except Exception as e:
            raise Exception(f"Failed to index document: {str(e)}")

    @staticmethod
    def load_index(index_path: str, openai_api_key: Optional[str] = None) -> FAISS:
        """
        Load a FAISS index from disk

        Args:
            index_path: Path to the index directory
            openai_api_key: OpenAI API key

        Returns:
            FAISS vectorstore

        Raises:
            Exception: If loading fails
        """
        api_key = openai_api_key or os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise ValueError("OPENAI_API_KEY is not set")

        embeddings = OpenAIEmbeddings(
            openai_api_key=api_key,
            model="text-embedding-3-large"  # High quality embeddings for better search
        )

        try:
            vectorstore = FAISS.load_local(
                index_path,
                embeddings,
                allow_dangerous_deserialization=True
            )
            return vectorstore
        except Exception as e:
            raise Exception(f"Failed to load FAISS index: {str(e)}")

    def query_index(
        self,
        index_path: str,
        query: str,
        k: int = 4
    ) -> list:
        """
        Query a FAISS index for similar documents

        Args:
            index_path: Path to the index directory
            query: Query text
            k: Number of results to return

        Returns:
            List of relevant document chunks
        """
        try:
            vectorstore = self.load_index(index_path)
            results = vectorstore.similarity_search(query, k=k)

            return [
                {
                    "content": doc.page_content,
                    "metadata": doc.metadata
                }
                for doc in results
            ]
        except Exception as e:
            raise Exception(f"Failed to query index: {str(e)}")

    @staticmethod
    def delete_index(index_path: str) -> bool:
        """
        Delete a FAISS index directory

        Args:
            index_path: Path to the index directory

        Returns:
            True if deleted successfully
        """
        import shutil

        path = Path(index_path)
        if path.exists() and path.is_dir():
            try:
                shutil.rmtree(path)
                return True
            except Exception as e:
                print(f"Error deleting index: {e}")
                return False
        return False
