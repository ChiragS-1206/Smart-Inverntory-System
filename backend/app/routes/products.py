from fastapi import APIRouter, HTTPException, Depends, status, Query
from typing import List, Optional
from datetime import datetime

from ..models.product import ProductCreate, ProductUpdate, Product, SaleCreate
from ..models.user import User
from ..database import execute_query, get_db_connection, get_db_cursor
from .auth import get_current_user

router = APIRouter()

# ==================== PRODUCT CRUD ====================

@router.post("/products", response_model=dict, status_code=status.HTTP_201_CREATED)
async def create_product(
    product: ProductCreate,
    current_user: User = Depends(get_current_user)
):
    """
    Create a new product.
    - Requires authentication
    - Validates that price > cost
    - Product is linked to the logged-in user
    """
    if product.price <= product.cost:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Selling price must be greater than cost price"
        )

    # Verify company exists
    company_check = execute_query(
        "SELECT id FROM companies WHERE id = %s",
        (product.company_id,),
        fetch_one=True
    )
    if not company_check:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Company not found"
        )

    query = """
        INSERT INTO products (user_id, company_id, product_name, product_type, stock, price, cost, reorder_level)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
    """

    try:
        product_id = execute_query(
            query,
            (
                current_user.id,
                product.company_id,
                product.product_name,
                product.product_type,
                product.stock,
                product.price,
                product.cost,
                product.reorder_level
            )
        )
        return {
            "success": True,
            "message": "Product created successfully",
            "product_id": product_id
        }

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create product: {str(e)}"
        )


@router.get("/products", response_model=dict)
async def get_all_products(
    page: int = Query(default=1, ge=1, description="Page number"),
    page_size: int = Query(default=50, ge=1, le=200, description="Items per page"),
    search: Optional[str] = Query(default=None, max_length=100, description="Search by product name"),
    company_id: Optional[int] = Query(default=None, description="Filter by company"),
    low_stock_only: bool = Query(default=False, description="Show only low stock products"),
    current_user: User = Depends(get_current_user)
):
    """
    Get all products for the current user.
    - Supports pagination (page, page_size)
    - Supports search by product name
    - Filter by company or low stock
    """
    offset = (page - 1) * page_size

    filters = ["p.user_id = %s"]
    params = [current_user.id]

    if search:
        safe_search = search.replace("%", r"\%").replace("_", r"\_")
        filters.append("p.product_name LIKE %s")
        params.append(f"%{safe_search}%")

    if company_id:
        filters.append("p.company_id = %s")
        params.append(company_id)

    if low_stock_only:
        filters.append("p.stock <= p.reorder_level")

    where_clause = " AND ".join(filters)

    # Total count for pagination
    count_query = f"""
        SELECT COUNT(*) as total
        FROM products p
        WHERE {where_clause}
    """
    count_result = execute_query(count_query, tuple(params), fetch_one=True)
    total = count_result["total"] if count_result else 0

    # Paginated results
    data_query = f"""
        SELECT
            p.*,
            c.company_name,
            c.category
        FROM products p
        LEFT JOIN companies c ON p.company_id = c.id
        WHERE {where_clause}
        ORDER BY p.created_at DESC
        LIMIT %s OFFSET %s
    """
    params_with_pagination = tuple(params) + (page_size, offset)
    products = execute_query(data_query, params_with_pagination, fetch_all=True)

    return {
        "data": products or [],
        "page": page,
        "page_size": page_size,
        "total": total,
        "total_pages": (total + page_size - 1) // page_size
    }


@router.get("/products/{product_id}", response_model=dict)
async def get_product(
    product_id: int,
    current_user: User = Depends(get_current_user)
):
    """Get a single product by ID (user's own products only)"""
    query = """
        SELECT p.*, c.company_name, c.category
        FROM products p
        LEFT JOIN companies c ON p.company_id = c.id
        WHERE p.id = %s AND p.user_id = %s
    """
    product = execute_query(query, (product_id, current_user.id), fetch_one=True)

    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found"
        )

    return product


@router.put("/products/{product_id}", response_model=dict)
async def update_product(
    product_id: int,
    product_update: ProductUpdate,
    current_user: User = Depends(get_current_user)
):
    """
    Update product details.
    - Partial updates allowed (only provided fields are updated)
    - Validates price > cost if both are provided
    """
    existing_product = execute_query(
        "SELECT id, price, cost FROM products WHERE id = %s AND user_id = %s",
        (product_id, current_user.id),
        fetch_one=True
    )

    if not existing_product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found"
        )

    # Validate price > cost using merged values
    final_price = product_update.price if product_update.price is not None else existing_product["price"]
    final_cost = product_update.cost if product_update.cost is not None else existing_product["cost"]

    if final_price <= final_cost:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Selling price must be greater than cost price"
        )

    update_fields = []
    update_values = []

    field_map = {
        "product_name": product_update.product_name,
        "product_type": product_update.product_type,
        "stock": product_update.stock,
        "price": product_update.price,
        "cost": product_update.cost,
        "reorder_level": product_update.reorder_level,
    }

    for field, value in field_map.items():
        if value is not None:
            update_fields.append(f"{field} = %s")
            update_values.append(value)

    if not update_fields:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields to update"
        )

    update_values.extend([product_id, current_user.id])
    update_query = f"""
        UPDATE products SET {', '.join(update_fields)}, updated_at = NOW()
        WHERE id = %s AND user_id = %s
    """
    execute_query(update_query, tuple(update_values))

    return {"success": True, "message": "Product updated successfully"}


@router.delete("/products/{product_id}", response_model=dict)
async def delete_product(
    product_id: int,
    current_user: User = Depends(get_current_user)
):
    """
    Delete a product permanently.
    - Also removes associated sales history (CASCADE)
    """
    with get_db_connection() as conn:
        cursor = get_db_cursor(conn)
        cursor.execute(
            "DELETE FROM products WHERE id = %s AND user_id = %s",
            (product_id, current_user.id)
        )
        affected_rows = cursor.rowcount
        cursor.close()

    if affected_rows == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found"
        )

    return {"success": True, "message": "Product deleted successfully"}


# ==================== SALES ====================

@router.post("/sales", response_model=dict, status_code=status.HTTP_201_CREATED)
async def record_sale(
    sale: SaleCreate,
    current_user: User = Depends(get_current_user)
):
    """
    Record a sale transaction.
    - Validates stock availability
    - Auto-calculates revenue and profit
    - Updates product stock atomically
    - Sale date cannot be in the future
    """
    product = execute_query(
        "SELECT id, company_id, stock, price, cost FROM products WHERE id = %s AND user_id = %s",
        (sale.product_id, current_user.id),
        fetch_one=True
    )

    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found"
        )

    if product["stock"] < sale.quantity_sold:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Insufficient stock. Available: {product['stock']}, Requested: {sale.quantity_sold}"
        )

    revenue = float(product["price"]) * sale.quantity_sold
    profit = (float(product["price"]) - float(product["cost"])) * sale.quantity_sold

    try:
        with get_db_connection() as conn:
            cursor = get_db_cursor(conn)

            cursor.execute(
                """
                INSERT INTO sales_history
                    (user_id, company_id, product_id, quantity_sold, revenue, profit, sale_date)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    current_user.id,
                    product["company_id"],
                    sale.product_id,
                    sale.quantity_sold,
                    revenue,
                    profit,
                    sale.sale_date
                )
            )

            cursor.execute(
                "UPDATE products SET stock = stock - %s, sales = sales + %s WHERE id = %s",
                (sale.quantity_sold, sale.quantity_sold, sale.product_id)
            )
            cursor.close()

        return {
            "success": True,
            "message": "Sale recorded successfully",
            "revenue": round(revenue, 2),
            "profit": round(profit, 2),
            "remaining_stock": product["stock"] - sale.quantity_sold
        }

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to record sale: {str(e)}"
        )


@router.get("/sales/history", response_model=dict)
async def get_sales_history(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    current_user: User = Depends(get_current_user)
):
    """
    Get paginated sales history.
    - Includes product and company information
    - Sorted by most recent first
    """
    offset = (page - 1) * page_size

    count_result = execute_query(
        "SELECT COUNT(*) as total FROM sales_history WHERE user_id = %s",
        (current_user.id,),
        fetch_one=True
    )
    total = count_result["total"] if count_result else 0

    sales = execute_query(
        """
        SELECT s.*, p.product_name, c.company_name
        FROM sales_history s
        LEFT JOIN products p ON s.product_id = p.id
        LEFT JOIN companies c ON s.company_id = c.id
        WHERE s.user_id = %s
        ORDER BY s.sale_date DESC, s.created_at DESC
        LIMIT %s OFFSET %s
        """,
        (current_user.id, page_size, offset),
        fetch_all=True
    )

    return {
        "data": sales or [],
        "page": page,
        "page_size": page_size,
        "total": total,
        "total_pages": (total + page_size - 1) // page_size
    }