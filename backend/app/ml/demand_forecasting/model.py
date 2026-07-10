import os
import joblib
import pandas as pd
import numpy as np
from datetime import date, timedelta
from sklearn.linear_model import LinearRegression
from xgboost import XGBRegressor
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models.orm_models import Booking, Room

MODEL_DIR = os.path.dirname(__file__)

class DemandForecaster:
    def __init__(self):
        self.models = {}  # {room_type: {"trend": lr_model, "xgb": xgb_model}}
        self.is_trained = False
        self.load()

    def load(self):
        try:
            files = os.listdir(MODEL_DIR)
            models_found = [f for f in files if f.endswith("_forecast_model.joblib")]
            if models_found:
                for f in models_found:
                    room_type = f.replace("_forecast_model.joblib", "")
                    self.models[room_type] = joblib.load(os.path.join(MODEL_DIR, f))
                self.is_trained = True
        except Exception as e:
            print(f"Error loading forecasting models: {e}")
            self.is_trained = False

    def save(self):
        os.makedirs(MODEL_DIR, exist_ok=True)
        for room_type, m_dict in self.models.items():
            joblib.dump(m_dict, os.path.join(MODEL_DIR, f"{room_type}_forecast_model.joblib"))

    def create_features(self, dates: pd.DatetimeIndex) -> pd.DataFrame:
        df = pd.DataFrame(index=dates)
        df["t"] = np.arange(len(dates))
        
        # Day of week seasonality
        df["dayofweek"] = df.index.dayofweek
        for i in range(7):
            df[f"dow_{i}"] = (df["dayofweek"] == i).astype(int)
            
        # Fourier terms for yearly seasonality (period = 365.25)
        dayofyear = df.index.dayofyear
        for k in range(1, 4):  # 3 harmonics
            df[f"sin_year_{k}"] = np.sin(2 * np.pi * k * dayofyear / 365.25)
            df[f"cos_year_{k}"] = np.cos(2 * np.pi * k * dayofyear / 365.25)
            
        df = df.drop(columns=["dayofweek"])
        return df

    def train(self, db: Session):
        # Fetch rooms to know types
        room_types = [r[0] for r in db.query(Room.room_type).distinct().all()]
        
        # We need historical daily demand (bookings active on each day)
        # To simplify, we get booking records
        bookings = db.query(Booking).filter(Booking.status != "Cancelled").all()
        if not bookings:
            print("No bookings to train demand forecaster.")
            return False

        # Build daily booking counts by room type
        data = []
        for b in bookings:
            # For each day of the booking
            curr = b.check_in_date
            while curr < b.check_out_date:
                data.append({
                    "date": curr,
                    "room_type": b.room.room_type
                })
                curr += timedelta(days=1)

        if not data:
            return False

        raw_df = pd.DataFrame(data)
        daily_df = raw_df.groupby(["date", "room_type"]).size().reset_index(name="bookings_count")
        
        # Train a model for each room type
        for r_type in room_types:
            r_df = daily_df[daily_df["room_type"] == r_type].copy()
            if len(r_df) < 30:
                continue
            
            r_df["date"] = pd.to_datetime(r_df["date"])
            r_df = r_df.set_index("date").sort_index()
            
            # Fill missing dates with 0
            full_range = pd.date_range(start=r_df.index.min(), end=r_df.index.max(), freq="D")
            r_df = r_df.reindex(full_range, fill_value=0)
            
            X = self.create_features(r_df.index)
            y = r_df["bookings_count"]
            
            # Trend model
            trend_model = LinearRegression()
            trend_model.fit(X[["t"]], y)
            
            # Residuals
            residuals = y - trend_model.predict(X[["t"]])
            
            # XGBoost on residuals + seasonal features
            xgb_features = X.drop(columns=["t"])
            xgb_model = XGBRegressor(n_estimators=50, max_depth=3, learning_rate=0.1, random_state=42)
            xgb_model.fit(xgb_features, residuals)
            
            self.models[r_type] = {
                "trend": trend_model,
                "xgb": xgb_model,
                "max_t": len(X),
                "last_date": r_df.index.max()
            }
            
        self.is_trained = True
        self.save()
        return True

    def forecast(self, room_type: str, days_ahead: int = 90) -> list:
        if room_type not in self.models:
            # Return static fallback forecast
            fallback_demand = []
            base_date = date.today()
            base_val = {"Standard": 25.0, "Deluxe": 15.0, "Suite": 7.0, "Penthouse": 2.0}.get(room_type, 10.0)
            
            for i in range(days_ahead):
                forecast_date = base_date + timedelta(days=i)
                is_wknd = forecast_date.weekday() in [4, 5]
                val = base_val * (1.2 if is_wknd else 0.95) + np.random.normal(0, 1)
                fallback_demand.append({
                    "date": forecast_date.isoformat(),
                    "predicted_demand": round(max(0, val), 2)
                })
            return fallback_demand

        m_dict = self.models[room_type]
        trend_model = m_dict["trend"]
        xgb_model = m_dict["xgb"]
        last_date = m_dict["last_date"]
        start_t = m_dict["max_t"]
        
        forecast_dates = pd.date_range(start=last_date + timedelta(days=1), periods=days_ahead, freq="D")
        
        X_forecast = self.create_features(forecast_dates)
        # Adjust 't' for the forecasting horizon
        X_forecast["t"] = np.arange(start_t, start_t + days_ahead)
        
        # Predict trend
        trend_preds = trend_model.predict(X_forecast[["t"]])
        
        # Predict residuals
        xgb_features = X_forecast.drop(columns=["t"])
        residual_preds = xgb_model.predict(xgb_features)
        
        # Combine
        predictions = trend_preds + residual_preds
        predictions = np.clip(predictions, 0, None)  # demand cannot be negative
        
        results = []
        for dt, val in zip(forecast_dates, predictions):
            results.append({
                "date": dt.date().isoformat(),
                "predicted_demand": round(float(val), 2)
            })
        return results
