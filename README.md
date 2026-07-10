# 🏨 RevNet.AI — Hotel Revenue Optimization System

RevNet.AI is an end-to-end, machine-learning-powered revenue management and operations console designed to maximize hotel profitability, optimize staffing resources, automate marketing packages, and detect transaction anomalies. 

The application is structured as a modern full-stack application featuring a **FastAPI** backend serving ML predictions and database integration, a **Next.js (App Router)** interactive analytics dashboard, and a **PostgreSQL** database.

---

## 🏗️ Architecture Overview

The system operates on an integrated pipeline where transactional data informs machine learning engines to generate live pricing, staffing, marketing, and security recommendations.

```mermaid
graph TD
    db[(PostgreSQL DB)] -->|Seed History| scripts[Pre-train Script]
    scripts -->|Save joblib Models| ML[ML Engine]
    
    subgraph FastAPI Backend
        main[app/main.py] --> ML
        api[app/routers/api.py] -->|Query| DB[(Active Database)]
        ML -->|Predict & Solve| api
    end
    
    subgraph NextJS Frontend
        dashboard[Dashboard UI] -->|REST APIs / WebSockets| api
    end
```

---

## 🧠 Machine Learning & Decision Engines

RevNet.AI incorporates five distinct analytical engines to optimize different aspects of hotel management:

### 1. Dynamic Pricing Engine
*   **Module**: [`app/ml/dynamic_pricing/model.py`](file:///home/arther/Desktop/hotel-revenue/backend/app/ml/dynamic_pricing/model.py)
*   **Model**: XGBoost Regressor (`XGBRegressor`)
*   **Inputs**: Room type (encoded), current occupancy rate ($0.0 - 1.0$), competitor pricing, weekend indicator, and seasonal indicator (Low, Mid, Peak).
*   **Fallback Heuristic**: If the model is untrained, it utilizes a custom heuristic:
    $$\text{Price} = \text{Base Price} \times \text{Season Mult} \times \text{Weekend Mult} \times \text{Occupancy Mult}$$
*   **Real-time Simulation**: Exposes a WebSocket connection ([`pricing/live-stream`](file:///home/arther/Desktop/hotel-revenue/backend/app/routers/api.py#L246-L296)) simulating rapid occupancy shifts and recommended price updates.

### 2. Demand Forecasting Model
*   **Module**: [`app/ml/demand_forecasting/model.py`](file:///home/arther/Desktop/hotel-revenue/backend/app/ml/demand_forecasting/model.py)
*   **Model**: Hybrid Trend + Seasonal Forecaster
    1.  **Trend**: Linear Regression (`LinearRegression`) on time index $t$.
    2.  **Seasonal Residuals**: XGBoost Regressor (`XGBRegressor`) mapping calendar indicators:
        *   Day of week (one-hot encoded).
        *   Yearly seasonality modeled via 3 Fourier harmonics (sine/cosine terms).
*   **Output**: Multi-day forecasted occupancy trends for each room category (Standard, Deluxe, Suite, Penthouse).

### 3. Resource & Staffing Optimizer
*   **Module**: [`app/ml/resource_optimization/optimizer.py`](file:///home/arther/Desktop/hotel-revenue/backend/app/ml/resource_optimization/optimizer.py)
*   **Algorithm**: Continuous Linear Programming via PuLP (CBC Solver)
*   **Objective**: Minimize labor costs across shifts:
    $$\text{Minimize} \sum (\text{Hours}_{\text{Role}} \times \text{Hourly Rate}_{\text{Role}})$$
*   **Constraints**:
    *   **Security**: Always $\ge 24.0$ hours.
    *   **Reception**: $\ge 24.0$ hours if occupancy $> 60\%$, else $\ge 16.0$ hours.
    *   **Kitchen**: $\ge 16.0$ hours if occupancy $> 50\%$, else $\ge 8.0$ hours.
    *   **Housekeeping**: $\ge \max(8.0, 0.5 \times \text{Occupied Rooms})$ hours.
*   **Output**: Optimized hours per role, estimated headcount, total cost, and total savings against a static baseline schedule.

### 4. Personalized Marketing & RFM Segmentation
*   **Module**: [`app/ml/personalized_marketing/model.py`](file:///home/arther/Desktop/hotel-revenue/backend/app/ml/personalized_marketing/model.py)
*   **Algorithms**: RFM Analysis + Item-based Collaborative Filtering
    *   **RFM (Recency, Frequency, Monetary)**: Segments guests into *Champions/VIP*, *Loyal*, *Promising*, *At Risk*, or *Lost* using statistical quantiles.
    *   **Item-based Collaborative Filtering**: Leverages cosine similarity of historical package selections to recommend personalized packages (e.g. *Spa Wellness Retreat*, *Fine Dining Experience*, etc.).

### 5. Security & Transaction Fraud Detector
*   **Module**: [`app/ml/fraud_detection/model.py`](file:///home/arther/Desktop/hotel-revenue/backend/app/ml/fraud_detection/model.py)
*   **Model**: Hybrid Ensemble Classifier
    *   **Supervised Classifer**: Random Forest (`RandomForestClassifier`) trained on booking metadata, lead time, and reuse history.
    *   **Unsupervised Anomaly Detector**: Isolation Forest (`IsolationForest`) measuring general transactional deviation.
*   **Inputs & Signals**: Card/device reuse frequencies, transactional lead time, night-time booking velocity, and IP geolocation mismatch.
*   **Alerting**: Transactions with combined scores $\ge 0.70$ are flagged as `Declined` and automatically fire SMTP email warning logs to [`ALERT_EMAIL`](file:///home/arther/Desktop/hotel-revenue/backend/app/core/config.py#L29).

---

## 📁 Project Structure

```text
├── backend/
│   ├── app/
│   │   ├── core/              # DB connections, App Configuration
│   │   ├── ml/                # Predictors and Optimization algorithms
│   │   ├── models/            # SQLAlchemy database tables
│   │   ├── routers/           # FastAPI REST & WebSocket endpoints
│   │   └── main.py            # Lifespan handlers, Middleware definitions
│   ├── data/
│   │   └── generator.py       # Realistic synthetic history engine
│   ├── scripts/
│   │   └── pretrain_models.py # DB migrations, seeding, & ML training script
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/               # Next.js pages (pricing, fraud, marketing...)
│   │   ├── components/        # Layout elements (Sidebar, KPI Cards)
│   │   └── lib/               # API clients & configuration
│   ├── Dockerfile
│   └── package.json
└── docker-compose.yml         # Dev services orchestration file
```

---

## 🚀 Getting Started

### Prerequisites
*   Docker & Docker Compose installed.
*   *Alternatively (for manual runs)*: Python 3.10+ and Node.js 18+ installed locally.

---

### Run with Docker Compose (Recommended)

1.  **Launch Services**:
    Build and run the Postgres database, FastAPI server, and Next.js frontend:
    ```bash
    docker-compose up --build
    ```

2.  **Seed Database & Pre-train Models**:
    While the services are running, execute the pre-train script to generate 1 year of synthetic transaction history and fit all model parameters:
    ```bash
    docker-compose exec backend python -m scripts.pretrain_models
    ```

3.  **Explore the Applications**:
    *   **Dashboard Console (Frontend)**: [http://localhost:3000](http://localhost:3000)
    *   **Swagger API Docs (Backend)**: [http://localhost:8000/docs](http://localhost:8000/docs)
    *   **PostgreSQL Database**: Port `5432` (Credentials inside [`docker-compose.yml`](file:///home/arther/Desktop/hotel-revenue/docker-compose.yml))

---

### Run Locally (Manual Development)

#### 1. Setup Postgres
Ensure you have an active PostgreSQL server with a database named `hotel_revenue`. Alternatively, update the connection strings in `backend/app/core/config.py`.

#### 2. Run Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate  # on Windows: venv\Scripts\activate
pip install -r requirements.txt

# Seed the database and train the models
python -m scripts.pretrain_models

# Run the FastAPI dev server
uvicorn app.main:app --reload --port 8000
```

#### 3. Run Frontend
```bash
cd frontend
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## ⚙️ Environment Variables

The backend service requires several environment variables to be configured. Mandatory secrets do not have hardcoded defaults in the code and must be supplied via a `.env` file in the `backend/` directory or directly in the shell environment.

### Secrets (Mandatory)

| Environment Variable | Source / Default in `.env` | Description |
| :--- | :--- | :--- |
| `SECRET_KEY` | `supersecretkeyforhotelrevenueoptimisation123456!` | Encryption secret key for token validation |
| `POSTGRES_PASSWORD` | `postgres` | Password for database user |
| `SMTP_PASSWORD` | `password` | Password for alert sender SMTP account |

### Configuration (Optional)

| Environment Variable | Default Value | Description |
| :--- | :--- | :--- |
| `POSTGRES_SERVER` | `db` | Host address of Postgres instance |
| `POSTGRES_USER` | `postgres` | Database username |
| `POSTGRES_DB` | `hotel_revenue` | Main SQL schema database name |
| `ALERT_EMAIL` | `admin@hotelrevenue.com` | Destination email for security reports |
| `SMTP_HOST` | `smtp.gmail.com` | Outgoing SMTP mail server |
| `SMTP_PORT` | `587` | Outgoing mail server TLS port |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000/api/v1` | Next.js REST connection target |
| `NEXT_PUBLIC_WS_URL` | `ws://localhost:8000/api/v1` | Next.js dynamic WebSocket endpoint |

---

## 🛡️ License

This project is licensed under the MIT License - see the [`LICENSE`](file:///home/arther/Desktop/hotel-revenue/LICENSE) file for details.
