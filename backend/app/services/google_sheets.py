# app/services/google_sheets.py
"""
Service for creating and managing Google Sheets documents.
"""

from typing import List, Tuple, Optional
from datetime import datetime
from pathlib import Path
import logging
import os

logger = logging.getLogger(__name__)

# Path to credentials file
CREDENTIALS_FILE = Path(__file__).resolve().parent.parent.parent / "google-credentials.json"


class GoogleSheetsService:
    """Service for creating questionnaire spreadsheets in Google Drive"""

    def __init__(self, folder_id: Optional[str] = None):
        """
        Initialize Google Sheets service

        Args:
            folder_id: Google Drive folder ID where sheets will be created
        """
        self.folder_id = folder_id
        self.credentials = None
        self.sheets_service = None
        self.drive_service = None
        self.initialized = False

    def _initialize_service(self):
        """
        Initialize Google Sheets API service

        Supports both Service Account and OAuth credentials
        """
        if self.initialized:
            return

        # Check if credentials file exists
        if not CREDENTIALS_FILE.exists():
            logger.warning(f"Google credentials file not found at {CREDENTIALS_FILE}")
            logger.warning("Using mock implementation. See GOOGLE_SETUP.md for setup instructions.")
            return

        try:
            import json
            from google.oauth2 import service_account
            from google.oauth2.credentials import Credentials
            from google_auth_oauthlib.flow import InstalledAppFlow
            from google.auth.transport.requests import Request
            from googleapiclient.discovery import build

            SCOPES = [
                'https://www.googleapis.com/auth/spreadsheets',
                'https://www.googleapis.com/auth/drive.file'
            ]

            logger.info(f"Loading Google credentials from {CREDENTIALS_FILE}")

            # Read credentials file to determine type
            with open(CREDENTIALS_FILE, 'r') as f:
                creds_data = json.load(f)

            # Check credential type
            if 'type' in creds_data and creds_data['type'] == 'service_account':
                # Service Account flow
                logger.info("Using Service Account authentication")
                self.credentials = service_account.Credentials.from_service_account_file(
                    str(CREDENTIALS_FILE),
                    scopes=SCOPES
                )
            elif 'installed' in creds_data or 'web' in creds_data:
                # OAuth flow
                logger.info("Using OAuth authentication")
                token_file = CREDENTIALS_FILE.parent / 'token.json'

                creds = None
                # Check if we have saved token
                if token_file.exists():
                    logger.info("Loading saved OAuth token")
                    creds = Credentials.from_authorized_user_file(str(token_file), SCOPES)

                # If no valid credentials, do OAuth flow
                if not creds or not creds.valid:
                    if creds and creds.expired and creds.refresh_token:
                        logger.info("Refreshing expired OAuth token")
                        creds.refresh(Request())
                    else:
                        logger.info("Starting OAuth authorization flow")
                        flow = InstalledAppFlow.from_client_secrets_file(
                            str(CREDENTIALS_FILE), SCOPES)
                        creds = flow.run_local_server(port=0)

                    # Save the credentials for the next run
                    with open(token_file, 'w') as token:
                        token.write(creds.to_json())
                    logger.info(f"OAuth token saved to {token_file}")

                self.credentials = creds
            else:
                logger.error(f"Unknown credentials format in {CREDENTIALS_FILE}")
                return

            self.sheets_service = build('sheets', 'v4', credentials=self.credentials)
            self.drive_service = build('drive', 'v3', credentials=self.credentials)

            self.initialized = True
            logger.info("✅ Google Sheets API initialized successfully")

        except ImportError as e:
            logger.error(f"Google API libraries not installed: {e}")
            logger.error("Run: pip install google-api-python-client google-auth-httplib2 google-auth-oauthlib")
        except Exception as e:
            logger.error(f"Error initializing Google Sheets API: {e}")
            logger.error("Check credentials file format and permissions")

    def create_questionnaire_sheet(
        self,
        questionnaire_name: str,
        questions_and_answers: List[Tuple[str, str]]
    ) -> dict:
        """
        Create a Google Sheet with questionnaire data

        Args:
            questionnaire_name: Name of the questionnaire (will be used as sheet title)
            questions_and_answers: List of tuples (question, answer)

        Returns:
            dict with 'spreadsheet_id', 'spreadsheet_url', and 'success' status
        """
        self._initialize_service()

        # If not initialized (no credentials), return mock response
        if not self.initialized:
            return self._create_mock_response(questionnaire_name, questions_and_answers)

        try:
            # Create the actual spreadsheet
            return self._create_real_spreadsheet(questionnaire_name, questions_and_answers)

        except Exception as e:
            logger.error(f"Error creating Google Sheet: {e}", exc_info=True)
            # Fallback to mock on error
            return self._create_mock_response(questionnaire_name, questions_and_answers)

    def _create_mock_response(
        self,
        questionnaire_name: str,
        questions_and_answers: List[Tuple[str, str]]
    ) -> dict:
        """Create mock response when real API is not available"""
        mock_spreadsheet_id = f"mock-{datetime.now().timestamp()}"
        mock_url = f"https://docs.google.com/spreadsheets/d/{mock_spreadsheet_id}/edit"

        logger.info(f"📋 Creating MOCK Google Sheet: {questionnaire_name}")
        logger.info(f"Questions count: {len(questions_and_answers)}")
        logger.info("⚠️ This is a MOCK response. Configure google-credentials.json for real sheets.")

        return {
            "success": True,
            "spreadsheet_id": mock_spreadsheet_id,
            "spreadsheet_url": mock_url,
            "message": "⚠️ MOCK: Настройте google-credentials.json для создания реальных документов. См. GOOGLE_SETUP.md",
            "folder_id": self.folder_id,
            "questionnaire_name": questionnaire_name,
            "questions_count": len(questions_and_answers)
        }

    def _create_real_spreadsheet(
        self,
        questionnaire_name: str,
        questions_and_answers: List[Tuple[str, str]]
    ) -> dict:
        """
        Create real Google Spreadsheet using Google Sheets API
        """
        logger.info(f"📊 Creating REAL Google Sheet: {questionnaire_name}")

        # Create spreadsheet
        timestamp = datetime.now().strftime('%Y-%m-%d %H:%M')
        spreadsheet_body = {
            'properties': {
                'title': f"{questionnaire_name} - {timestamp}"
            },
            'sheets': [{
                'properties': {
                    'title': 'Анкета',
                    'gridProperties': {
                        'rowCount': len(questions_and_answers) + 1,
                        'columnCount': 2,
                        'frozenRowCount': 1  # Freeze header row
                    }
                }
            }]
        }

        spreadsheet = self.sheets_service.spreadsheets().create(
            body=spreadsheet_body,
            fields='spreadsheetId,spreadsheetUrl,sheets.properties.sheetId'
        ).execute()

        spreadsheet_id = spreadsheet['spreadsheetId']
        spreadsheet_url = spreadsheet.get('spreadsheetUrl',
                                         f"https://docs.google.com/spreadsheets/d/{spreadsheet_id}/edit")

        # Get the sheetId (needed for formatting)
        sheet_id = spreadsheet['sheets'][0]['properties']['sheetId']

        logger.info(f"✅ Spreadsheet created: {spreadsheet_id} (sheetId: {sheet_id})")

        # Prepare data
        values = [['Вопрос', 'Ответ']]  # Header row
        values.extend(questions_and_answers)

        # Update cells with data
        body = {
            'values': values
        }

        self.sheets_service.spreadsheets().values().update(
            spreadsheetId=spreadsheet_id,
            range='A1:B' + str(len(values)),
            valueInputOption='RAW',
            body=body
        ).execute()

        logger.info(f"✅ Data written: {len(values)} rows")

        # Format header row (bold, background color, center alignment)
        requests = [
            {
                'repeatCell': {
                    'range': {
                        'sheetId': sheet_id,
                        'startRowIndex': 0,
                        'endRowIndex': 1
                    },
                    'cell': {
                        'userEnteredFormat': {
                            'backgroundColor': {'red': 0.85, 'green': 0.92, 'blue': 0.83},  # Light green
                            'textFormat': {
                                'bold': True,
                                'fontSize': 11
                            },
                            'horizontalAlignment': 'CENTER',
                            'verticalAlignment': 'MIDDLE'
                        }
                    },
                    'fields': 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)'
                }
            },
            # Set column widths: Question column wider, Answer column narrower
            {
                'updateDimensionProperties': {
                    'range': {
                        'sheetId': sheet_id,
                        'dimension': 'COLUMNS',
                        'startIndex': 0,
                        'endIndex': 1
                    },
                    'properties': {
                        'pixelSize': 350  # Question column width
                    },
                    'fields': 'pixelSize'
                }
            },
            {
                'updateDimensionProperties': {
                    'range': {
                        'sheetId': sheet_id,
                        'dimension': 'COLUMNS',
                        'startIndex': 1,
                        'endIndex': 2
                    },
                    'properties': {
                        'pixelSize': 300  # Answer column width (narrower)
                    },
                    'fields': 'pixelSize'
                }
            },
            # Enable text wrapping for all cells (including answers)
            {
                'repeatCell': {
                    'range': {
                        'sheetId': sheet_id,
                        'startRowIndex': 1,
                        'endRowIndex': len(values),
                        'startColumnIndex': 0,
                        'endColumnIndex': 2
                    },
                    'cell': {
                        'userEnteredFormat': {
                            'wrapStrategy': 'WRAP',
                            'verticalAlignment': 'TOP'
                        }
                    },
                    'fields': 'userEnteredFormat(wrapStrategy,verticalAlignment)'
                }
            },
            # Add borders
            {
                'updateBorders': {
                    'range': {
                        'sheetId': sheet_id,
                        'startRowIndex': 0,
                        'endRowIndex': len(values),
                        'startColumnIndex': 0,
                        'endColumnIndex': 2
                    },
                    'top': {'style': 'SOLID', 'width': 1},
                    'bottom': {'style': 'SOLID', 'width': 1},
                    'left': {'style': 'SOLID', 'width': 1},
                    'right': {'style': 'SOLID', 'width': 1},
                    'innerHorizontal': {'style': 'SOLID', 'width': 1},
                    'innerVertical': {'style': 'SOLID', 'width': 1}
                }
            }
        ]

        self.sheets_service.spreadsheets().batchUpdate(
            spreadsheetId=spreadsheet_id,
            body={'requests': requests}
        ).execute()

        logger.info(f"✅ Formatting applied")

        # Move to specified folder if folder_id provided
        if self.folder_id:
            try:
                file = self.drive_service.files().get(
                    fileId=spreadsheet_id,
                    fields='parents'
                ).execute()

                previous_parents = ",".join(file.get('parents', []))

                self.drive_service.files().update(
                    fileId=spreadsheet_id,
                    addParents=self.folder_id,
                    removeParents=previous_parents,
                    fields='id, parents'
                ).execute()

                logger.info(f"✅ Moved to folder: {self.folder_id}")
            except Exception as e:
                logger.warning(f"Could not move file to folder: {e}")
                logger.warning("File created in root directory")

        return {
            "success": True,
            "spreadsheet_id": spreadsheet_id,
            "spreadsheet_url": spreadsheet_url,
            "message": "Документ успешно создан в Google Sheets",
            "folder_id": self.folder_id,
            "questionnaire_name": questionnaire_name,
            "questions_count": len(questions_and_answers)
        }


    def delete_spreadsheet_from_drive(self, spreadsheet_id: str) -> dict:
        """
        Delete a Google Spreadsheet from Google Drive

        Args:
            spreadsheet_id: ID of the spreadsheet to delete

        Returns:
            dict with success status and message
        """
        self._initialize_service()

        # If not initialized (no credentials), return success (nothing to delete)
        if not self.initialized:
            logger.info(f"No credentials available, skipping Drive deletion for {spreadsheet_id}")
            return {
                "success": True,
                "deleted_from_drive": False,
                "message": "No credentials, skipped Drive deletion"
            }

        try:
            # Delete file from Google Drive
            self.drive_service.files().delete(fileId=spreadsheet_id).execute()
            logger.info(f"✅ Deleted spreadsheet from Google Drive: {spreadsheet_id}")
            return {
                "success": True,
                "deleted_from_drive": True,
                "message": "File deleted from Google Drive"
            }

        except Exception as e:
            # File might not exist or permission denied - log and continue
            error_str = str(e)
            if "404" in error_str or "File not found" in error_str:
                logger.warning(f"File not found on Google Drive: {spreadsheet_id}")
                return {
                    "success": True,
                    "deleted_from_drive": False,
                    "message": "File not found on Drive (may have been deleted manually)"
                }
            else:
                logger.error(f"Error deleting from Google Drive: {e}")
                return {
                    "success": False,
                    "deleted_from_drive": False,
                    "message": f"Error: {error_str}"
                }


def create_questionnaire_spreadsheet(
    questionnaire_name: str,
    questions_and_answers: List[Tuple[str, str]],
    folder_id: Optional[str] = None
) -> dict:
    """
    Convenience function to create a questionnaire spreadsheet

    Args:
        questionnaire_name: Name of the questionnaire
        questions_and_answers: List of (question, answer) tuples
        folder_id: Optional Google Drive folder ID

    Returns:
        dict with spreadsheet info
    """
    service = GoogleSheetsService(folder_id=folder_id)
    return service.create_questionnaire_sheet(questionnaire_name, questions_and_answers)
