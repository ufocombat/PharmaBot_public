"""
Pydantic schemas for Google Sheets exports
"""
from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional


class GoogleSheetExportBase(BaseModel):
    """Base schema for Google Sheet export"""
    title: str = Field(..., description="Display name for the export")
    questionnaire_name: Optional[str] = Field(None, description="Original questionnaire name")
    drug_name: Optional[str] = Field(None, description="Drug name if available")
    spreadsheet_id: str = Field(..., description="Google Sheets spreadsheet ID")
    spreadsheet_url: str = Field(..., description="URL to the spreadsheet")
    chat_id: Optional[str] = Field(None, description="Associated chat ID")


class GoogleSheetExportCreate(GoogleSheetExportBase):
    """Schema for creating a new export record"""
    pass


class GoogleSheetExportUpdate(BaseModel):
    """Schema for updating an export record"""
    title: Optional[str] = None
    drug_name: Optional[str] = None


class GoogleSheetExportInDB(GoogleSheetExportBase):
    """Schema for export record from database"""
    id: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class GoogleSheetExportResponse(GoogleSheetExportInDB):
    """Schema for API response"""
    pass


class GoogleSheetExportListResponse(BaseModel):
    """Schema for list of exports"""
    total: int
    items: list[GoogleSheetExportResponse]
