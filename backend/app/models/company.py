from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime

class CompanyCreate(BaseModel):
    """Create new company/brand"""
    company_name: str = Field(..., min_length=2, max_length=255, description="Company name")
    category: str = Field(default="General", max_length=100, description="Company category")
    description: Optional[str] = Field(None, description="Company description")

class Company(BaseModel):
    """Complete company information"""
    id: int
    company_name: str
    category: str
    description: Optional[str] = None
    created_at: datetime
