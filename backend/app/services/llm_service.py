# app/services/llm_service.py
"""
LLM Service for generating responses using ChatGPT
"""
import os
import json
import logging
import time
from pathlib import Path
from typing import Optional
from openai import OpenAI

# Configure logging
logger = logging.getLogger(__name__)


def load_llm_model() -> str:
    """Load LLM model from settings file or return default"""
    settings_file = Path(__file__).resolve().parent.parent / "config" / "model_settings.json"
    if settings_file.exists():
        try:
            with open(settings_file, 'r') as f:
                data = json.load(f)
                return data.get("llm_model", "gpt-4o-mini")
        except Exception:
            pass
    return "gpt-4o-mini"


class LLMService:
    """Service for LLM operations using OpenAI API"""

    def __init__(self, openai_api_key: Optional[str] = None):
        """
        Initialize LLM service with OpenAI client

        Args:
            openai_api_key: OpenAI API key
        """
        api_key = openai_api_key or os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise ValueError("OPENAI_API_KEY is not set")

        self.client = OpenAI(api_key=api_key)
        self.model = load_llm_model()  # Load from settings
        self.temperature = 1.0  # Default temperature for gpt-4o-mini

    def generate_response(self, prompt: str) -> str:
        """
        Generate response from LLM using the provided prompt

        Args:
            prompt: The formatted prompt with context and question

        Returns:
            LLM generated response text
        """
        try:
            logger.info("=" * 80)
            logger.info("🤖 LLM ЗАПРОС НАЧАТ")
            logger.info("=" * 80)
            logger.info(f"Модель: {self.model}")
            logger.info(f"Temperature: {self.temperature}")
            logger.info(f"Длина промпта: {len(prompt)} символов")

            start_time = time.time()

            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "user", "content": prompt}
                ],
                temperature=self.temperature
            )

            request_time = time.time() - start_time

            # Get response content
            response_content = response.choices[0].message.content

            # Log response details
            logger.info("\n" + "=" * 80)
            logger.info("💬 ОТВЕТ ОТ LLM")
            logger.info("=" * 80)
            logger.info(f"⏱️  Время запроса: {request_time:.2f} сек")
            logger.info(f"📊 Длина ответа: {len(response_content)} символов")

            # Log token usage if available
            if hasattr(response, 'usage') and response.usage:
                logger.info(f"🎫 Использовано токенов:")
                logger.info(f"   - Prompt: {response.usage.prompt_tokens}")
                logger.info(f"   - Completion: {response.usage.completion_tokens}")
                logger.info(f"   - Total: {response.usage.total_tokens}")

            # Log FULL RESPONSE from LLM
            logger.info(f"\n{'💬' * 80}")
            logger.info("✨ ПОЛНЫЙ ОТВЕТ ОТ LLM:")
            logger.info(f"{'💬' * 80}")
            logger.info(response_content)
            logger.info(f"{'💬' * 80}\n")

            return response_content

        except Exception as e:
            logger.error(f"❌ Ошибка LLM запроса: {str(e)}")
            raise Exception(f"LLM API call failed: {str(e)}")

    def generate_response_with_history(
        self,
        prompt: str,
        chat_history: list = None
    ) -> str:
        """
        Generate response with chat history for context

        Args:
            prompt: Current user question with RAG context
            chat_history: List of previous messages [{"role": "user/assistant", "content": "..."}]

        Returns:
            LLM generated response
        """
        try:
            messages = chat_history or []
            messages.append({"role": "user", "content": prompt})

            response = self.client.chat.completions.create(
                model=self.model,
                messages=messages,
                temperature=self.temperature
            )

            return response.choices[0].message.content

        except Exception as e:
            raise Exception(f"LLM API call with history failed: {str(e)}")
