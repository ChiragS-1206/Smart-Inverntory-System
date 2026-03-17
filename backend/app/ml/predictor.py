from sklearn.linear_model import LinearRegression
import numpy as np
from typing import List, Dict
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class InventoryPredictor:
    """
    AI-Powered Inventory Prediction System
    Uses Linear Regression for sales forecasting and demand prediction
    """
    
    def __init__(self):
        self.model = LinearRegression()
        logger.info("🤖 AI Predictor initialized")
    
    def train_and_predict(self, stocks: List[int], sales: List[int], input_stock: int) -> Dict:
        """
        Train model and predict sales based on stock level
        
        Args:
            stocks: Historical stock levels
            sales: Historical sales data
            input_stock: Current stock level
        
        Returns:
            Dictionary with prediction, confidence, and message
        """
        try:
            if len(stocks) < 2 or len(sales) < 2:
                return {
                    "predicted_sales": 0,
                    "confidence": "low",
                    "message": "Insufficient data (minimum 2 data points required)"
                }
            
            # Prepare data
            X = np.array(stocks).reshape(-1, 1)
            y = np.array(sales)
            
            # Train model
            self.model.fit(X, y)
            
            # Predict
            prediction = self.model.predict([[input_stock]])[0]
            prediction = max(0, int(prediction))  # Ensure non-negative
            
            # Calculate confidence based on data size
            data_size = len(stocks)
            if data_size >= 20:
                confidence = "high"
            elif data_size >= 10:
                confidence = "medium"
            else:
                confidence = "low"
            
            logger.info(f"✅ Prediction: {prediction} (confidence: {confidence})")
            
            return {
                "predicted_sales": prediction,
                "confidence": confidence,
                "message": f"Prediction based on {data_size} products"
            }
        
        except Exception as e:
            logger.error(f"❌ Prediction error: {e}")
            return {
                "predicted_sales": 0,
                "confidence": "low",
                "message": "Prediction failed"
            }
    
    def calculate_reorder_point(self, daily_sales: List[int], lead_time_days: int = 7) -> Dict:
        """
        Calculate optimal reorder point using statistical methods
        
        Args:
            daily_sales: Historical daily sales data
            lead_time_days: Lead time in days (default 7)
        
        Returns:
            Dictionary with reorder point and statistics
        """
        if not daily_sales or len(daily_sales) < 3:
            return {
                "reorder_point": 10,
                "message": "Using default reorder point"
            }
        
        try:
            avg_sales = np.mean(daily_sales)
            std_sales = np.std(daily_sales)
            
            # Safety stock calculation (95% service level)
            # Z-score = 1.65 for 95% service level
            safety_stock = 1.65 * std_sales * np.sqrt(lead_time_days)
            
            # Reorder point = (Average daily sales × Lead time) + Safety stock
            reorder_point = int((avg_sales * lead_time_days) + safety_stock)
            
            logger.info(f"✅ Reorder point calculated: {reorder_point}")
            
            return {
                "reorder_point": max(5, reorder_point),
                "avg_daily_sales": round(avg_sales, 2),
                "safety_stock": int(safety_stock),
                "message": f"Calculated for {lead_time_days} days lead time"
            }
        
        except Exception as e:
            logger.error(f"❌ Reorder calculation error: {e}")
            return {
                "reorder_point": 10,
                "message": "Calculation failed, using default"
            }
    
    def forecast_demand(self, historical_sales: List[int], forecast_days: int = 7) -> Dict:
        """
        Forecast future demand using linear regression
        
        Args:
            historical_sales: Historical sales data (chronological order)
            forecast_days: Number of days to forecast
        
        Returns:
            Dictionary with forecast and statistics
        """
        if not historical_sales or len(historical_sales) < 5:
            return {
                "forecast": [],
                "total_forecasted": 0,
                "message": "Insufficient data for forecasting (minimum 5 days required)"
            }
        
        try:
            # Prepare time series data
            X = np.array(range(len(historical_sales))).reshape(-1, 1)
            y = np.array(historical_sales)
            
            # Train model
            self.model.fit(X, y)
            
            # Forecast future values
            future_X = np.array(range(len(historical_sales), len(historical_sales) + forecast_days)).reshape(-1, 1)
            forecast = self.model.predict(future_X)
            forecast = [max(0, int(f)) for f in forecast]  # Ensure non-negative integers
            
            total_forecasted = sum(forecast)
            avg_forecast = round(np.mean(forecast), 2)
            
            logger.info(f"✅ {forecast_days}-day forecast completed")
            
            return {
                "forecast": forecast,
                "total_forecasted": total_forecasted,
                "avg_daily_forecast": avg_forecast,
                "message": f"{forecast_days}-day demand forecast"
            }
        
        except Exception as e:
            logger.error(f"❌ Forecast error: {e}")
            return {
                "forecast": [],
                "total_forecasted": 0,
                "message": "Forecasting failed"
            }

# Global predictor instance
predictor = InventoryPredictor()
