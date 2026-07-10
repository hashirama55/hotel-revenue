import pandas as pd
import numpy as np
from datetime import date
from sqlalchemy.orm import Session
from app.models.orm_models import Guest, Booking, Transaction

PACKAGES = [
    "Spa Wellness Retreat", 
    "Fine Dining Experience", 
    "City Guided Tour", 
    "Winery Excursion", 
    "Late Checkout", 
    "Executive Lounge Access"
]

class MarketingRecommender:
    def __init__(self):
        self.guest_segments = {}  # guest_id -> segment
        self.item_similarity = None  # matrix
        self.package_purchase_matrix = None  # pivot table
        self.is_trained = False

    def train(self, db: Session):
        # 1. RFM Analysis
        guests = db.query(Guest).all()
        if not guests:
            print("No guests to analyze for RFM.")
            return False

        # Build booking & transaction summary per guest
        today = date.today()
        rfm_data = []

        for guest in guests:
            bookings = guest.bookings
            if not bookings:
                rfm_data.append({
                    "guest_id": guest.id,
                    "recency": 365,
                    "frequency": 0,
                    "monetary": 0.0
                })
                continue
            
            # Recency
            last_booking_date = max(b.check_in_date for b in bookings)
            recency = (today - last_booking_date).days
            
            # Frequency
            frequency = len(bookings)
            
            # Monetary
            monetary = sum(sum(tx.amount for tx in b.transactions if tx.status == "Approved") for b in bookings)
            
            rfm_data.append({
                "guest_id": guest.id,
                "recency": recency,
                "frequency": frequency,
                "monetary": monetary
            })

        df_rfm = pd.DataFrame(rfm_data)
        
        # Segment thresholds (quantiles)
        r_labels = [3, 2, 1]  # lower recency (recent booking) is better
        f_labels = [1, 2, 3]  # higher frequency is better
        m_labels = [1, 2, 3]  # higher monetary is better

        # Handle edge case where quantiles might have duplicate bins
        def get_q_score(series, labels, reverse=False):
            try:
                return pd.qcut(series, q=3, labels=labels, duplicates="drop")
            except Exception:
                # Fallback to simple binning
                ranks = series.rank(method="first")
                return pd.qcut(ranks, q=3, labels=labels)

        df_rfm["R"] = get_q_score(df_rfm["recency"], r_labels).astype(int)
        df_rfm["F"] = get_q_score(df_rfm["frequency"], f_labels).astype(int)
        df_rfm["M"] = get_q_score(df_rfm["monetary"], m_labels).astype(int)
        
        df_rfm["RFM_Score"] = df_rfm["R"] * 100 + df_rfm["F"] * 10 + df_rfm["M"]
        
        # Segment logic
        def assign_segment(row):
            rfm = row["RFM_Score"]
            r, f, m = row["R"], row["F"], row["M"]
            if r >= 2 and f >= 2 and m >= 2:
                return "Champions / VIP"
            elif r >= 2 and f >= 1:
                return "Loyal Customers"
            elif r == 1 and f >= 2:
                return "At Risk / Slipping"
            elif r >= 2 and f == 1:
                return "New / Promising"
            else:
                return "Lost / Dormant"

        df_rfm["segment"] = df_rfm.apply(assign_segment, axis=1)
        self.guest_segments = df_rfm.set_index("guest_id")["segment"].to_dict()

        # 2. Collaborative Filtering (Simulate Package Preferences based on guest ID + segment)
        # We'll create a simulated purchase matrix where guests have bought packages
        np.random.seed(42)
        package_purchases = []
        for guest in guests:
            # VIPs buy more, lost buy less
            seg = self.guest_segments.get(guest.id, "Lost / Dormant")
            prob = {"Champions / VIP": 0.7, "Loyal Customers": 0.4, "New / Promising": 0.2, "At Risk / Slipping": 0.3, "Lost / Dormant": 0.05}[seg]
            
            for pkg in PACKAGES:
                # Add some correlation based on guest ID or segment
                # E.g., VIPs love Executive Lounge & Spa, Corporates love Late Checkout, etc.
                personal_bias = 0.0
                if seg == "Champions / VIP" and pkg in ["Spa Wellness Retreat", "Executive Lounge Access"]:
                    personal_bias = 0.2
                if guest.id % 3 == 0 and pkg == "Fine Dining Experience":
                    personal_bias = 0.3
                if guest.id % 2 == 0 and pkg == "City Guided Tour":
                    personal_bias = 0.15
                
                if np.random.rand() < (prob + personal_bias):
                    package_purchases.append({"guest_id": guest.id, "package": pkg, "purchased": 1})
                else:
                    package_purchases.append({"guest_id": guest.id, "package": pkg, "purchased": 0})

        df_pkg = pd.DataFrame(package_purchases)
        self.package_purchase_matrix = df_pkg.pivot(index="guest_id", columns="package", values="purchased").fillna(0)

        # Calculate Item-to-Item Cosine Similarity
        # Normalize items
        norm = np.linalg.norm(self.package_purchase_matrix, axis=0)
        norm[norm == 0] = 1.0  # avoid division by zero
        normalized_matrix = self.package_purchase_matrix / norm
        
        self.item_similarity = pd.DataFrame(
            np.dot(normalized_matrix.T, normalized_matrix),
            index=PACKAGES,
            columns=PACKAGES
        )
        self.is_trained = True
        return True

    def recommend_packages(self, guest_id: int, top_n: int = 2) -> list:
        if not self.is_trained or guest_id not in self.package_purchase_matrix.index:
            # Fallback random recommendations or top popular
            return PACKAGES[:top_n]

        guest_vector = self.package_purchase_matrix.loc[guest_id]
        purchased_items = guest_vector[guest_vector == 1].index.tolist()
        
        # Calculate score for other items based on item similarity
        scores = {}
        for pkg in PACKAGES:
            if pkg in purchased_items:
                continue
            
            # Weighted average score based on items purchased
            sim_sum = 0.0
            weighted_score = 0.0
            for purchased_pkg in purchased_items:
                sim = self.item_similarity.loc[pkg, purchased_pkg]
                weighted_score += sim
                sim_sum += 1.0
            
            scores[pkg] = (weighted_score / sim_sum) if sim_sum > 0 else 0.0

        # Sort recommendations
        recommended = sorted(scores.items(), key=lambda x: x[1], reverse=True)
        rec_list = [item[0] for item in recommended[:top_n]]
        
        # If not enough recommendations, fill with unpurchased items
        if len(rec_list) < top_n:
            for pkg in PACKAGES:
                if len(rec_list) >= top_n:
                    break
                if pkg not in purchased_items and pkg not in rec_list:
                    rec_list.append(pkg)
                    
        return rec_list

    def get_guest_segment(self, guest_id: int) -> str:
        return self.guest_segments.get(guest_id, "New / Promising")
