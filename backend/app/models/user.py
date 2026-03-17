from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime

class UserRegister(BaseModel):
    """User registration data"""
    shop_name: str = Field(..., min_length=2, max_length=255, description="Shop name")
    owner_name: str = Field(..., min_length=2, max_length=255, description="Owner name")
    email: EmailStr = Field(..., description="Email address")
    password: str = Field(..., min_length=6, description="Password (minimum 6 characters)")
    location: Optional[str] = Field(None, max_length=255, description="Shop location")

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

class Token(BaseModel):
    """JWT token response"""
    access_token: str
    token_type: str
    user: User

class TokenData(BaseModel):
    """JWT token payload data"""
    email: Optional[str] = None
    user_id: Optional[int] = None
