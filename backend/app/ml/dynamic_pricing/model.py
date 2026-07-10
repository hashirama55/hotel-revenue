import os
import joblib
import pandas as pd
import numpy as np
from xgboost import XGBRegressor
from sklearn.preprocessing import LabelEncoder
from sqlalchemy.orm import Session
from app.models.orm_models import PricingLog

MODEL_PATH = os.path.join(os.path.dirname(__file__), "pricing_model.joblib")
ENCODER_PATH = os.path.join(os.path.dirname(__file__), "room_encoder.joblib")

class DynamicPricingModel:
    def __init__(self):
        self.model = None
        self.encoder = LabelEncoder()
        self.is_trained = False
        self.load()

    def load(self):
        if os.path.exists(MODEL_PATH) and os.path.exists(ENCODER_PATH):
            try:
                self.model = joblib.load(MODEL_PATH)
                self.encoder = joblib.load(ENCODER_PATH)
                self.is_trained = True
            except Exception as e:
                print(f"Error loading Dynamic Pricing model: {e}")
                self.is_trained = False

    def save(self):
        os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
        joblib.dump(self.model, MODEL_PATH)
        joblib.dump(self.encoder, ENCODER_PATH)

    def preprocess_data(self, df: pd.DataFrame, fit_encoder: bool = False):
        df = df.copy()
        # Encode room type
        if fit_encoder:
            df["room_type_encoded"] = self.encoder.fit_transform(df["room_type"])
        else:
            # handle unseen room types gracefully
            room_types = self.encoder.classes_
            df["room_type"] = df["room_type"].apply(lambda x: x if x in room_types else room_types[0])
            df["room_type_encoded"] = self.encoder.transform(df["room_type"])
        
        # Encode season
        season_map = {"Low": 0, "Mid": 1, "Peak": 2}
        df["season_encoded"] = df["season"].map(season_map).fillna(0)
        
        # Weekend boolean to int
        df["is_weekend"] = df["is_weekend"].astype(int)
        
        # Define features
        features = ["room_type_encoded", "occupancy_rate", "competitor_price", "is_weekend", "season_encoded"]
        return df[features], df["recommended_price"]

    def train(self, db: Session):
        # Fetch pricing history
        logs = db.query(PricingLog).all()
        if len(logs) < 100:
            print("Not enough pricing logs to train dynamic pricing model.")
            return False

        data = []
        for log in logs:
            data.append({
                "room_type": log.room_type,
                "occupancy_rate": log.occupancy_rate,
                "competitor_price": log.competitor_price,
                "is_weekend": log.is_weekend,
                "season": log.season,
                "recommended_price": log.recommended_price
            })

        df = pd.DataFrame(data)
        X, y = self.preprocess_data(df, fit_encoder=True)

        self.model = XGBRegressor(
            n_estimators=100,
            learning_rate=0.08,
            max_depth=5,
            random_state=42
        )
        self.model.fit(X, y)
        self.is_trained = True
        self.save()
        return True

    def predict(self, room_type: str, occupancy_rate: float, competitor_price: float, is_weekend: bool, season: str) -> float:
        if not self.is_trained:
            # Fallback heuristic if not trained
            base_prices = {"Standard": 100.0, "Deluxe": 180.0, "Suite": 300.0, "Penthouse": 600.0}
            base = base_prices.get(room_type, 100.0)
            season_mult = {"Low": 0.8, "Mid": 1.0, "Peak": 1.3}.get(season, 1.0)
            weekend_mult = 1.15 if is_weekend else 0.95
            occ_mult = 1.0 + (occupancy_rate - 0.5) * 0.4
            fallback_price = base * season_mult * weekend_mult * occ_mult
            return round(max(base * 0.6, fallback_price), 2)

        df = pd.DataFrame([{
            "room_type": room_type,
            "occupancy_rate": occupancy_rate,
            "competitor_price": competitor_price,
            "is_weekend": is_weekend,
            "season": season,
            "recommended_price": 0.0  # Dummy target
        }])

        X, _ = self.preprocess_data(df, fit_encoder=False)
        pred = self.model.predict(X)[0]
        return round(float(pred), 2)
