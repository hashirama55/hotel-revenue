from sqlalchemy import Column, Integer, String, Float, Boolean, Date, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base

class Room(Base):
    __tablename__ = "rooms"

    id = Column(Integer, primary_key=True, index=True)
    room_number = Column(String, unique=True, index=True)
    room_type = Column(String, index=True)  # Standard, Deluxe, Suite, Penthouse
    base_price = Column(Float)
    capacity = Column(Integer)
    status = Column(String, default="available")  # available, occupied, maintenance

    bookings = relationship("Booking", back_populates="room")


class Guest(Base):
    __tablename__ = "guests"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    email = Column(String, unique=True, index=True)
    segment = Column(String)  # Corporate, Leisure, Group, VIP
    loyalty_tier = Column(String)  # None, Silver, Gold, Platinum

    bookings = relationship("Booking", back_populates="guest")


class Booking(Base):
    __tablename__ = "bookings"

    id = Column(Integer, primary_key=True, index=True)
    guest_id = Column(Integer, ForeignKey("guests.id"))
    room_id = Column(Integer, ForeignKey("rooms.id"))
    check_in_date = Column(Date, index=True)
    check_out_date = Column(Date, index=True)
    price_per_night = Column(Float)
    status = Column(String)  # Confirmed, Cancelled, CheckedIn, CheckedOut
    lead_time = Column(Integer)  # Days between booking and check-in
    booking_channel = Column(String)  # Direct, OTA, Agent
    guests_count = Column(Integer)
    created_at = Column(DateTime)

    guest = relationship("Guest", back_populates="bookings")
    room = relationship("Room", back_populates="bookings")
    transactions = relationship("Transaction", back_populates="booking")


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    booking_id = Column(Integer, ForeignKey("bookings.id"), nullable=True)
    amount = Column(Float)
    timestamp = Column(DateTime, index=True)
    card_hash = Column(String)
    status = Column(String)  # Approved, Declined, Refunded
    is_fraud = Column(Boolean, default=False, index=True)
    fraud_score = Column(Float, default=0.0)
    device_id = Column(String)
    ip_address = Column(String)

    booking = relationship("Booking", back_populates="transactions")


class PricingLog(Base):
    __tablename__ = "pricing_logs"

    id = Column(Integer, primary_key=True, index=True)
    room_type = Column(String, index=True)
    date = Column(Date, index=True)
    base_price = Column(Float)
    recommended_price = Column(Float)
    occupancy_rate = Column(Float)
    competitor_price = Column(Float)
    is_weekend = Column(Boolean)
    season = Column(String)  # Low, Mid, Peak
    updated_at = Column(DateTime)


class StaffSchedule(Base):
    __tablename__ = "staff_schedules"

    id = Column(Integer, primary_key=True, index=True)
    employee_name = Column(String)
    role = Column(String)  # Reception, Housekeeping, Kitchen, Security
    shift_date = Column(Date, index=True)
    hours_worked = Column(Float)
    hourly_rate = Column(Float)
    total_cost = Column(Float)
