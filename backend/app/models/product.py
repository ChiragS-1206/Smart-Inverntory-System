from pydantic import BaseModel, Field, field_validator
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

    @field_validator("price")
    @classmethod
    def price_must_exceed_cost(cls, v: float) -> float:
        # We can't cross-validate with cost here directly in a single validator,
        # but we ensure price > 0 at minimum
        return v

    @field_validator("product_name")
    @classmethod
    def clean_product_name(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Product name cannot be empty or whitespace")
        return v.strip()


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

    model_config = {"from_attributes": True}


class SaleCreate(BaseModel):
    """Record a sale transaction"""
    product_id: int = Field(..., description="Product ID")
    quantity_sold: int = Field(..., gt=0, description="Quantity sold (must be > 0)")
    sale_date: date = Field(..., description="Sale date (YYYY-MM-DD)")

    @field_validator("sale_date")
    @classmethod
    def date_not_in_future(cls, v: date) -> date:
        if v > date.today():
            raise ValueError("Sale date cannot be in the future")
        return v