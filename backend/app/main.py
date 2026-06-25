from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from .config.settings import settings
from .routes import auth, products, companies, analytics
from .database import test_connection
import logging

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)


# ==================== LIFESPAN (replaces deprecated @app.on_event) ====================

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("=" * 60)
    logger.info("🚀 SMART INVENTORY SYSTEM STARTING...")
    logger.info("=" * 60)

    if test_connection():
        logger.info("✅ Database connection: SUCCESS")
    else:
        logger.error("❌ Database connection: FAILED — check your .env settings")

    logger.info("✅ AI Prediction Engine: ACTIVE")
    logger.info("✅ FastAPI Server: RUNNING")
    logger.info("=" * 60)
    logger.info("📖 API Docs: http://localhost:8000/docs")
    logger.info("=" * 60)

    yield  # Application runs here

    # Shutdown
    logger.info("=" * 60)
    logger.info("🛑 SMART INVENTORY SYSTEM SHUTTING DOWN...")
    logger.info("=" * 60)


# ==================== APP INSTANCE ====================

app = FastAPI(
    title="Smart Inventory System API",
    description="AI-Powered Inventory Management System with Predictive Analytics",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan
)

# ==================== CORS MIDDLEWARE ====================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.FRONTEND_URL,
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ==================== ROUTERS (versioned under /api/v1) ====================

API_PREFIX = "/api/v1"

app.include_router(auth.router,      prefix=f"{API_PREFIX}/auth",      tags=["🔐 Authentication"])
app.include_router(products.router,  prefix=API_PREFIX,                 tags=["📦 Products & Sales"])
app.include_router(companies.router, prefix=API_PREFIX,                 tags=["🏢 Companies"])
app.include_router(analytics.router, prefix=API_PREFIX,                 tags=["📊 Analytics & AI"])

# ==================== ROOT ENDPOINTS ====================

@app.get("/", tags=["Root"])
async def root():
    return {
        "message": "🎯 Smart Inventory System API",
        "version": "1.0.0",
        "status": "running",
        "features": [
            "AI-Powered Sales Prediction",
            "Demand Forecasting",
            "Inventory Management",
            "Multi-Company Support",
            "Real-time Analytics"
        ],
        "documentation": {
            "swagger": "/docs",
            "redoc": "/redoc"
        }
    }


@app.get("/health", tags=["Root"])
async def health_check():
    db_status = test_connection()
    return {
        "status": "healthy" if db_status else "unhealthy",
        "database": "connected" if db_status else "disconnected",
        "ai_engine": "active",
        "version": "1.0.0"
    }


@app.get("/api/v1/info", tags=["Root"])
async def api_info():
    return {
        "api_name": "Smart Inventory System",
        "version": "1.0.0",
        "endpoints": {
            "auth":      "/api/v1/auth (register, login, me, logout)",
            "products":  "/api/v1/products (CRUD + search + pagination)",
            "sales":     "/api/v1/sales (record + paginated history)",
            "companies": "/api/v1/companies (manage brands + search)",
            "analytics": "/api/v1/analytics (AI-powered insights)"
        },
        "ai_features": {
            "sales_prediction":   "/api/v1/analytics/overview",
            "demand_forecast":    "/api/v1/analytics/forecast/{product_id}",
            "reorder_suggestions":"/api/v1/analytics/reorder-suggestions",
            "abc_classification": "/api/v1/analytics/company/{company_id}",
            "profit_analysis":    "/api/v1/analytics/profit-analysis",
            "company_comparison": "/api/v1/analytics/compare"
        }
    }



    # python -m uvicorn app.main:app --reload  tu run