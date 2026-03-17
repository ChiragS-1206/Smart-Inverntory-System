from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime, date

class ProductCreate(BaseModel):
    """Create new product"""
    company_id: int = Field(..., description="Company/Brand ID")
    product_name: str = Field(..., min_length=2, max_length=255, description="Product name")
    product_type: str = Field(default="General", max_length=100, description="Product type/category")
    stock: int = Field(..., ge=0, description="Stock quantity (must be >= 0)")
    price: float = Field(..., gt=0, description="Selling price (must be > 0)")
    cost: float = Field(..., ge=0, description="Cost price (must be >= 0)")
    reorder_level: int = Field(default=10, ge=0, description="Reorder alert level")

class ProductUpdate(BaseModel):
    """Update existing product (all fields optional)"""
    product_name: Optional[str] = Field(None, min_length=2, max_length=255)
    product_type: Optional[str] = Field(None, max_length=100)
    stock: Optional[int] = Field(None, ge=0)
    price: Optional[float] = Field(None, gt=0)
    cost: Optional[float] = Field(None, ge=0)
    reorder_level: Optional[int] = Field(None, ge=0)

class Product(BaseModel):
    """Complete product information"""
    id: int
    user_id: int
    company_id: int
    product_name: str
    product_type: str
    stock: int
    sales: int
    price: float
    cost: float
    reorder_level: int
    created_at: datetime
    updated_at: datetime

class SaleCreate(BaseModel):
    """Record a sale transaction"""
    product_id: int = Field(..., description="Product ID")
    quantity_sold: int = Field(..., gt=0, description="Quantity sold (must be > 0)")
    sale_date: date = Field(..., description="Sale date (YYYY-MM-DD)")
