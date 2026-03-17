from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .config.settings import settings
from .routes import auth, products, companies, analytics
from .database import test_connection
import logging

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Create FastAPI application
app = FastAPI(
    title="Smart Inventory System API",
    description="AI-Powered Inventory Management System with Predictive Analytics",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS middleware (allows frontend to access backend)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.FRONTEND_URL,
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:5174"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API routers
app.include_router(auth.router, prefix="/api/auth", tags=["🔐 Authentication"])
app.include_router(products.router, prefix="/api", tags=["📦 Products & Sales"])
app.include_router(companies.router, prefix="/api", tags=["🏢 Companies"])
app.include_router(analytics.router, prefix="/api", tags=["📊 Analytics & AI"])

# Startup event
@app.on_event("startup")
async def startup_event():
    """Run on application startup"""
    logger.info("=" * 60)
    logger.info("🚀 SMART INVENTORY SYSTEM STARTING...")
    logger.info("=" * 60)
    
    # Test database connection
    if test_connection():
        logger.info("✅ Database connection: SUCCESS")
    else:
        logger.error("❌ Database connection: FAILED")
    
    logger.info("✅ AI Prediction Engine: ACTIVE")
    logger.info("✅ FastAPI Server: RUNNING")
    logger.info("=" * 60)
    logger.info(f"📖 API Documentation: http://localhost:8000/docs")
    logger.info(f"📖 Alternative Docs: http://localhost:8000/redoc")
    logger.info("=" * 60)

# Shutdown event
@app.on_event("shutdown")
async def shutdown_event():
    """Run on application shutdown"""
    logger.info("=" * 60)
    logger.info("🛑 SMART INVENTORY SYSTEM SHUTTING DOWN...")
    logger.info("=" * 60)

# Root endpoint
@app.get("/")
async def root():
    """API welcome message"""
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

# Health check endpoint
@app.get("/health")
async def health_check():
    """Check system health"""
    db_status = test_connection()
    
    return {
        "status": "healthy" if db_status else "unhealthy",
        "database": "connected" if db_status else "disconnected",
        "ai_engine": "active",
        "version": "1.0.0"
    }

# API info endpoint
@app.get("/api/info")
async def api_info():
    """Get API information"""
    return {
        "api_name": "Smart Inventory System",
        "version": "1.0.0",
        "endpoints": {
            "auth": "/api/auth (register, login)",
            "products": "/api/products (CRUD operations)",
            "sales": "/api/sales (record sales)",
            "companies": "/api/companies (manage brands)",
            "analytics": "/api/analytics (AI-powered insights)"
        },
        "ai_features": {
            "sales_prediction": "/api/analytics/overview",
            "demand_forecast": "/api/analytics/forecast/{product_id}",
            "reorder_suggestions": "/api/analytics/reorder-suggestions",
            "abc_classification": "/api/analytics/company/{company_id}"
        }
    }
