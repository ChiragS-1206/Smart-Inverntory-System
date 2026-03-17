from fastapi import APIRouter, HTTPException, Depends, status
from typing import List

from ..models.company import Company, CompanyCreate
from ..models.user import User
from ..database import execute_query
from .auth import get_current_user

router = APIRouter()

# ==================== COMPANY OPERATIONS ====================

@router.get("/companies", response_model=List[Company])
async def get_all_companies():
    """
    Get all companies/brands
    
    - Public endpoint (no authentication required)
    - Returns all available companies
    - Sorted alphabetically
    """
    query = "SELECT * FROM companies ORDER BY company_name ASC"
    companies = execute_query(query, fetch_all=True)
    return companies or []

@router.get("/companies/{company_id}", response_model=Company)
async def get_company(company_id: int):
    """
    Get single company details
    
    - Public endpoint
    - Returns company information by ID
    """
    query = "SELECT * FROM companies WHERE id = %s"
    company = execute_query(query, (company_id,), fetch_one=True)
    
    if not company:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Company not found"
        )
    
    return company

@router.post("/companies", response_model=dict)
async def create_company(
    company: CompanyCreate,
    current_user: User = Depends(get_current_user)
):
    """
    Create new company/brand
    
    - Requires authentication
    - Allows users to add new brands
    - Checks for duplicate company names
    """
    # Check if company already exists
    check_query = "SELECT id FROM companies WHERE company_name = %s"
    existing = execute_query(check_query, (company.company_name,), fetch_one=True)
    
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Company '{company.company_name}' already exists"
        )
    
    # Insert new company
    insert_query = """
        INSERT INTO companies (company_name, category, description)
        VALUES (%s, %s, %s)
    """
    
    try:
        company_id = execute_query(
            insert_query,
            (company.company_name, company.category, company.description)
        )
        
        return {
            "success": True,
            "message": f"Company '{company.company_name}' created successfully",
            "company_id": company_id
        }
    
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create company: {str(e)}"
        )

@router.get("/companies/search/{keyword}", response_model=List[Company])
async def search_companies(keyword: str):
    """
    Search companies by name or category
    
    - Public endpoint
    - Case-insensitive search
    - Searches in company name and category
    """
    query = """
        SELECT * FROM companies 
        WHERE company_name LIKE %s OR category LIKE %s
        ORDER BY company_name ASC
    """
    
    search_pattern = f"%{keyword}%"
    companies = execute_query(query, (search_pattern, search_pattern), fetch_all=True)
    
    return companies or []
