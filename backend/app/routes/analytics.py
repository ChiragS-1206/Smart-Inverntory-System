from fastapi import APIRouter, HTTPException, Depends, status
from typing import List, Dict
from datetime import datetime, timedelta

from ..models.user import User
from ..database import execute_query
from ..ml.predictor import predictor
from .auth import get_current_user

router = APIRouter()

# ==================== OVERALL SHOP ANALYTICS ====================

@router.get("/analytics/overview", response_model=dict)
async def get_overview_analytics(
    days: int = 30,
    current_user: User = Depends(get_current_user)
):
    """
    Get overall shop analytics with AI predictions
    
    - Total sales, revenue, profit (customizable period)
    - Top 10 best-selling products (all companies)
    - Low stock alerts
    - AI sales prediction for next week
    - Sales trend (last 7 days)
    """
    
    # Calculate date range
    end_date = datetime.now()
    start_date = end_date - timedelta(days=days)
    
    # Overall statistics
    stats_query = """
        SELECT 
            COALESCE(SUM(quantity_sold), 0) as total_sales,
            COALESCE(SUM(revenue), 0) as total_revenue,
            COALESCE(SUM(profit), 0) as total_profit,
            COUNT(DISTINCT product_id) as products_sold,
            COUNT(DISTINCT company_id) as active_companies
        FROM sales_history
        WHERE user_id = %s AND sale_date >= %s
    """
    
    stats = execute_query(
        stats_query, 
        (current_user.id, start_date.date()), 
        fetch_one=True
    )
    
    # Top selling products (all companies combined)
    top_products_query = """
        SELECT 
            p.product_name,
            c.company_name,
            SUM(s.quantity_sold) as sold,
            SUM(s.revenue) as revenue,
            SUM(s.profit) as profit
        FROM sales_history s
        LEFT JOIN products p ON s.product_id = p.id
        LEFT JOIN companies c ON s.company_id = c.id
        WHERE s.user_id = %s AND s.sale_date >= %s
        GROUP BY p.id, p.product_name, c.company_name
        ORDER BY sold DESC
        LIMIT 10
    """
    
    top_products = execute_query(
        top_products_query,
        (current_user.id, start_date.date()),
        fetch_all=True
    )
    
    # Low stock alerts (products at or below reorder level)
    low_stock_query = """
        SELECT 
            p.id,
            p.product_name,
            c.company_name,
            p.stock,
            p.reorder_level,
            p.price
        FROM products p
        LEFT JOIN companies c ON p.company_id = c.id
        WHERE p.user_id = %s AND p.stock <= p.reorder_level
        ORDER BY p.stock ASC
        LIMIT 10
    """
    
    low_stock = execute_query(low_stock_query, (current_user.id,), fetch_all=True)
    
    # Get data for AI prediction
    products_query = "SELECT stock, sales FROM products WHERE user_id = %s AND sales > 0"
    products_data = execute_query(products_query, (current_user.id,), fetch_all=True)
    
    prediction_result = {"predicted_sales": 0, "confidence": "low", "message": "No data available"}
    
    if products_data and len(products_data) >= 2:
        stocks = [p['stock'] for p in products_data]
        sales = [p['sales'] for p in products_data]
        total_stock = sum(stocks)
        
        if total_stock > 0:
            prediction_result = predictor.train_and_predict(total_stock, stocks, sales)
    
    # Sales trend (last 7 days)
    trend_query = """
        SELECT 
            DATE(sale_date) as date,
            SUM(quantity_sold) as daily_sales,
            SUM(revenue) as daily_revenue,
            SUM(profit) as daily_profit
        FROM sales_history
        WHERE user_id = %s AND sale_date >= %s
        GROUP BY DATE(sale_date)
        ORDER BY date DESC
        LIMIT 7
    """
    
    sales_trend = execute_query(
        trend_query,
        (current_user.id, (end_date - timedelta(days=7)).date()),
        fetch_all=True
    )
    
    return {
        "stats": stats,
        "top_products": top_products or [],
        "low_stock": low_stock or [],
        "prediction": prediction_result,
        "sales_trend": sales_trend or [],
        "period_days": days
    }

# ==================== COMPANY-WISE ANALYTICS ====================

@router.get("/analytics/company/{company_id}", response_model=dict)
async def get_company_analytics(
    company_id: int,
    days: int = 30,
    current_user: User = Depends(get_current_user)
):
    """
    Get analytics for specific company/brand
    
    - Company statistics (sales, revenue, profit)
    - All products for this company
    - Product-wise sales breakdown
    - ABC Classification (Best/Moderate/Slow sellers)
    """
    
    start_date = (datetime.now() - timedelta(days=days)).date()
    
    # Company details
    company_query = "SELECT * FROM companies WHERE id = %s"
    company = execute_query(company_query, (company_id,), fetch_one=True)
    
    if not company:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Company not found"
        )
    
    # Company statistics
    stats_query = """
        SELECT 
            COALESCE(SUM(quantity_sold), 0) as sales,
            COALESCE(SUM(revenue), 0) as revenue,
            COALESCE(SUM(profit), 0) as profit,
            COUNT(DISTINCT product_id) as products_sold
        FROM sales_history
        WHERE user_id = %s AND company_id = %s AND sale_date >= %s
    """
    
    stats = execute_query(
        stats_query,
        (current_user.id, company_id, start_date),
        fetch_one=True
    )
    
    # Company products with sales data
    products_query = """
        SELECT 
            p.id,
            p.product_name,
            p.product_type,
            p.stock,
            p.price,
            p.cost,
            p.reorder_level,
            COALESCE(SUM(s.quantity_sold), 0) as sold,
            COALESCE(SUM(s.revenue), 0) as revenue,
            COALESCE(SUM(s.profit), 0) as profit
        FROM products p
        LEFT JOIN sales_history s ON p.id = s.product_id AND s.sale_date >= %s
        WHERE p.user_id = %s AND p.company_id = %s
        GROUP BY p.id, p.product_name, p.product_type, p.stock, p.price, p.cost, p.reorder_level
        ORDER BY sold DESC
    """
    
    products = execute_query(
        products_query,
        (start_date, current_user.id, company_id),
        fetch_all=True
    )
    
    # ABC Classification (Pareto Analysis)
    abc_classification = []
    if products:
        total_revenue = sum(float(p['revenue']) for p in products)
        
        if total_revenue > 0:
            cumulative = 0
            for product in products:
                revenue = float(product['revenue'])
                cumulative += revenue
                percentage = (cumulative / total_revenue) * 100
                
                # ABC Categories
                if percentage <= 80:
                    category = 'A'
                    recommendation = "🔥 Best seller - Maintain high stock levels"
                elif percentage <= 95:
                    category = 'B'
                    recommendation = "👍 Moderate seller - Regular stock monitoring"
                else:
                    category = 'C'
                    recommendation = "⚠️ Slow mover - Consider reducing stock or promotions"
                
                abc_classification.append({
                    "product_id": product['id'],
                    "product_name": product['product_name'],
                    "category": category,
                    "revenue": revenue,
                    "sold": product['sold'],
                    "current_stock": product['stock'],
                    "recommendation": recommendation
                })
    
    return {
        "company": company,
        "stats": stats,
        "products": products or [],
        "abc_classification": abc_classification,
        "period_days": days
    }

# ==================== COMPANY COMPARISON ====================

@router.get("/analytics/compare", response_model=List[dict])
async def compare_companies(
    days: int = 30,
    current_user: User = Depends(get_current_user)
):
    """
    Compare performance across all companies
    
    - Revenue comparison
    - Product count per company
    - Total stock per company
    - Sales performance ranking
    """
    
    start_date = (datetime.now() - timedelta(days=days)).date()
    
    query = """
        SELECT 
            c.id,
            c.company_name,
            c.category,
            COUNT(DISTINCT p.id) as product_count,
            COALESCE(SUM(p.stock), 0) as total_stock,
            COALESCE(SUM(s.quantity_sold), 0) as total_sales,
            COALESCE(SUM(s.revenue), 0) as total_revenue,
            COALESCE(SUM(s.profit), 0) as total_profit
        FROM companies c
        LEFT JOIN products p ON c.id = p.company_id AND p.user_id = %s
        LEFT JOIN sales_history s ON p.id = s.product_id AND s.sale_date >= %s
        GROUP BY c.id, c.company_name, c.category
        HAVING product_count > 0
        ORDER BY total_revenue DESC
    """
    
    comparison = execute_query(query, (current_user.id, start_date), fetch_all=True)
    return comparison or []

# ==================== AI-POWERED DEMAND FORECASTING ====================

@router.get("/analytics/forecast/{product_id}", response_model=dict)
async def forecast_product_demand(
    product_id: int,
    forecast_days: int = 7,
    current_user: User = Depends(get_current_user)
):
    """
    AI-powered demand forecasting for specific product
    
    - Uses Linear Regression
    - Predicts next 7 days (customizable)
    - Requires minimum 5 days historical data
    """
    
    # Verify product belongs to user
    product_query = """
        SELECT id, product_name, stock, reorder_level 
        FROM products 
        WHERE id = %s AND user_id = %s
    """
    product = execute_query(product_query, (product_id, current_user.id), fetch_one=True)
    
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found"
        )
    
    # Get historical sales data (last 30 days)
    sales_query = """
        SELECT 
            sale_date,
            SUM(quantity_sold) as sales
        FROM sales_history
        WHERE product_id = %s
        GROUP BY sale_date
        ORDER BY sale_date ASC
        LIMIT 30
    """
    
    historical_data = execute_query(sales_query, (product_id,), fetch_all=True)
    
    if not historical_data or len(historical_data) < 5:
        return {
            "product_id": product_id,
            "product_name": product['product_name'],
            "current_stock": product['stock'],
            "forecast": [],
            "message": "Insufficient historical data for forecasting (minimum 5 days required)"
        }
    
    # Prepare data for AI forecasting
    historical_sales = [int(item['sales']) for item in historical_data]
    
    # Get AI forecast
    forecast_result = predictor.forecast_demand(historical_sales, forecast_days)
    
    # Check if reorder needed
    total_forecasted = forecast_result.get('total_forecasted', 0)
    reorder_needed = product['stock'] < total_forecasted
    
    return {
        "product_id": product_id,
        "product_name": product['product_name'],
        "current_stock": product['stock'],
        "reorder_level": product['reorder_level'],
        "reorder_needed": reorder_needed,
        **forecast_result
    }

# ==================== AI REORDER SUGGESTIONS ====================

@router.get("/analytics/reorder-suggestions", response_model=List[dict])
async def get_reorder_suggestions(current_user: User = Depends(get_current_user)):
    """
    Get AI-powered reorder point suggestions
    
    - Analyzes sales patterns
    - Calculates optimal reorder points
    - Prioritizes critical stock items
    """
    
    # Get all products
    query = """
        SELECT 
            p.id,
            p.product_name,
            p.stock,
            p.reorder_level,
            c.company_name
        FROM products p
        LEFT JOIN companies c ON p.company_id = c.id
        WHERE p.user_id = %s
        ORDER BY p.stock ASC
    """
    
    products = execute_query(query, (current_user.id,), fetch_all=True)
    
    suggestions = []
    
    for product in products:
        # Get last 30 days of sales
        sales_query = """
            SELECT quantity_sold
            FROM sales_history
            WHERE product_id = %s AND sale_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
            ORDER BY sale_date DESC
        """
        
        sales_data = execute_query(sales_query, (product['id'],), fetch_all=True)
        
        if sales_data and len(sales_data) >= 3:
            sales_list = [int(s['quantity_sold']) for s in sales_data]
            reorder_calc = predictor.calculate_reorder_point(sales_list)
            
            # Determine status
            if product['stock'] <= product['reorder_level']:
                status = "critical"
            elif product['stock'] <= reorder_calc['reorder_point']:
                status = "warning"
            else:
                status = "healthy"
            
            suggestions.append({
                "product_id": product['id'],
                "product_name": product['product_name'],
                "company_name": product['company_name'],
                "current_stock": product['stock'],
                "current_reorder_level": product['reorder_level'],
                "suggested_reorder_point": reorder_calc['reorder_point'],
                "avg_daily_sales": reorder_calc['avg_daily_sales'],
                "status": status
            })
    
    return suggestions

# ==================== PROFIT ANALYSIS ====================

@router.get("/analytics/profit-analysis", response_model=dict)
async def get_profit_analysis(
    days: int = 30,
    current_user: User = Depends(get_current_user)
):
    """
    Detailed profit analysis
    
    - Most profitable products
    - Profit margins
    - Revenue vs Profit comparison
    """
    
    start_date = (datetime.now() - timedelta(days=days)).date()
    
    query = """
        SELECT 
            p.product_name,
            c.company_name,
            SUM(s.quantity_sold) as units_sold,
            SUM(s.revenue) as total_revenue,
            SUM(s.profit) as total_profit,
            ROUND((SUM(s.profit) / SUM(s.revenue)) * 100, 2) as profit_margin_percent
        FROM sales_history s
        LEFT JOIN products p ON s.product_id = p.id
        LEFT JOIN companies c ON s.company_id = c.id
        WHERE s.user_id = %s AND s.sale_date >= %s
        GROUP BY p.id, p.product_name, c.company_name
        HAVING total_revenue > 0
        ORDER BY total_profit DESC
        LIMIT 20
    """
    
    profit_data = execute_query(query, (current_user.id, start_date), fetch_all=True)
    
    return {
        "profit_analysis": profit_data or [],
        "period_days": days
    }
