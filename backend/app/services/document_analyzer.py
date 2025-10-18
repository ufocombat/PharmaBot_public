# app/services/document_analyzer.py
"""
Service for analyzing pharmaceutical documents using ChatGPT
"""
import json
from typing import Dict, Any, List, Optional
from app.services.rag_service import RAGService
from app.services.llm_service import LLMService


class DocumentAnalyzer:
    """Analyze pharmaceutical documents to extract key information"""

    def __init__(self, openai_api_key: str):
        self.rag_service = RAGService(openai_api_key=openai_api_key)
        self.llm_service = LLMService(openai_api_key=openai_api_key)

    def get_key_fragments(self, index_path: str, max_fragments: int = 10) -> List[str]:
        """
        Get key document fragments for analysis

        Args:
            index_path: Path to FAISS index
            max_fragments: Maximum number of fragments to retrieve

        Returns:
            List of document fragments
        """
        key_queries = [
            "торговое название препарата",
            "международное непатентованное название",
            "действующее вещество",
            "лекарственная форма",
            "фармакотерапевтическая группа",
            "показания к применению",
            "регистрационный номер",
            "производитель",
            "код АТХ"
        ]

        fragments = []
        seen_content = set()

        for query in key_queries:
            try:
                chunks = self.rag_service.get_relevant_chunks(
                    index_path=index_path,
                    query=query,
                    k=2
                )

                for chunk in chunks:
                    content = chunk['content'][:500]  # Limit fragment size

                    # Avoid duplicates
                    if content not in seen_content:
                        fragments.append(content)
                        seen_content.add(content)

                    if len(fragments) >= max_fragments:
                        break

            except Exception as e:
                print(f"Error retrieving fragments for query '{query}': {e}")
                continue

            if len(fragments) >= max_fragments:
                break

        return fragments[:max_fragments]

    def analyze_document(self, index_path: str) -> Dict[str, Any]:
        """
        Analyze pharmaceutical document and extract key information

        Args:
            index_path: Path to FAISS index

        Returns:
            Dictionary with extracted information
        """
        try:
            # Get key fragments
            fragments = self.get_key_fragments(index_path)

            if not fragments:
                return {
                    "success": False,
                    "error": "No fragments found for analysis"
                }

            # Create analysis prompt
            prompt = self._create_analysis_prompt(fragments)

            # Get analysis from ChatGPT
            response = self.llm_service.generate_response(prompt)

            # Parse JSON response
            analysis = self._parse_analysis_response(response)

            return {
                "success": True,
                "analysis": analysis
            }

        except Exception as e:
            return {
                "success": False,
                "error": str(e)
            }

    def _create_analysis_prompt(self, fragments: List[str]) -> str:
        """Create prompt for ChatGPT analysis"""

        fragments_text = "\n\n".join([
            f"ФРАГМЕНТ {i+1}:\n{fragment}"
            for i, fragment in enumerate(fragments)
        ])

        prompt = f"""Ты - эксперт-фармаколог. Проанализируй фрагменты медицинского документа и извлеки ключевую информацию.

Отвечай СТРОГО в JSON формате (без markdown блоков, только чистый JSON):
{{
  "documentType": "тип документа (например: Инструкция по медицинскому применению лекарственного препарата, Государственный реестр лекарственных средств, Клинические рекомендации, и т.д.)",
  "drugName": "точное коммерческое название препарата",
  "activeSubstance": "действующее вещество (МНН)",
  "pharmacologyGroup": "фармакологическая группа",
  "dosageForm": "лекарственная форма выпуска",
  "indication": "основные показания к применению",
  "registrationNumber": "регистрационный номер (например: Р N002380/01)",
  "manufacturer": "производитель препарата",
  "atcCode": "код АТХ (если указан)"
}}

Если информация не найдена, используй null для соответствующего поля.

{fragments_text}

Извлеки всю доступную информацию в указанном JSON формате:"""

        return prompt

    def _parse_analysis_response(self, response: str) -> Dict[str, Any]:
        """Parse ChatGPT response and extract JSON"""

        try:
            # Remove markdown code blocks if present
            response = response.strip()
            if response.startswith('```'):
                # Extract content between code blocks
                lines = response.split('\n')
                json_lines = []
                in_code_block = False

                for line in lines:
                    if line.startswith('```'):
                        in_code_block = not in_code_block
                        continue
                    if in_code_block:
                        json_lines.append(line)

                response = '\n'.join(json_lines)

            # Parse JSON
            analysis = json.loads(response)

            # Validate and return
            return {
                "documentType": analysis.get("documentType"),
                "drugName": analysis.get("drugName"),
                "activeSubstance": analysis.get("activeSubstance"),
                "pharmacologyGroup": analysis.get("pharmacologyGroup"),
                "dosageForm": analysis.get("dosageForm"),
                "indication": analysis.get("indication"),
                "registrationNumber": analysis.get("registrationNumber"),
                "manufacturer": analysis.get("manufacturer"),
                "atcCode": analysis.get("atcCode")
            }

        except json.JSONDecodeError as e:
            print(f"JSON parse error: {e}")
            print(f"Response: {response}")
            return {
                "drugName": None,
                "error": "Failed to parse analysis response"
            }
        except Exception as e:
            print(f"Error parsing analysis: {e}")
            return {
                "drugName": None,
                "error": str(e)
            }
