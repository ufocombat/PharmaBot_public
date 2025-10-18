# app/services/google_sheets_oauth.py
"""
OAuth-based Google Sheets service for interactive authentication.
For server apps, Service Account is recommended instead.
"""

from typing import List, Tuple, Optional
from datetime import datetime
from pathlib import Path
import logging
import os
import pickle

logger = logging.getLogger(__name__)

# Paths
CREDENTIALS_FILE = Path(__file__).resolve().parent.parent.parent / "google-credentials.json"
TOKEN_FILE = Path(__file__).resolve().parent.parent.parent / "google-token.pickle"


def authenticate_oauth():
    """
    Authenticate using OAuth flow.

    This requires user interaction on first run.
    Token will be saved for future use.
    """
    try:
        from google_auth_oauthlib.flow import InstalledAppFlow
        from google.auth.transport.requests import Request
        import pickle

        SCOPES = [
            'https://www.googleapis.com/auth/spreadsheets',
            'https://www.googleapis.com/auth/drive.file'
        ]

        creds = None

        # Check if token exists
        if TOKEN_FILE.exists():
            logger.info("Loading saved OAuth token...")
            with open(TOKEN_FILE, 'rb') as token:
                creds = pickle.load(token)

        # If no valid credentials, authenticate
        if not creds or not creds.valid:
            if creds and creds.expired and creds.refresh_token:
                logger.info("Refreshing expired token...")
                creds.refresh(Request())
            else:
                if not CREDENTIALS_FILE.exists():
                    logger.error(f"Credentials file not found: {CREDENTIALS_FILE}")
                    return None

                logger.info("Starting OAuth flow...")
                flow = InstalledAppFlow.from_client_secrets_file(
                    str(CREDENTIALS_FILE), SCOPES)

                # This will open a browser for authorization
                creds = flow.run_local_server(port=0)

            # Save credentials for next run
            logger.info("Saving OAuth token...")
            with open(TOKEN_FILE, 'wb') as token:
                pickle.dump(creds, token)

        logger.info("✅ OAuth authentication successful")
        return creds

    except ImportError as e:
        logger.error(f"Google OAuth libraries not installed: {e}")
        return None
    except Exception as e:
        logger.error(f"OAuth authentication failed: {e}")
        return None


def create_sheets_service_oauth():
    """Create Google Sheets service using OAuth"""
    try:
        from googleapiclient.discovery import build

        creds = authenticate_oauth()
        if not creds:
            return None, None

        sheets_service = build('sheets', 'v4', credentials=creds)
        drive_service = build('drive', 'v3', credentials=creds)

        return sheets_service, drive_service

    except Exception as e:
        logger.error(f"Failed to create Google Sheets service: {e}")
        return None, None


# Note: OAuth flow requires interactive browser authentication
# For automated server apps, use Service Account instead
