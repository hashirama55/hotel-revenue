import os
import sys
import time

# Add parent directory to path so we can import app modules
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.database import sync_engine, SessionLocal, Base
from data.generator import generate_synthetic_data

from app.ml.dynamic_pricing.model import DynamicPricingModel
from app.ml.demand_forecasting.model import DemandForecaster
from app.ml.personalized_marketing.model import MarketingRecommender
from app.ml.fraud_detection.model import FraudDetector

def main():
    print("Starting system pre-training and database seeding...")
    
    # 1. Create tables if they do not exist
    print("Creating database tables...")
    Base.metadata.create_all(bind=sync_engine)
    
    db = SessionLocal()
    try:
        # Check if database is already seeded
        from app.models.orm_models import Room
        room_count = db.query(Room).count()
        if room_count == 0:
            print("Database is empty. Generating synthetic history (this may take up to 1 minute)...")
            generate_synthetic_data(db, num_days_history=365)
            print("Database seeding completed.")
        else:
            print(f"Database already seeded with {room_count} rooms. Skipping generation.")
            
        # 2. Train and save models
        print("\n--- Training Dynamic Pricing Model ---")
        pricing_model = DynamicPricingModel()
        success = pricing_model.train(db)
        print(f"Dynamic Pricing training success: {success}")
        
        print("\n--- Training Demand Forecasting Model ---")
        forecaster = DemandForecaster()
        success = forecaster.train(db)
        print(f"Demand Forecasting training success: {success}")
        
        print("\n--- Training Marketing Recommendation Model ---")
        recommender = MarketingRecommender()
        success = recommender.train(db)
        print(f"Marketing Recommender training success: {success}")
        
        print("\n--- Training Fraud Detection Model ---")
        fraud_detector = FraudDetector()
        success = fraud_detector.train(db)
        print(f"Fraud Detection training success: {success}")
        
        print("\nAll systems initialized and trained successfully!")
        
    except Exception as e:
        print(f"Error during pre-training: {e}")
        import traceback
        traceback.print_exc()
    finally:
        db.close()

if __name__ == "__main__":
    main()
