from fastapi import APIRouter, HTTPException, Depends, status
from typing import List
from datetime import datetime

from ..models.product import ProductCreate, ProductUpdate, Product, SaleCreate
from ..models.user import User
from ..database import execute_query, get_db_connection, get_db_cursor
from .auth import get_current_user

router = APIRouter()

# ==================== PRODUCT CRUD OPERATIONS ====================

@router.post("/products", response_model=dict)
async def create_product(
    product: ProductCreate,
    current_user: User = Depends(get_current_user)
):
    """
    Create new product
    
    - Requires authentication
    - Product belongs to logged-in user
    """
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

@router.get("/products", response_model=List[dict])
async def get_all_products(current_user: User = Depends(get_current_user)):
    """
    Get all products for current user
    
    - Returns products with company information
    - Sorted by creation date (newest first)
    """
    query = """
        SELECT 
            p.*,
            c.company_name,
            c.category
        FROM products p
        LEFT JOIN companies c ON p.company_id = c.id
        WHERE p.user_id = %s
        ORDER BY p.created_at DESC
    """
    
    products = execute_query(query, (current_user.id,), fetch_all=True)
    return products or []

@router.get("/products/{product_id}", response_model=dict)
async def get_product(
    product_id: int,
    current_user: User = Depends(get_current_user)
):
    """
    Get single product details
    
    - Returns product with company info
    - User can only access their own products
    """
    query = """
        SELECT 
            p.*,
            c.company_name,
            c.category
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
    Update product details
    
    - Partial updates allowed
    - Only updates fields that are provided
    """
    # Check if product exists and belongs to user
    check_query = "SELECT id FROM products WHERE id = %s AND user_id = %s"
    existing_product = execute_query(check_query, (product_id, current_user.id), fetch_one=True)
    
    if not existing_product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found"
        )
    
    # Build dynamic update query
    update_fields = []
    update_values = []
    
    if product_update.product_name is not None:
        update_fields.append("product_name = %s")
        update_values.append(product_update.product_name)
    
    if product_update.product_type is not None:
        update_fields.append("product_type = %s")
        update_values.append(product_update.product_type)
    
    if product_update.stock is not None:
        update_fields.append("stock = %s")
        update_values.append(product_update.stock)
    
    if product_update.price is not None:
        update_fields.append("price = %s")
        update_values.append(product_update.price)
    
    if product_update.cost is not None:
        update_fields.append("cost = %s")
        update_values.append(product_update.cost)
    
    if product_update.reorder_level is not None:
        update_fields.append("reorder_level = %s")
        update_values.append(product_update.reorder_level)
    
    if not update_fields:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields to update"
        )
    
    update_values.extend([product_id, current_user.id])
    update_query = f"UPDATE products SET {', '.join(update_fields)} WHERE id = %s AND user_id = %s"
    
    execute_query(update_query, tuple(update_values))
    
    return {
        "success": True,
        "message": "Product updated successfully"
    }

@router.delete("/products/{product_id}", response_model=dict)
async def delete_product(
    product_id: int,
    current_user: User = Depends(get_current_user)
):
    """
    Delete a product
    
    - Permanently removes product
    - Also removes associated sales history (CASCADE)
    """
    query = "DELETE FROM products WHERE id = %s AND user_id = %s"
    
    with get_db_connection() as conn:
        cursor = get_db_cursor(conn)
        cursor.execute(query, (product_id, current_user.id))
        affected_rows = cursor.rowcount
        cursor.close()
    
    if affected_rows == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found"
        )
    
    return {
        "success": True,
        "message": "Product deleted successfully"
    }

# ==================== SALES MANAGEMENT ====================

@router.post("/sales", response_model=dict)
async def record_sale(
    sale: SaleCreate,
    current_user: User = Depends(get_current_user)
):
    """
    Record a sale transaction
    
    - Automatically calculates revenue and profit
    - Updates product stock and sales counter
    - Validates stock availability
    """
    # Get product details
    product_query = """
        SELECT id, company_id, stock, price, cost 
        FROM products 
        WHERE id = %s AND user_id = %s
    """
    product = execute_query(product_query, (sale.product_id, current_user.id), fetch_one=True)
    
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found"
        )
    
    # Check stock availability
    if product['stock'] < sale.quantity_sold:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Insufficient stock. Available: {product['stock']}, Requested: {sale.quantity_sold}"
        )
    
    # Calculate revenue and profit
    revenue = product['price'] * sale.quantity_sold
    profit = (product['price'] - product['cost']) * sale.quantity_sold
    
    try:
        with get_db_connection() as conn:
            cursor = get_db_cursor(conn)
            
            # Insert sale record
            sale_query = """
                INSERT INTO sales_history (user_id, company_id, product_id, quantity_sold, revenue, profit, sale_date)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
            """
            cursor.execute(
                sale_query,
                (current_user.id, product['company_id'], sale.product_id, 
                 sale.quantity_sold, revenue, profit, sale.sale_date)
            )
            
            # Update product stock and sales
            update_query = """
                UPDATE products 
                SET stock = stock - %s, sales = sales + %s
                WHERE id = %s
            """
            cursor.execute(update_query, (sale.quantity_sold, sale.quantity_sold, sale.product_id))
            
            cursor.close()
        
        return {
            "success": True,
            "message": "Sale recorded successfully",
            "revenue": float(revenue),
            "profit": float(profit),
            "remaining_stock": product['stock'] - sale.quantity_sold
        }
    
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to record sale: {str(e)}"
        )

@router.get("/sales/history", response_model=List[dict])
async def get_sales_history(
    limit: int = 100,
    current_user: User = Depends(get_current_user)
):
    """
    Get sales history
    
    - Returns recent sales transactions
    - Includes product and company information
    - Default limit: 100 records
    """
    query = """
        SELECT 
            s.*,
            p.product_name,
            c.company_name
        FROM sales_history s
        LEFT JOIN products p ON s.product_id = p.id
        LEFT JOIN companies c ON s.company_id = c.id
        WHERE s.user_id = %s
        ORDER BY s.sale_date DESC, s.created_at DESC
        LIMIT %s
    """
    
    sales = execute_query(query, (current_user.id, limit), fetch_all=True)
    return sales or []
