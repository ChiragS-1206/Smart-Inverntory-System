from pydantic import BaseModel, EmailStr, Field, field_validator
from typing import Optional
from datetime import datetime


class UserRegister(BaseModel):
    """User registration data"""
    shop_name: str = Field(..., min_length=2, max_length=255, description="Shop name")
    owner_name: str = Field(..., min_length=2, max_length=255, description="Owner name")
    email: EmailStr = Field(..., description="Email address")
    password: str = Field(..., min_length=8, description="Password (minimum 8 characters)")
    location: Optional[str] = Field(None, max_length=255, description="Shop location")

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        if not any(c.isupper() for c in v):
            raise ValueError("Password must contain at least one uppercase letter")
        if not any(c.isdigit() for c in v):
            raise ValueError("Password must contain at least one digit")
        if not any(c in "!@#$%^&*()_+-=[]{}|;:,.<>?" for c in v):
            raise ValueError("Password must contain at least one special character")
        return v

    @field_validator("shop_name", "owner_name")
    @classmethod
    def no_empty_strings(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Field cannot be empty or whitespace only")
        return v.strip()


class UserLogin(BaseModel):
    """User login credentials"""
    email: EmailStr
    password: str


class User(BaseModel):
    """User profile (without password)"""
    id: int
    shop_name: str
    owner_name: str
    email: str
    location: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class Token(BaseModel):
    """JWT token response"""
    access_token: str
    token_type: str
    user: User


class TokenData(BaseModel):
    """JWT token payload data"""
    email: Optional[str] = None
    user_id: Optional[int] = None