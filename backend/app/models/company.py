from pydantic import BaseModel, Field, field_validator
from typing import Optional
from datetime import datetime


class CompanyCreate(BaseModel):
    """Create new company/brand"""
    company_name: str = Field(..., min_length=2, max_length=255, description="Company name")
    category: str = Field(default="General", max_length=100, description="Company category")
    description: Optional[str] = Field(None, description="Company description")

    @field_validator("company_name")
    @classmethod
    def clean_company_name(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Company name cannot be empty or whitespace")
        return v.strip()


class Company(BaseModel):
    """Complete company information"""
    id: int
    company_name: str
    category: str
    description: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}