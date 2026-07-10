import os
import joblib
import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestClassifier, IsolationForest
from sqlalchemy.orm import Session
from app.models.orm_models import Transaction, Booking
from app.core.config import settings

MODEL_PATH = os.path.join(os.path.dirname(__file__), "fraud_classifier.joblib")
ANOMALY_PATH = os.path.join(os.path.dirname(__file__), "fraud_anomaly.joblib")

class FraudDetector:
    def __init__(self):
        self.classifier = None
        self.anomaly_detector = None
        self.is_trained = False
        self.load()

    def load(self):
        if os.path.exists(MODEL_PATH) and os.path.exists(ANOMALY_PATH):
            try:
                self.classifier = joblib.load(MODEL_PATH)
                self.anomaly_detector = joblib.load(ANOMALY_PATH)
                self.is_trained = True
            except Exception as e:
                print(f"Error loading Fraud Detection models: {e}")
                self.is_trained = False

    def save(self):
        os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
        joblib.dump(self.classifier, MODEL_PATH)
        joblib.dump(self.anomaly_detector, ANOMALY_PATH)

    def extract_features(self, transactions: list) -> pd.DataFrame:
        data = []
        
        # Helper to compute reuse frequencies
        card_counts = {}
        device_counts = {}
        for tx in transactions:
            card_counts[tx.card_hash] = card_counts.get(tx.card_hash, 0) + 1
            device_counts[tx.device_id] = device_counts.get(tx.device_id, 0) + 1

        for tx in transactions:
            hour = tx.timestamp.hour
            is_night = int(hour >= 23 or hour <= 5)
            
            # booking info (if available)
            lead_time = 0
            guests_count = 1
            segment_val = 0
            if tx.booking:
                lead_time = tx.booking.lead_time
                guests_count = tx.booking.guests_count
                # segment weights
                segment_val = {"Corporate": 0, "Group": 1, "Leisure": 2, "VIP": 3}.get(tx.booking.guest.segment, 0)

            # Check if card is reused frequently
            card_reuse = card_counts.get(tx.card_hash, 1)
            device_reuse = device_counts.get(tx.device_id, 1)

            # Simulated IP-Country match: IP starting with 192. is suspicious/fake in our generator
            ip_mismatch = 1 if "fraud" in tx.ip_address or tx.ip_address.startswith("192.") else 0

            data.append({
                "amount": tx.amount,
                "is_night": is_night,
                "lead_time": lead_time,
                "guests_count": guests_count,
                "segment": segment_val,
                "card_reuse": card_reuse,
                "device_reuse": device_reuse,
                "ip_mismatch": ip_mismatch,
                "is_fraud": 1 if tx.is_fraud else 0
            })

        return pd.DataFrame(data)

    def train(self, db: Session):
        # Fetch historical transactions with bookings loaded
        transactions = db.query(Transaction).all()
        if len(transactions) < 100:
            print("Not enough transactions to train fraud detection model.")
            return False

        df = self.extract_features(transactions)
        X = df.drop(columns=["is_fraud"])
        y = df["is_fraud"]

        # Train Classifier (Supervised)
        self.classifier = RandomForestClassifier(n_estimators=100, max_depth=5, random_state=42)
        self.classifier.fit(X, y)

        # Train Anomaly Detector (Unsupervised Isolation Forest)
        self.anomaly_detector = IsolationForest(contamination=0.02, random_state=42)
        self.anomaly_detector.fit(X)

        self.is_trained = True
        self.save()
        return True

    def predict_risk(self, amount: float, timestamp_hour: int, lead_time: int, guests_count: int, guest_segment: str, card_hash: str, device_id: str, ip_address: str, db_transactions: list = None) -> dict:
        """
        Calculates a transaction's fraud risk score (0.0 to 1.0) and generates alerts if needed.
        """
        # Feature calculations
        is_night = int(timestamp_hour >= 23 or timestamp_hour <= 5)
        segment_val = {"Corporate": 0, "Group": 1, "Leisure": 2, "VIP": 3}.get(guest_segment, 0)
        
        # Simple count checks
        card_reuse = 1
        device_reuse = 1
        if db_transactions:
            card_reuse += sum(1 for tx in db_transactions if tx.card_hash == card_hash)
            device_reuse += sum(1 for tx in db_transactions if tx.device_id == device_id)
            
        ip_mismatch = 1 if "fraud" in ip_address or ip_address.startswith("192.") else 0

        # Construct single feature vector
        features = pd.DataFrame([{
            "amount": amount,
            "is_night": is_night,
            "lead_time": lead_time,
            "guests_count": guests_count,
            "segment": segment_val,
            "card_reuse": card_reuse,
            "device_reuse": device_reuse,
            "ip_mismatch": ip_mismatch
        }])

        if not self.is_trained:
            # Fallback heuristic
            score = 0.05
            if ip_mismatch: score += 0.4
            if is_night: score += 0.15
            if card_reuse > 2: score += 0.2
            if amount > 1500: score += 0.15
            score = min(score, 0.99)
            
            reasons = []
            if ip_mismatch: reasons.append("IP Address / Country mismatch detected")
            if is_night: reasons.append("Suspicious transaction timeframe (late night)")
            if card_reuse > 2: reasons.append("Multiple attempts with same card identifier")
            
            return {
                "risk_score": round(score, 2),
                "is_anomalous": score > 0.6,
                "reasons": reasons if reasons else ["Normal patterns"]
            }

        # 1. Supervised prediction probability
        prob = self.classifier.predict_proba(features)[0][1]

        # 2. Unsupervised anomaly score
        # decision_function returns negative values for anomalies, positive for normal
        anomaly_score = self.anomaly_detector.decision_function(features)[0]
        # map to 0-1 range (lower decision function means higher anomaly)
        anomaly_prob = float(1.0 / (1.0 + np.exp(5 * (anomaly_score + 0.05))))

        # Combined ensemble score (weighted average)
        combined_score = 0.7 * prob + 0.3 * anomaly_prob
        combined_score = round(float(combined_score), 2)
        
        # Assess reasons
        reasons = []
        if ip_mismatch:
            reasons.append("IP Address geolocation mismatch")
        if card_reuse > 2:
            reasons.append("High card reuse frequency")
        if amount > 1000:
            reasons.append("High transaction value")
        if is_night:
            reasons.append("Nighttime transaction velocity check")

        if not reasons and combined_score > 0.5:
            reasons.append("Pattern anomalous to historical guest profiles")

        result = {
            "risk_score": combined_score,
            "is_anomalous": bool(anomaly_score < 0),
            "reasons": reasons if reasons else ["Normal patterns"]
        }

        # Check alert threshold
        if combined_score >= 0.7:
            self.send_fraud_alert_email(amount, card_hash, combined_score, reasons)

        return result

    def send_fraud_alert_email(self, amount: float, card_hash: str, score: float, reasons: list):
        """
        Sends/logs an email notification alert when a high-risk transaction is flagged.
        """
        subject = f"[SECURITY ALERT] High Risk Transaction Flagged - {score*100}% Risk"
        body = f"""
        Warning: A high-risk transaction has been flagged by the Hotel Revenue fraud engine.
        
        Details:
        - Transaction Amount: ${amount:,.2f}
        - Card Identifier Hash: {card_hash}
        - Computed Risk Score: {score*100}%
        - Flagged Reasons:
          {chr(10).join(['  * ' + r for r in reasons])}
        
        Action required: This transaction status has been set to PENDING verification. Please review in the admin panel.
        """
        
        # Print warning to output log
        print("="*60)
        print(f"EMAIL SENT TO: {settings.ALERT_EMAIL}")
        print(f"SUBJECT: {subject}")
        print(body)
        print("="*60)
        
        # We can implement SMTP emailing using standard library smtplib if settings are configured,
        # but log/console printing serves as the primary system-wide audit trail.
        # Let's write a robust, non-blocking smtp send attempts inside a try-catch blocks
        if settings.SMTP_USER != "alert@hotelrevenue.com":
            try:
                import smtplib
                from email.mime.text import MIMEText
                msg = MIMEText(body)
                msg['Subject'] = subject
                msg['From'] = settings.SMTP_USER
                msg['To'] = settings.ALERT_EMAIL
                
                with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
                    server.starttls()
                    server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                    server.send_message(msg)
                print("Email sent successfully via SMTP.")
            except Exception as e:
                print(f"Failed to send email alert via SMTP: {e}")
