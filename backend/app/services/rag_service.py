# app/services/rag_service.py
"""
RAG Service for retrieving relevant document chunks and generating responses
"""
import os
import json
import logging
import time
from typing import List, Dict, Any, Optional
from pathlib import Path

from langchain_openai import OpenAIEmbeddings
from langchain_community.vectorstores import FAISS

# Configure logging
logger = logging.getLogger(__name__)


def load_embedding_model() -> str:
    """Load embedding model from settings file or return default"""
    settings_file = Path(__file__).resolve().parent.parent / "config" / "model_settings.json"
    if settings_file.exists():
        try:
            with open(settings_file, 'r') as f:
                data = json.load(f)
                return data.get("embedding_model", "text-embedding-3-large")
        except Exception:
            pass
    return "text-embedding-3-large"


class RAGService:
    """Service for RAG (Retrieval-Augmented Generation) operations"""

    def __init__(self, openai_api_key: Optional[str] = None):
        """
        Initialize RAG service with OpenAI embeddings

        Args:
            openai_api_key: OpenAI API key for embeddings
        """
        api_key = openai_api_key or os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise ValueError("OPENAI_API_KEY is not set")

        self.embeddings = OpenAIEmbeddings(
            openai_api_key=api_key,
            model=load_embedding_model()  # Load from settings
        )

    def get_relevant_chunks(
        self,
        index_path: str,
        query: str,
        k: int = 3
    ) -> List[Dict[str, Any]]:
        """
        Retrieve relevant document chunks for a query

        Args:
            index_path: Path to FAISS index directory
            query: User's question
            k: Number of chunks to retrieve

        Returns:
            List of relevant chunks with metadata and similarity scores
        """
        start_time = time.time()

        try:
            logger.info("=" * 80)
            logger.info(f"🔍 RAG ПОИСК НАЧАТ")
            logger.info(f"Вопрос: {query}")
            logger.info(f"Количество чанков для поиска: {k}")
            logger.info(f"Путь к индексу: {index_path}")

            # Load FAISS index
            load_start = time.time()
            vectorstore = FAISS.load_local(
                index_path,
                self.embeddings,
                allow_dangerous_deserialization=True
            )
            load_time = time.time() - load_start
            logger.info(f"✅ FAISS индекс загружен за {load_time:.2f} сек")

            # Search for relevant documents with scores
            search_start = time.time()
            results_with_scores = vectorstore.similarity_search_with_score(query, k=k)
            search_time = time.time() - search_start
            logger.info(f"✅ Векторный поиск выполнен за {search_time:.2f} сек")

            # Format results with scores
            chunks = []
            logger.info("\n" + "=" * 80)
            logger.info(f"📋 НАЙДЕНО РЕЛЕВАНТНЫХ ФРАГМЕНТОВ: {len(results_with_scores)}")
            logger.info("=" * 80)

            for i, (doc, score) in enumerate(results_with_scores, 1):
                chunk_data = {
                    "content": doc.page_content,
                    "metadata": doc.metadata,
                    "chunk_id": doc.metadata.get("chunk_id", i),
                    "similarity_score": float(score)
                }
                chunks.append(chunk_data)

                # Log each chunk with details
                logger.info(f"\n{'─' * 80}")
                logger.info(f"[Chunk {i}/{len(results_with_scores)}] - Similarity Score: {score:.4f}")
                logger.info(f"{'─' * 80}")

                # Log metadata if available
                if doc.metadata:
                    logger.info(f"Метаданные: {json.dumps(doc.metadata, ensure_ascii=False, indent=2)}")

                # Log FULL content (not just preview)
                logger.info(f"📄 ПОЛНОЕ СОДЕРЖИМОЕ ЧАНКА:")
                logger.info(f"{doc.page_content}")
                logger.info(f"Длина текста: {len(doc.page_content)} символов")

            total_time = time.time() - start_time
            logger.info("\n" + "=" * 80)
            logger.info(f"✅ RAG ПОИСК ЗАВЕРШЕН")
            logger.info(f"⏱️  Общее время: {total_time:.2f} сек")
            logger.info(f"📊 Средний score: {sum(c['similarity_score'] for c in chunks) / len(chunks):.4f}")
            logger.info("=" * 80 + "\n")

            return chunks

        except Exception as e:
            logger.error(f"❌ Ошибка при поиске чанков: {str(e)}")
            raise Exception(f"Failed to retrieve chunks: {str(e)}")

    def format_context_for_llm(
        self,
        chunks: List[Dict[str, Any]],
        question: str,
        system_prompt_template: Optional[str] = None
    ) -> str:
        """
        Format retrieved chunks and question into a prompt for LLM

        Args:
            chunks: List of relevant document chunks
            question: User's question
            system_prompt_template: Custom system prompt template with {context} and {question} placeholders

        Returns:
            Formatted prompt string
        """
        logger.info("=" * 80)
        logger.info("📝 ФОРМИРОВАНИЕ ПРОМПТА ДЛЯ LLM")
        logger.info("=" * 80)

        # Build context from chunks
        context_parts = []
        for i, chunk in enumerate(chunks, 1):
            context_parts.append(f"[Фрагмент {i}]\n{chunk['content']}\n")

        context = "\n".join(context_parts)

        # Use custom template if provided, otherwise use default
        if system_prompt_template:
            logger.info("✅ Используется кастомный system prompt из БД")
            prompt = system_prompt_template.format(context=context, question=question)
        else:
            logger.info("ℹ️  Используется стандартный system prompt")
            # Default prompt
            prompt = f"""Ты эксперт по анализу медицинских инструкций и фармацевтических документов.

КОНТЕКСТ ИЗ ДОКУМЕНТА:
{context}

ВОПРОС ПОЛЬЗОВАТЕЛЯ:
{question}

ИНСТРУКЦИЯ:
На основе предоставленных фрагментов документа ответь на вопрос пользователя. Если информация есть в контексте - дай точный ответ. Если информации недостаточно, сообщи об этом.

ОТВЕТ:"""

        # Log prompt stats
        logger.info(f"📊 Длина промпта: {len(prompt)} символов")
        logger.info(f"📊 Количество фрагментов в контексте: {len(chunks)}")

        # Log FULL PROMPT for debugging
        logger.info(f"\n{'🔥' * 80}")
        logger.info("📨 ПОЛНЫЙ ПРОМПТ, ОТПРАВЛЯЕМЫЙ В LLM:")
        logger.info(f"{'🔥' * 80}")
        logger.info(prompt)
        logger.info(f"{'🔥' * 80}\n")

        return prompt

    def prepare_rag_request(
        self,
        index_path: str,
        question: str,
        k: int = 3,
        system_prompt_template: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Prepare complete RAG request with chunks and formatted prompt

        Args:
            index_path: Path to FAISS index
            question: User's question
            k: Number of chunks to retrieve
            system_prompt_template: Custom system prompt template from database

        Returns:
            Dict with chunks and formatted prompt
        """
        # Get relevant chunks
        chunks = self.get_relevant_chunks(index_path, question, k)

        # Format prompt with custom template if provided
        prompt = self.format_context_for_llm(chunks, question, system_prompt_template)

        return {
            "chunks": chunks,
            "prompt": prompt,
            "chunk_count": len(chunks),
            "question": question
        }
