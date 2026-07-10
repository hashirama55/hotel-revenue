from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import sync_engine, SessionLocal, Base
from app.routers.api import router as api_router

# Import ML model instances to load into memory
from app.ml.dynamic_pricing.model import DynamicPricingModel
from app.ml.demand_forecasting.model import DemandForecaster
from app.ml.personalized_marketing.model import MarketingRecommender
from app.ml.fraud_detection.model import FraudDetector

@asynccontextmanager
async def lifespan(app: FastAPI):
    # --- Startup ---
    print("Initializing Database tables (sync)...")
    Base.metadata.create_all(bind=sync_engine)
    
    # Load ML models into app state
    print("Loading ML models into app memory...")
    app.state.pricing_model = DynamicPricingModel()
    app.state.forecaster = DemandForecaster()
    
    db = SessionLocal()
    try:
        app.state.recommender = MarketingRecommender()
        app.state.recommender.train(db)  # Fast RFM/CF train
        
        app.state.detector = FraudDetector()
        # Train on startup if not already trained
        if not app.state.detector.is_trained:
            print("Training Fraud Detector...")
            app.state.detector.train(db)
            
        if not app.state.pricing_model.is_trained:
            print("Training Dynamic Pricing...")
            app.state.pricing_model.train(db)
            
        if not app.state.forecaster.is_trained:
            print("Training Demand Forecaster...")
            app.state.forecaster.train(db)
    finally:
        db.close()
        
    print("ML models loaded and ready.")
    yield
    # --- Shutdown ---
    print("Shutting down API. Releasing resources...")

app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    lifespan=lifespan
)

# CORS middleware config
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # allow all origins in docker/dev environment
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount Routers
app.include_router(api_router, prefix=settings.API_V1_STR)

@app.get("/")
def read_root():
    return {
        "status": "online",
        "project": settings.PROJECT_NAME,
        "docs_url": "/docs"
    }
