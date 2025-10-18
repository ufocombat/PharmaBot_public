"""
OTK (Quality Control) Service
Handles verification of Q&A answers using Claude AI
"""
import logging
import asyncio
import time
from typing import List, Tuple, Optional, Dict
from datetime import datetime
from sqlalchemy.orm import Session
from anthropic import Anthropic

from app.core.config import settings
from app.models.otk_check import OtkCheck, OtkResult, OtkStatus, OtkVerdict
from app.models.document import Document
from app.services.pdf_extractor import PDFExtractor
from app.services.google_sheets import GoogleSheetsService

logger = logging.getLogger(__name__)


class OtkService:
    """Service for running OTK quality checks on Q&A answers"""

    def __init__(self, db: Session):
        self.db = db
        self.anthropic_client = None
        if hasattr(settings, 'ANTHROPIC_API_KEY') and settings.ANTHROPIC_API_KEY:
            self.anthropic_client = Anthropic(api_key=settings.ANTHROPIC_API_KEY)
        else:
            logger.warning("ANTHROPIC_API_KEY not configured, OTK service will not be available")

    def is_available(self) -> bool:
        """Check if OTK service is available"""
        return self.anthropic_client is not None

    async def verify_answer(
        self,
        question: str,
        answer: str,
        document_text: str,
        model: str = "claude-sonnet-4-20250514"
    ) -> Tuple[OtkVerdict, str, Optional[str]]:
        """
        Verify a single answer using Claude AI

        Args:
            question: The question text
            answer: The proposed answer to verify
            document_text: Full document text for reference
            model: Claude model to use

        Returns:
            Tuple of (verdict, raw_verdict, corrected_answer)
        """
        if not self.anthropic_client:
            raise ValueError("Claude API not configured")

        # ✅ NO TRUNCATION - send full document to Claude
        # Claude 4 Sonnet supports 200K tokens context
        logger.info(f"📄 Документ для ОТК: {len(document_text)} символов")

        # Build the verification prompt
        prompt = self._build_verification_prompt(question, answer, document_text)

        # Log the full prompt being sent to Claude
        logger.info(f"\n{'🔥' * 80}")
        logger.info(f"📨 ПРОМПТ ДЛЯ CLAUDE ОТК (модель: {model}):")
        logger.info(f"{'🔥' * 80}")
        logger.info(f"Длина промпта: {len(prompt)} символов")
        logger.info(f"Вопрос: {question}")
        logger.info(f"Ответ ChatGPT: {answer}")
        logger.info(f"{'🔥' * 80}\n")

        try:
            # Call Claude API with increased token limit for detailed comments
            response = self.anthropic_client.messages.create(
                model=model,
                max_tokens=500,  # ✅ Increased from 200 to 500 for detailed feedback
                temperature=0,
                messages=[
                    {"role": "user", "content": prompt}
                ]
            )

            raw_verdict = response.content[0].text.strip()

            # Log Claude's response
            logger.info(f"\n{'💬' * 80}")
            logger.info(f"✨ ОТВЕТ ОТ CLAUDE ОТК:")
            logger.info(f"{'💬' * 80}")
            logger.info(raw_verdict)
            logger.info(f"{'💬' * 80}\n")

            # Parse the verdict
            verdict, corrected_answer = self._parse_verdict(raw_verdict)

            return verdict, raw_verdict, corrected_answer

        except Exception as e:
            logger.error(f"Error calling Claude API: {e}", exc_info=True)
            raise

    def _build_verification_prompt(self, question: str, answer: str, document_text: str) -> str:
        """Build the prompt for Claude to verify an answer"""
        return f"""Ты эксперт отдела технического контроля (ОТК) медицинской документации.

ПОЛНЫЙ ТЕКСТ ИНСТРУКЦИИ К ПРЕПАРАТУ:
{document_text}

ВОПРОС:
{question}

ОТВЕТ ОТ ChatGPT:
{answer}

ЗАДАЧА:
Проанализируй ответ от ChatGPT и сверь его с текстом инструкции. Дай экспертную оценку.

ФОРМАТ ОТВЕТА:

1. Если ответ ПОЛНОСТЬЮ ПРАВИЛЬНЫЙ и точно соответствует инструкции:
   Напиши: "ОК"

2. Если ответ НЕПОЛНЫЙ или можно ДОПОЛНИТЬ важной информацией:
   Напиши: "ДОПОЛНИТЬ (твой расширенный ответ с дополнениями)"

3. Если ответ НЕТОЧНЫЙ или содержит ОШИБКИ:
   Напиши: "ОШИБКА (правильный ответ с объяснением)"

4. Если информация действительно отсутствует в инструкции:
   Напиши: "ОК"

ТРЕБОВАНИЯ:
- Будь конструктивным и полезным
- Если ответ неполный - предложи дополнения из текста инструкции
- Если есть ошибки - объясни, в чём именно ошибка
- Давай развёрнутые комментарии, а не просто "правильно/неправильно"
- Цитируй конкретные места из инструкции при необходимости

ПРИМЕРЫ ПРАВИЛЬНЫХ ОТВЕТОВ:

"ОК"

"ДОПОЛНИТЬ (Семаглутид. Стоит также отметить, что это аналог человеческого глюкагоноподобного пептида-1 (ГПП-1) с 94% гомологией последовательности)"

"ОШИБКА (В инструкции указан код A10BJ06, а не A10BJ05. Это важно для правильной классификации препарата в базах данных)"

"ДОПОЛНИТЬ (Не указано в инструкции напрямую, но можно уточнить, что препарат относится к группе агонистов рецепторов ГПП-1)"

ВЕРДИКТ ОТК:"""

    def _parse_verdict(self, raw_verdict: str) -> Tuple[OtkVerdict, Optional[str]]:
        """
        Parse Claude's verdict into structured format

        Returns:
            Tuple of (verdict_enum, corrected_answer)
        """
        raw_verdict = raw_verdict.strip()

        # Check for "OK" verdict
        if raw_verdict.upper() == "ОК" or raw_verdict.upper() == "OK":
            return OtkVerdict.OK, None

        # Check for "ДОПОЛНИТЬ" (supplement/add) verdict - treat as OK with comment
        if "ДОПОЛНИТЬ" in raw_verdict.upper() or "SUPPLEMENT" in raw_verdict.upper():
            # Extract supplementary comment from parentheses
            if "(" in raw_verdict and ")" in raw_verdict:
                start = raw_verdict.index("(") + 1
                end = raw_verdict.rindex(")")  # Use rindex to get last closing parenthesis
                supplement = raw_verdict[start:end].strip()
                # Return OK but save the supplement as a comment
                return OtkVerdict.OK, f"✓ + Дополнение: {supplement}"
            else:
                return OtkVerdict.OK, "✓ Можно дополнить (детали отсутствуют)"

        # Check for "ERROR" verdict with correction
        if "ОШИБКА" in raw_verdict.upper() or "ERROR" in raw_verdict.upper():
            # Extract corrected answer from parentheses
            if "(" in raw_verdict and ")" in raw_verdict:
                start = raw_verdict.index("(") + 1
                end = raw_verdict.rindex(")")  # Use rindex to get last closing parenthesis
                corrected_answer = raw_verdict[start:end].strip()
                return OtkVerdict.ERROR, corrected_answer
            else:
                # Error but no correction provided
                return OtkVerdict.ERROR, None

        # Unknown format - mark as not checked
        logger.warning(f"Unknown verdict format: {raw_verdict}")
        return OtkVerdict.NOT_CHECKED, None

    async def run_otk_check(
        self,
        check_id: str,
        document_id: str,
        questions_and_answers: List[Tuple[str, str]],
        document_text: str,
        google_sheet_id: Optional[str] = None,
        model: str = "claude-sonnet-4-20250514"
    ) -> None:
        """
        Run OTK check for all Q&A pairs

        This is an async background task that updates the database as it progresses.

        Args:
            check_id: ID of the OtkCheck record
            document_id: ID of the document
            questions_and_answers: List of (question, answer) tuples
            document_text: Full document text
            google_sheet_id: Google Sheets ID for updating results
            model: Claude model to use
        """
        logger.info(f"Starting OTK check {check_id} for document {document_id} with {len(questions_and_answers)} questions")

        check = self.db.query(OtkCheck).filter(OtkCheck.id == check_id).first()
        if not check:
            logger.error(f"OtkCheck {check_id} not found")
            return

        try:
            # Update status to running
            check.status = OtkStatus.RUNNING
            check.total_questions = len(questions_and_answers)
            self.db.commit()

            start_time = time.time()
            results = []

            # Process each Q&A pair
            for idx, (question, answer) in enumerate(questions_and_answers):
                question_start = time.time()

                try:
                    # Update current question
                    check.current_question = question
                    check.processed_questions = idx
                    self.db.commit()

                    # Verify the answer
                    verdict, raw_verdict, corrected_answer = await self.verify_answer(
                        question=question,
                        answer=answer,
                        document_text=document_text,
                        model=model
                    )

                    question_time = time.time() - question_start

                    # Create result record
                    result = OtkResult(
                        check_id=check_id,
                        question_index=idx,
                        question_text=question,
                        original_answer=answer,
                        verdict=verdict,
                        raw_verdict=raw_verdict,
                        corrected_answer=corrected_answer,
                        claude_model=model,
                        processing_time=question_time
                    )
                    self.db.add(result)
                    results.append(result)

                    # Update counters
                    if verdict == OtkVerdict.OK:
                        check.ok_count += 1
                    elif verdict == OtkVerdict.ERROR:
                        check.error_count += 1
                    else:
                        check.not_checked_count += 1

                    self.db.commit()

                    logger.debug(f"Processed question {idx + 1}/{len(questions_and_answers)}: {verdict}")

                    # Rate limiting: wait 0.5 seconds between requests
                    await asyncio.sleep(0.5)

                except Exception as e:
                    logger.error(f"Error processing question {idx}: {e}", exc_info=True)

                    # Create error result
                    result = OtkResult(
                        check_id=check_id,
                        question_index=idx,
                        question_text=question,
                        original_answer=answer,
                        verdict=OtkVerdict.NOT_CHECKED,
                        error_message=str(e),
                        claude_model=model
                    )
                    self.db.add(result)
                    check.not_checked_count += 1
                    self.db.commit()

            # Calculate final statistics
            total_time = time.time() - start_time
            check.processed_questions = len(questions_and_answers)
            check.total_processing_time = total_time
            check.avg_time_per_question = total_time / len(questions_and_answers) if questions_and_answers else 0
            check.completed_at = datetime.utcnow()
            check.status = OtkStatus.COMPLETED
            self.db.commit()

            logger.info(f"Completed OTK check {check_id}: {check.ok_count} OK, {check.error_count} ERROR, {check.not_checked_count} NOT_CHECKED in {total_time:.2f}s")

            # Update Google Sheets if available
            if google_sheet_id:
                try:
                    await self._update_google_sheet(google_sheet_id, results, check)
                except Exception as e:
                    logger.error(f"Error updating Google Sheet: {e}", exc_info=True)

        except Exception as e:
            logger.error(f"Critical error in OTK check {check_id}: {e}", exc_info=True)
            check.status = OtkStatus.ERROR
            check.error_message = str(e)
            check.completed_at = datetime.utcnow()
            self.db.commit()

    async def _update_google_sheet(
        self,
        spreadsheet_id: str,
        results: List[OtkResult],
        check: OtkCheck
    ) -> None:
        """
        Update Google Sheets with OTK results

        Adds OTK results to column E and comparison formula to column F
        """
        logger.info(f"Updating Google Sheet {spreadsheet_id} with OTK results")

        google_service = GoogleSheetsService()
        google_service._initialize_service()

        if not google_service.initialized:
            logger.warning("Google Sheets service not initialized, skipping update")
            return

        # Prepare OTK results for column E (starting from E2)
        otk_column_values = [["ОТК результат"]]  # Header in E1

        for result in sorted(results, key=lambda r: r.question_index):
            if result.verdict == OtkVerdict.OK:
                cell_value = "✓ ОК"
            elif result.verdict == OtkVerdict.ERROR:
                corrected = result.corrected_answer or "см. оригинал"
                cell_value = f"❌ ОШИБКА ({corrected})"
            else:
                cell_value = "⚠️ Не проверено"

            otk_column_values.append([cell_value])

        # Update column E
        google_service.sheets_service.spreadsheets().values().update(
            spreadsheetId=spreadsheet_id,
            range=f"E1:E{len(otk_column_values)}",
            valueInputOption='USER_ENTERED',
            body={'values': otk_column_values}
        ).execute()

        # Add comparison formulas to column F
        # Formula: =IF(E2="✓ ОК", "✓ ОК", IF(LEFT(E2,2)="❌", "❌ НЕСООТВЕТСТВИЕ", ""))
        comparison_formulas = [["Сравнение"]]  # Header in F1

        for i in range(2, len(otk_column_values) + 1):
            formula = f'=IF(E{i}="✓ ОК", "✓ ОК", IF(LEFT(E{i},2)="❌", "❌ НЕСООТВЕТСТВИЕ", ""))'
            comparison_formulas.append([formula])

        google_service.sheets_service.spreadsheets().values().update(
            spreadsheetId=spreadsheet_id,
            range=f"F1:F{len(comparison_formulas)}",
            valueInputOption='USER_ENTERED',
            body={'values': comparison_formulas}
        ).execute()

        # Mark as updated in database
        check.google_sheet_updated = True
        check.google_sheet_column = "E"
        self.db.commit()

        logger.info(f"✅ Google Sheet updated with {len(results)} OTK results")

    def get_questions_from_google_sheet(self, spreadsheet_id: str) -> List[Tuple[str, str]]:
        """
        Fetch Q&A pairs from Google Sheets

        Returns:
            List of (question, answer) tuples
        """
        logger.info(f"Fetching Q&A pairs from Google Sheet {spreadsheet_id}")

        google_service = GoogleSheetsService()
        google_service._initialize_service()

        if not google_service.initialized:
            raise ValueError("Google Sheets service not initialized")

        # Read columns A (questions) and B (answers)
        result = google_service.sheets_service.spreadsheets().values().get(
            spreadsheetId=spreadsheet_id,
            range='A2:B1000'  # Skip header row, read up to 1000 rows
        ).execute()

        values = result.get('values', [])

        if not values:
            logger.warning("No data found in Google Sheet")
            return []

        # Convert to list of tuples
        qa_pairs = []
        for row in values:
            if len(row) >= 2:
                question = row[0].strip()
                answer = row[1].strip()
                if question and answer:  # Skip empty rows
                    qa_pairs.append((question, answer))

        logger.info(f"Fetched {len(qa_pairs)} Q&A pairs from Google Sheet")
        return qa_pairs
