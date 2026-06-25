from fastapi import APIRouter, HTTPException, Depends, status, Query
from typing import List
from datetime import datetime, timedelta

from ..models.user import User
from ..database import execute_query
from ..ml.predictor import predictor
from .auth import get_current_user

router = APIRouter()

# ==================== OVERVIEW ANALYTICS ====================

@router.get("/analytics/overview", response_model=dict)
async def get_overview_analytics(
    days: int = Query(default=30, ge=1, le=365),
    current_user: User = Depends(get_current_user)
):
    """
    Overall shop analytics with AI predictions.
    - Total sales, revenue, profit for the selected period
    - Top 10 best-selling products
    - Low stock alerts
    - AI sales prediction for next week
    - Sales trend for the last 7 days
    """
    end_date = datetime.now()
    start_date = end_date - timedelta(days=days)

    # Overall stats
    stats = execute_query(
        """
        SELECT
            COALESCE(SUM(quantity_sold), 0) AS total_sales,
            COALESCE(SUM(revenue), 0)       AS total_revenue,
            COALESCE(SUM(profit), 0)        AS total_profit,
            COUNT(DISTINCT product_id)      AS products_sold,
            COUNT(DISTINCT company_id)      AS active_companies
        FROM sales_history
        WHERE user_id = %s AND sale_date >= %s
        """,
        (current_user.id, start_date.date()),
        fetch_one=True
    )

    # Top 10 selling products
    top_products = execute_query(
        """
        SELECT
            p.product_name,
            c.company_name,
            SUM(s.quantity_sold) AS sold,
            SUM(s.revenue)       AS revenue,
            SUM(s.profit)        AS profit
        FROM sales_history s
        LEFT JOIN products p ON s.product_id = p.id
        LEFT JOIN companies c ON s.company_id = c.id
        WHERE s.user_id = %s AND s.sale_date >= %s
        GROUP BY p.id, p.product_name, c.company_name
        ORDER BY sold DESC
        LIMIT 10
        """,
        (current_user.id, start_date.date()),
        fetch_all=True
    )

    # Low stock alerts
    low_stock = execute_query(
        """
        SELECT p.id, p.product_name, c.company_name, p.stock, p.reorder_level, p.price
        FROM products p
        LEFT JOIN companies c ON p.company_id = c.id
        WHERE p.user_id = %s AND p.stock <= p.reorder_level
        ORDER BY p.stock ASC
        LIMIT 10
        """,
        (current_user.id,),
        fetch_all=True
    )

    # AI prediction
    products_data = execute_query(
        "SELECT stock, sales FROM products WHERE user_id = %s AND sales > 0",
        (current_user.id,),
        fetch_all=True
    )

    prediction_result = {
        "predicted_sales": 0,
        "confidence": "low",
        "message": "No data available"
    }

    if products_data and len(products_data) >= 2:
        stocks = [p["stock"] for p in products_data]
        sales = [p["sales"] for p in products_data]
        total_stock = sum(stocks)

        if total_stock > 0:
            # FIXED: correct argument order — (stocks, sales, input_stock)
            prediction_result = predictor.train_and_predict(stocks, sales, total_stock)

    # 7-day sales trend
    sales_trend = execute_query(
        """
        SELECT
            DATE(sale_date)      AS date,
            SUM(quantity_sold)   AS daily_sales,
            SUM(revenue)         AS daily_revenue,
            SUM(profit)          AS daily_profit
        FROM sales_history
        WHERE user_id = %s AND sale_date >= %s
        GROUP BY DATE(sale_date)
        ORDER BY date DESC
        LIMIT 7
        """,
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


# ==================== COMPANY ANALYTICS ====================

@router.get("/analytics/company/{company_id}", response_model=dict)
async def get_company_analytics(
    company_id: int,
    days: int = Query(default=30, ge=1, le=365),
    current_user: User = Depends(get_current_user)
):
    """
    Analytics for a specific company/brand.
    - Company stats (sales, revenue, profit)
    - Product-wise breakdown
    - ABC classification (Pareto analysis)
    """
    start_date = (datetime.now() - timedelta(days=days)).date()

    company = execute_query(
        "SELECT * FROM companies WHERE id = %s",
        (company_id,),
        fetch_one=True
    )

    if not company:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Company not found")

    stats = execute_query(
        """
        SELECT
            COALESCE(SUM(quantity_sold), 0) AS sales,
            COALESCE(SUM(revenue), 0)       AS revenue,
            COALESCE(SUM(profit), 0)        AS profit,
            COUNT(DISTINCT product_id)      AS products_sold
        FROM sales_history
        WHERE user_id = %s AND company_id = %s AND sale_date >= %s
        """,
        (current_user.id, company_id, start_date),
        fetch_one=True
    )

    products = execute_query(
        """
        SELECT
            p.id, p.product_name, p.product_type,
            p.stock, p.price, p.cost, p.reorder_level,
            COALESCE(SUM(s.quantity_sold), 0) AS sold,
            COALESCE(SUM(s.revenue), 0)       AS revenue,
            COALESCE(SUM(s.profit), 0)        AS profit
        FROM products p
        LEFT JOIN sales_history s ON p.id = s.product_id AND s.sale_date >= %s
        WHERE p.user_id = %s AND p.company_id = %s
        GROUP BY p.id, p.product_name, p.product_type, p.stock, p.price, p.cost, p.reorder_level
        ORDER BY sold DESC
        """,
        (start_date, current_user.id, company_id),
        fetch_all=True
    )

    # ABC Classification (Pareto)
    abc_classification = []
    if products:
        total_revenue = sum(float(p["revenue"]) for p in products)
        if total_revenue > 0:
            cumulative = 0
            for product in products:
                revenue = float(product["revenue"])
                cumulative += revenue
                percentage = (cumulative / total_revenue) * 100

                if percentage <= 80:
                    category, recommendation = "A", "🔥 Best seller - Maintain high stock levels"
                elif percentage <= 95:
                    category, recommendation = "B", "👍 Moderate seller - Regular stock monitoring"
                else:
                    category, recommendation = "C", "⚠️ Slow mover - Consider reducing stock or promotions"

                abc_classification.append({
                    "product_id": product["id"],
                    "product_name": product["product_name"],
                    "category": category,
                    "revenue": revenue,
                    "sold": product["sold"],
                    "current_stock": product["stock"],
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
    days: int = Query(default=30, ge=1, le=365),
    current_user: User = Depends(get_current_user)
):
    """
    Compare performance across all companies the user has products in.
    FIXED: Only shows companies where the current user has products (no data leakage).
    """
    start_date = (datetime.now() - timedelta(days=days)).date()

    # FIXED: INNER JOIN ensures only companies with this user's products appear
    comparison = execute_query(
        """
        SELECT
            c.id,
            c.company_name,
            c.category,
            COUNT(DISTINCT p.id)            AS product_count,
            COALESCE(SUM(p.stock), 0)       AS total_stock,
            COALESCE(SUM(s.quantity_sold), 0) AS total_sales,
            COALESCE(SUM(s.revenue), 0)     AS total_revenue,
            COALESCE(SUM(s.profit), 0)      AS total_profit
        FROM companies c
        INNER JOIN products p ON c.id = p.company_id AND p.user_id = %s
        LEFT JOIN sales_history s ON p.id = s.product_id AND s.sale_date >= %s
        GROUP BY c.id, c.company_name, c.category
        ORDER BY total_revenue DESC
        """,
        (current_user.id, start_date),
        fetch_all=True
    )

    return comparison or []


# ==================== AI DEMAND FORECASTING ====================

@router.get("/analytics/forecast/{product_id}", response_model=dict)
async def forecast_product_demand(
    product_id: int,
    forecast_days: int = Query(default=7, ge=1, le=30),
    current_user: User = Depends(get_current_user)
):
    """
    AI demand forecasting for a specific product.
    - Uses Linear Regression on historical data
    - Requires minimum 5 days of historical data
    - Forecast range: 1–30 days
    """
    product = execute_query(
        "SELECT id, product_name, stock, reorder_level FROM products WHERE id = %s AND user_id = %s",
        (product_id, current_user.id),
        fetch_one=True
    )

    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    historical_data = execute_query(
        """
        SELECT sale_date, SUM(quantity_sold) AS sales
        FROM sales_history
        WHERE product_id = %s
        GROUP BY sale_date
        ORDER BY sale_date ASC
        LIMIT 30
        """,
        (product_id,),
        fetch_all=True
    )

    if not historical_data or len(historical_data) < 5:
        return {
            "product_id": product_id,
            "product_name": product["product_name"],
            "current_stock": product["stock"],
            "forecast": [],
            "total_forecasted": 0,
            "message": "Insufficient historical data (minimum 5 days required)"
        }

    historical_sales = [int(item["sales"]) for item in historical_data]
    forecast_result = predictor.forecast_demand(historical_sales, forecast_days)

    total_forecasted = forecast_result.get("total_forecasted", 0)
    reorder_needed = product["stock"] < total_forecasted

    # Days until stockout based on avg daily forecast
    avg_daily = forecast_result.get("avg_daily_forecast", 0)
    days_until_stockout = None
    if avg_daily and avg_daily > 0:
        days_until_stockout = int(product["stock"] / avg_daily)

    return {
        "product_id": product_id,
        "product_name": product["product_name"],
        "current_stock": product["stock"],
        "reorder_level": product["reorder_level"],
        "reorder_needed": reorder_needed,
        "days_until_stockout": days_until_stockout,
        **forecast_result
    }


# ==================== AI REORDER SUGGESTIONS ====================

@router.get("/analytics/reorder-suggestions", response_model=List[dict])
async def get_reorder_suggestions(current_user: User = Depends(get_current_user)):
    """
    AI-powered reorder point suggestions.
    FIXED: Single query instead of N+1 queries per product.
    - Analyzes last 30 days of sales patterns
    - Calculates optimal reorder points
    - Prioritizes critical stock items
    """
    # FIXED: Single JOIN query — no more N+1
    products = execute_query(
        """
        SELECT
            p.id,
            p.product_name,
            p.stock,
            p.reorder_level,
            c.company_name,
            GROUP_CONCAT(
                s.quantity_sold
                ORDER BY s.sale_date DESC
                SEPARATOR ','
            ) AS sales_csv
        FROM products p
        LEFT JOIN companies c ON p.company_id = c.id
        LEFT JOIN sales_history s
            ON p.id = s.product_id
            AND s.sale_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
        WHERE p.user_id = %s
        GROUP BY p.id, p.product_name, p.stock, p.reorder_level, c.company_name
        ORDER BY p.stock ASC
        """,
        (current_user.id,),
        fetch_all=True
    )

    suggestions = []

    for product in products:
        sales_csv = product.get("sales_csv")

        if sales_csv:
            sales_list = [int(x) for x in sales_csv.split(",") if x.strip().isdigit()]
        else:
            sales_list = []

        if len(sales_list) >= 3:
            reorder_calc = predictor.calculate_reorder_point(sales_list)

            if product["stock"] <= product["reorder_level"]:
                stock_status = "critical"
            elif product["stock"] <= reorder_calc["reorder_point"]:
                stock_status = "warning"
            else:
                stock_status = "healthy"

            suggestions.append({
                "product_id": product["id"],
                "product_name": product["product_name"],
                "company_name": product["company_name"],
                "current_stock": product["stock"],
                "current_reorder_level": product["reorder_level"],
                "suggested_reorder_point": reorder_calc["reorder_point"],
                "avg_daily_sales": reorder_calc["avg_daily_sales"],
                "status": stock_status
            })
        else:
            # Not enough sales data — still include with basic info
            suggestions.append({
                "product_id": product["id"],
                "product_name": product["product_name"],
                "company_name": product["company_name"],
                "current_stock": product["stock"],
                "current_reorder_level": product["reorder_level"],
                "suggested_reorder_point": product["reorder_level"],
                "avg_daily_sales": 0,
                "status": "critical" if product["stock"] <= product["reorder_level"] else "healthy"
            })

    return suggestions


# ==================== PER PRODUCT FORECAST (ALL PRODUCTS) ====================

@router.get("/analytics/forecast-all", response_model=List[dict])
async def forecast_all_products(
    forecast_days: int = Query(default=7, ge=1, le=30),
    current_user: User = Depends(get_current_user)
):
    """
    Get AI demand forecast for ALL products at once.
    - Only includes products with enough sales history (min 3 days)
    - Returns forecast, trend, suggested order per product
    - Sorted by total forecasted units descending
    """
    # Get all products for this user
    products = execute_query(
        """
        SELECT p.id, p.product_name, p.stock, p.reorder_level, c.company_name
        FROM products p
        LEFT JOIN companies c ON p.company_id = c.id
        WHERE p.user_id = %s
        ORDER BY p.product_name ASC
        """,
        (current_user.id,),
        fetch_all=True
    )

    if not products:
        return []

    results = []

    for product in products:
        # Get historical daily sales for this product
        historical_data = execute_query(
            """
            SELECT sale_date, SUM(quantity_sold) AS sales
            FROM sales_history
            WHERE product_id = %s
            GROUP BY sale_date
            ORDER BY sale_date ASC
            LIMIT 30
            """,
            (product['id'],),
            fetch_all=True
        )

        if not historical_data or len(historical_data) < 3:
            continue  # Skip products with insufficient data

        historical_sales = [int(item['sales']) for item in historical_data]
        forecast_result = predictor.forecast_demand(historical_sales, forecast_days)

        total_forecasted = forecast_result.get('total_forecasted', 0)
        avg_daily = forecast_result.get('avg_daily_forecast', 0)
        trend = forecast_result.get('trend', {})

        # Days until stockout
        days_until_stockout = None
        if avg_daily and avg_daily > 0:
            days_until_stockout = int(product['stock'] / avg_daily)

        # Suggested order = forecasted + 10% buffer
        suggested_order = int(total_forecasted * 1.1)

        results.append({
            "product_id": product['id'],
            "product_name": product['product_name'],
            "company_name": product['company_name'],
            "current_stock": product['stock'],
            "reorder_level": product['reorder_level'],
            "forecast_units": total_forecasted,
            "suggested_order": suggested_order,
            "avg_daily_forecast": round(float(avg_daily), 1),
            "days_until_stockout": days_until_stockout,
            "trend_direction": trend.get('direction', 'stable'),
            "trend_strength": trend.get('strength', 'weak'),
            "confidence": forecast_result.get('confidence', 'low'),
            "data_days": forecast_result.get('data_points_used', 0),
            "reorder_needed": product['stock'] < total_forecasted,
        })

    # Sort by forecasted units descending
    results.sort(key=lambda x: x['forecast_units'], reverse=True)
    return results


# ==================== PROFIT ANALYSIS ====================

@router.get("/analytics/profit-analysis", response_model=dict)
async def get_profit_analysis(
    days: int = Query(default=30, ge=1, le=365),
    current_user: User = Depends(get_current_user)
):
    """
    Detailed profit analysis.
    - Most profitable products
    - Profit margins
    - Revenue vs profit comparison
    """
    start_date = (datetime.now() - timedelta(days=days)).date()

    profit_data = execute_query(
        """
        SELECT
            p.product_name,
            c.company_name,
            SUM(s.quantity_sold)                                    AS units_sold,
            SUM(s.revenue)                                          AS total_revenue,
            SUM(s.profit)                                           AS total_profit,
            ROUND((SUM(s.profit) / NULLIF(SUM(s.revenue), 0)) * 100, 2) AS profit_margin_percent
        FROM sales_history s
        LEFT JOIN products p ON s.product_id = p.id
        LEFT JOIN companies c ON s.company_id = c.id
        WHERE s.user_id = %s AND s.sale_date >= %s
        GROUP BY p.id, p.product_name, c.company_name
        HAVING total_revenue > 0
        ORDER BY total_profit DESC
        LIMIT 20
        """,
        (current_user.id, start_date),
        fetch_all=True
    )

    return {
        "profit_analysis": profit_data or [],
        "period_days": days
    }