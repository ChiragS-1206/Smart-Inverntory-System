import numpy as np
from sklearn.linear_model import LinearRegression
from sklearn.preprocessing import PolynomialFeatures
from sklearn.pipeline import make_pipeline
from typing import List, Dict, Optional
from datetime import datetime, timedelta
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class InventoryPredictor:
    """
    AI-Powered Inventory Prediction System

    Improvements over v1:
    - Time series forecasting using actual daily sales history
    - 7-day moving average for noise reduction
    - Trend detection (upward / downward / stable)
    - Day-of-week pattern recognition
    - Polynomial regression for non-linear trends
    - Better confidence scoring based on data quality
    - Volatility analysis
    """

    def __init__(self):
        logger.info("🤖 AI Predictor v2 initialized")

    def _fresh_model(self, degree: int = 1) -> object:
        """Return a fresh regression model. Degree > 1 = polynomial."""
        if degree > 1:
            return make_pipeline(PolynomialFeatures(degree), LinearRegression())
        return LinearRegression()

    # ==================== MOVING AVERAGE ====================

    def _moving_average(self, data: List[float], window: int = 7) -> List[float]:
        """Calculate simple moving average"""
        if len(data) < window:
            window = len(data)
        result = []
        for i in range(len(data)):
            start = max(0, i - window + 1)
            result.append(np.mean(data[start:i + 1]))
        return result

    def _weighted_moving_average(self, data: List[float], window: int = 7) -> float:
        """Recent data has higher weight"""
        if not data:
            return 0
        recent = data[-window:] if len(data) >= window else data
        weights = np.arange(1, len(recent) + 1, dtype=float)
        return float(np.average(recent, weights=weights))

    # ==================== TREND DETECTION ====================

    def _detect_trend(self, data: List[float]) -> Dict:
        """
        Detect if sales are trending up, down, or stable
        Uses linear regression slope on recent data
        """
        if len(data) < 3:
            return {"direction": "stable", "slope": 0, "strength": "weak"}

        X = np.array(range(len(data))).reshape(-1, 1)
        y = np.array(data)
        model = LinearRegression()
        model.fit(X, y)

        slope = model.coef_[0]
        mean_val = np.mean(y) if np.mean(y) != 0 else 1
        relative_slope = slope / mean_val

        # Determine direction
        if relative_slope > 0.05:
            direction = "upward"
        elif relative_slope < -0.05:
            direction = "downward"
        else:
            direction = "stable"

        # Determine strength
        abs_slope = abs(relative_slope)
        if abs_slope > 0.2:
            strength = "strong"
        elif abs_slope > 0.1:
            strength = "moderate"
        else:
            strength = "weak"

        return {
            "direction": direction,
            "slope": round(float(slope), 3),
            "strength": strength,
            "relative_change": round(float(relative_slope) * 100, 1)
        }

    # ==================== VOLATILITY ====================

    def _calculate_volatility(self, data: List[float]) -> Dict:
        """Measure how consistent/erratic sales are"""
        if len(data) < 2:
            return {"cv": 0, "level": "unknown"}

        mean = np.mean(data)
        std = np.std(data)
        cv = (std / mean * 100) if mean > 0 else 0

        if cv < 20:
            level = "low"
        elif cv < 50:
            level = "medium"
        else:
            level = "high"

        return {"cv": round(float(cv), 1), "level": level}

    # ==================== DAY OF WEEK PATTERNS ====================

    def _day_of_week_factor(self, historical_sales: List[int], forecast_days: int = 7) -> List[float]:
        """
        Detect if certain days sell more/less
        Returns a factor for each forecast day
        """
        if len(historical_sales) < 14:
            return [1.0] * forecast_days

        # Group by day of week (assuming data starts from today - len days)
        start_date = datetime.now() - timedelta(days=len(historical_sales))
        day_sales = {i: [] for i in range(7)}

        for i, sale in enumerate(historical_sales):
            day = (start_date + timedelta(days=i)).weekday()
            day_sales[day].append(sale)

        # Calculate average per day
        day_averages = {}
        overall_avg = np.mean(historical_sales) if historical_sales else 1

        for day, sales in day_sales.items():
            if sales and overall_avg > 0:
                day_averages[day] = np.mean(sales) / overall_avg
            else:
                day_averages[day] = 1.0

        # Generate factors for forecast days
        factors = []
        for i in range(forecast_days):
            future_day = (datetime.now() + timedelta(days=i + 1)).weekday()
            factors.append(day_averages.get(future_day, 1.0))

        return factors

    # ==================== CONFIDENCE SCORING ====================

    def _calculate_confidence(self, data_size: int, volatility_level: str, trend_strength: str) -> str:
        """
        Multi-factor confidence scoring
        Considers: data size, volatility, trend consistency
        """
        score = 0

        # Data size score (0-40 points)
        if data_size >= 30:
            score += 40
        elif data_size >= 14:
            score += 25
        elif data_size >= 7:
            score += 15
        else:
            score += 5

        # Volatility score (0-35 points) — lower volatility = higher confidence
        if volatility_level == "low":
            score += 35
        elif volatility_level == "medium":
            score += 20
        else:
            score += 5

        # Trend score (0-25 points) — strong trend = more predictable
        if trend_strength == "strong":
            score += 25
        elif trend_strength == "moderate":
            score += 15
        else:
            score += 8

        if score >= 75:
            return "high"
        elif score >= 45:
            return "medium"
        else:
            return "low"

    # ==================== MAIN: DEMAND FORECASTING ====================

    def forecast_demand(self, historical_sales: List[int], forecast_days: int = 7) -> Dict:
        """
        Forecast future demand using time series analysis.

        Improvements over v1:
        - Uses polynomial regression for non-linear trends
        - Applies weighted moving average
        - Detects and applies day-of-week patterns
        - Multi-factor confidence scoring
        - Returns trend info and volatility

        Args:
            historical_sales: Daily sales in chronological order
            forecast_days: Days to forecast (default 7)

        Returns:
            Detailed forecast with trend, confidence, and daily breakdown
        """
        if not historical_sales or len(historical_sales) < 3:
            return {
                "forecast": [],
                "total_forecasted": 0,
                "avg_daily_forecast": 0,
                "trend": {"direction": "unknown", "slope": 0, "strength": "weak"},
                "confidence": "low",
                "message": "Insufficient historical data (minimum 3 days required)",
                "volatility": "unknown"
            }

        try:
            sales = [float(s) for s in historical_sales]

            # Smooth with moving average
            smoothed = self._moving_average(sales, window=min(7, len(sales)))

            # Detect trend
            trend = self._detect_trend(smoothed)

            # Calculate volatility
            volatility = self._calculate_volatility(sales)

            # Get day-of-week factors
            dow_factors = self._day_of_week_factor(historical_sales, forecast_days)

            # Choose model complexity based on data size
            degree = 2 if len(sales) >= 14 else 1
            model = self._fresh_model(degree=degree)

            X = np.array(range(len(smoothed))).reshape(-1, 1)
            y = np.array(smoothed)
            model.fit(X, y)

            # Forecast
            future_X = np.array(
                range(len(smoothed), len(smoothed) + forecast_days)
            ).reshape(-1, 1)

            raw_forecast = model.predict(future_X)

            # Apply day-of-week adjustment
            adjusted_forecast = []
            for i, (pred, factor) in enumerate(zip(raw_forecast, dow_factors)):
                adjusted = max(0, pred * factor)
                adjusted_forecast.append(int(round(adjusted)))

            total_forecasted = sum(adjusted_forecast)
            avg_forecast = round(float(np.mean(adjusted_forecast)), 2)

            # Multi-factor confidence
            confidence = self._calculate_confidence(
                len(sales),
                volatility["level"],
                trend["strength"]
            )

            # Weighted recent average for baseline comparison
            recent_avg = self._weighted_moving_average(sales, window=7)

            # Trend message
            if trend["direction"] == "upward":
                trend_msg = f"📈 Sales trending up ({trend['relative_change']:+.1f}% per day)"
            elif trend["direction"] == "downward":
                trend_msg = f"📉 Sales trending down ({trend['relative_change']:+.1f}% per day)"
            else:
                trend_msg = "➡️ Sales are stable"

            logger.info(f"✅ {forecast_days}-day forecast: {total_forecasted} units | {confidence} confidence | {trend['direction']} trend")

            return {
                "forecast": adjusted_forecast,
                "total_forecasted": total_forecasted,
                "avg_daily_forecast": avg_forecast,
                "recent_avg_daily": round(recent_avg, 2),
                "trend": trend,
                "trend_message": trend_msg,
                "confidence": confidence,
                "volatility": volatility["level"],
                "volatility_cv": volatility["cv"],
                "data_points_used": len(sales),
                "message": f"{forecast_days}-day forecast based on {len(sales)} days of data"
            }

        except Exception as e:
            logger.error(f"❌ Forecast error: {e}")
            return {
                "forecast": [],
                "total_forecasted": 0,
                "avg_daily_forecast": 0,
                "trend": {"direction": "unknown", "slope": 0, "strength": "weak"},
                "confidence": "low",
                "message": "Forecasting failed",
                "volatility": "unknown"
            }

    # ==================== OVERVIEW PREDICTION ====================

    def train_and_predict(self, stocks: List[int], sales: List[int], input_stock: int) -> Dict:
        """
        Predict sales based on stock levels.
        Improved: uses weighted recent data, better confidence scoring.
        """
        try:
            if len(stocks) < 2 or len(sales) < 2:
                return {
                    "predicted_sales": 0,
                    "confidence": "low",
                    "message": "Insufficient data (minimum 2 data points required)"
                }

            if len(stocks) != len(sales):
                return {
                    "predicted_sales": 0,
                    "confidence": "low",
                    "message": "Data length mismatch"
                }

            model = self._fresh_model()
            X = np.array(stocks).reshape(-1, 1)
            y = np.array(sales, dtype=float)

            model.fit(X, y)
            prediction = model.predict([[input_stock]])[0]
            prediction = max(0, int(round(prediction)))

            # Better confidence based on R² score
            r2 = model.score(X, y)
            data_size = len(stocks)

            if r2 >= 0.7 and data_size >= 20:
                confidence = "high"
            elif r2 >= 0.4 and data_size >= 10:
                confidence = "medium"
            else:
                confidence = "low"

            logger.info(f"✅ Stock-based prediction: {prediction} (R²={r2:.2f}, confidence={confidence})")

            return {
                "predicted_sales": prediction,
                "confidence": confidence,
                "r2_score": round(float(r2), 3),
                "message": f"Prediction based on {data_size} products (R²={r2:.2f})"
            }

        except Exception as e:
            logger.error(f"❌ Prediction error: {e}")
            return {
                "predicted_sales": 0,
                "confidence": "low",
                "message": "Prediction failed"
            }

    # ==================== REORDER POINT CALCULATION ====================

    def calculate_reorder_point(self, daily_sales: List[int], lead_time_days: int = 7) -> Dict:
        """
        Calculate optimal reorder point.
        Improved: uses trend-adjusted demand, better safety stock.
        """
        if not daily_sales or len(daily_sales) < 3:
            return {
                "reorder_point": 10,
                "avg_daily_sales": 0,
                "safety_stock": 0,
                "message": "Using default (insufficient data)"
            }

        try:
            sales = [float(s) for s in daily_sales]

            # Use weighted moving average — recent sales matter more
            avg_sales = self._weighted_moving_average(sales, window=min(7, len(sales)))
            std_sales = float(np.std(sales))

            # Detect trend and adjust demand
            trend = self._detect_trend(sales)
            trend_adjustment = 1.0
            if trend["direction"] == "upward" and trend["strength"] in ["moderate", "strong"]:
                trend_adjustment = 1.15  # 15% buffer for growing demand
            elif trend["direction"] == "downward" and trend["strength"] == "strong":
                trend_adjustment = 0.9  # Reduce for declining demand

            adjusted_avg = avg_sales * trend_adjustment

            # Safety stock at 95% service level (Z = 1.65)
            safety_stock = 1.65 * std_sales * np.sqrt(lead_time_days)

            # Reorder point = (adjusted avg × lead time) + safety stock
            reorder_point = int((adjusted_avg * lead_time_days) + safety_stock)

            logger.info(f"✅ Reorder point: {reorder_point} (trend: {trend['direction']}, adj: {trend_adjustment}x)")

            return {
                "reorder_point": max(5, reorder_point),
                "avg_daily_sales": round(float(avg_sales), 2),
                "adjusted_avg_daily": round(float(adjusted_avg), 2),
                "safety_stock": int(safety_stock),
                "trend_direction": trend["direction"],
                "trend_adjustment": trend_adjustment,
                "message": f"Calculated for {lead_time_days} days lead time ({trend['direction']} trend)"
            }

        except Exception as e:
            logger.error(f"❌ Reorder calculation error: {e}")
            return {
                "reorder_point": 10,
                "avg_daily_sales": 0,
                "safety_stock": 0,
                "message": "Calculation failed, using default"
            }


# Global predictor instance — stateless, safe for concurrent use
predictor = InventoryPredictor()