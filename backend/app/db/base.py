# app/db/base.py
from sqlalchemy.ext.declarative import declarative_base

Base = declarative_base()

# Import all models here for Alembic to detect them
# NOTE: These imports must be done AFTER all model files are loaded
# to avoid circular import issues. Alembic will import this file
# which will trigger the imports.

# Only import for Alembic, not for application runtime
import sys
if 'alembic' in sys.modules or 'alembic' in ' '.join(sys.argv):
    from app.models import document, chat, message, question_set, question, system_settings, google_sheet_export, otk_check
