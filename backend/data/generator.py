import random
from datetime import datetime, date, timedelta
import numpy as np
import pandas as pd
from sqlalchemy.orm import Session
from app.models.orm_models import Room, Guest, Booking, Transaction, PricingLog, StaffSchedule

# Setup seed for reproducibility
random.seed(42)
np.random.seed(42)

ROOM_TYPES = {
    "Standard": {"capacity": 2, "base_price": 100.0, "count": 50},
    "Deluxe": {"capacity": 3, "base_price": 180.0, "count": 30},
    "Suite": {"capacity": 4, "base_price": 300.0, "count": 15},
    "Penthouse": {"capacity": 6, "base_price": 600.0, "count": 5}
}

SEGMENTS = ["Corporate", "Leisure", "Group", "VIP"]
LOYALTY_TIERS = ["None", "Silver", "Gold", "Platinum"]
CHANNELS = ["Direct", "OTA", "Agent"]
ROLES = {
    "Reception": 20.0,
    "Housekeeping": 15.0,
    "Kitchen": 18.0,
    "Security": 22.0
}

def generate_synthetic_data(db: Session, num_days_history: int = 365):
    # 1. Create Rooms
    rooms = []
    room_id_counter = 1
    for r_type, info in ROOM_TYPES.items():
        prefix = {"Standard": "S", "Deluxe": "D", "Suite": "STE", "Penthouse": "P"}.get(r_type, "R")
        for i in range(1, info["count"] + 1):
            room = Room(
                id=room_id_counter,
                room_number=f"{prefix}{i:03d}",
                room_type=r_type,
                base_price=info["base_price"],
                capacity=info["capacity"],
                status="available"
            )
            rooms.append(room)
            room_id_counter += 1
    db.add_all(rooms)
    db.commit()
    
    # 2. Create Guests
    guests = []
    names = ["John Smith", "Jane Doe", "Michael Brown", "Emma Davis", "David Wilson", 
             "Olivia Taylor", "James Anderson", "Sophia Thomas", "Robert Martin", "Isabella Jackson",
             "William Lee", "Mia Thompson", "Joseph White", "Charlotte Harris", "Thomas Martin",
             "Amelia Clark", "Charles Lewis", "Evelyn Rodriguez", "Daniel Walker", "Abigail Hall"]
    
    # Let's generate 300 guests
    for i in range(1, 301):
        name = random.choice(names) + f" {i}"
        email = f"guest{i}@example.com"
        segment = np.random.choice(SEGMENTS, p=[0.3, 0.5, 0.15, 0.05])
        loyalty = np.random.choice(LOYALTY_TIERS, p=[0.7, 0.18, 0.09, 0.03])
        guest = Guest(
            id=i,
            name=name,
            email=email,
            segment=segment,
            loyalty_tier=loyalty
        )
        guests.append(guest)
    db.add_all(guests)
    db.commit()

    # 3. Generate Daily Bookings, Pricing Logs, Schedules, and Transactions
    start_date = date.today() - timedelta(days=num_days_history)
    
    booking_id_counter = 1
    transaction_id_counter = 1
    schedule_id_counter = 1
    pricing_log_counter = 1

    all_pricing_logs = []
    all_bookings = []
    all_transactions = []
    all_schedules = []

    # Map dates to help determine occupancy
    occupancy_tracker = {r_type: {} for r_type in ROOM_TYPES}

    for day_offset in range(num_days_history + 30):  # include 30 days future forecast/bookings
        current_date = start_date + timedelta(days=day_offset)
        is_weekend = current_date.weekday() in [4, 5]  # Fri, Sat
        
        # Determine season
        month = current_date.month
        if month in [6, 7, 8, 12]:
            season = "Peak"
            season_mult = 1.3
        elif month in [4, 5, 9, 10]:
            season = "Mid"
            season_mult = 1.0
        else:
            season = "Low"
            season_mult = 0.8

        # Competitor pricing
        comp_rates = {}
        for r_type, info in ROOM_TYPES.items():
            base = info["base_price"]
            noise = np.random.normal(0, 5)
            comp_rates[r_type] = round(base * season_mult * (1.1 if is_weekend else 0.95) + noise, 2)

        # Generate Pricing Logs (for past and future days)
        for r_type, info in ROOM_TYPES.items():
            # Calculate occupancy rate for pricing log (simulated average for the day)
            avg_occ = 0.4 + (0.35 if season == "Peak" else 0.1) + (0.15 if is_weekend else -0.05)
            avg_occ = max(0.1, min(0.95, avg_occ + np.random.normal(0, 0.05)))
            
            # Simple pricing model heuristic to log
            recommended = info["base_price"] * season_mult * (1.2 if is_weekend else 1.0)
            recommended *= (1.0 + (avg_occ - 0.5) * 0.4)
            recommended = round(max(info["base_price"] * 0.6, recommended), 2)
            
            pl = PricingLog(
                id=pricing_log_counter,
                room_type=r_type,
                date=current_date,
                base_price=info["base_price"],
                recommended_price=recommended,
                occupancy_rate=avg_occ,
                competitor_price=comp_rates[r_type],
                is_weekend=is_weekend,
                season=season,
                updated_at=datetime.combine(current_date, datetime.min.time())
            )
            all_pricing_logs.append(pl)
            pricing_log_counter += 1

        # We generate actual bookings for past dates
        if current_date <= date.today():
            # Daily Bookings Creation
            # High occupancy in peak seasons and weekends
            base_booking_count = 15
            season_factor = 2.0 if season == "Peak" else (1.2 if season == "Mid" else 0.8)
            weekend_factor = 1.4 if is_weekend else 0.9
            
            daily_bookings_to_create = int(np.random.poisson(base_booking_count * season_factor * weekend_factor))
            daily_bookings_to_create = min(daily_bookings_to_create, len(rooms))
            
            shuffled_rooms = rooms.copy()
            random.shuffle(shuffled_rooms)
            
            booked_count = 0
            for room in shuffled_rooms:
                if booked_count >= daily_bookings_to_create:
                    break
                
                # Check room availability
                check_in = current_date
                stay_duration = int(np.random.geometric(0.4))  # average 2-3 days
                check_out = check_in + timedelta(days=stay_duration)
                
                # Simple availability check
                conflict = False
                for d in range((check_out - check_in).days):
                    dt = check_in + timedelta(days=d)
                    if dt in occupancy_tracker[room.room_type] and occupancy_tracker[room.room_type][dt] >= ROOM_TYPES[room.room_type]["count"]:
                        conflict = True
                        break
                
                if conflict:
                    continue
                
                # Track occupancy
                for d in range((check_out - check_in).days):
                    dt = check_in + timedelta(days=d)
                    occupancy_tracker[room.room_type][dt] = occupancy_tracker[room.room_type].get(dt, 0) + 1

                # Guest selection
                guest = random.choice(guests)
                
                # Lead time
                lead_time = int(np.random.exponential(14)) if guest.segment != "Corporate" else int(np.random.exponential(3))
                lead_time = max(0, lead_time)
                
                # Price per night (dynamic based on variables)
                price_mult = season_mult * (1.15 if is_weekend else 0.95)
                # loyalty discount
                loyalty_discount = 0.0
                if guest.loyalty_tier == "Silver":
                    loyalty_discount = 0.05
                elif guest.loyalty_tier == "Gold":
                    loyalty_discount = 0.10
                elif guest.loyalty_tier == "Platinum":
                    loyalty_discount = 0.15
                
                price = room.base_price * price_mult * (1 - loyalty_discount)
                price = round(price + np.random.normal(0, 5), 2)
                
                status = np.random.choice(["CheckedOut", "Cancelled"], p=[0.88, 0.12])
                
                booking = Booking(
                    id=booking_id_counter,
                    guest_id=guest.id,
                    room_id=room.id,
                    check_in_date=check_in,
                    check_out_date=check_out,
                    price_per_night=price,
                    status=status,
                    lead_time=lead_time,
                    booking_channel=random.choice(CHANNELS),
                    guests_count=random.randint(1, room.capacity),
                    created_at=datetime.combine(check_in - timedelta(days=lead_time), datetime.min.time())
                )
                all_bookings.append(booking)
                
                # Create transactions for non-cancelled checked out bookings
                if status == "CheckedOut":
                    amount = price * stay_duration
                    
                    # Fraud characteristics
                    is_fraud = False
                    fraud_score = 0.0
                    status_tx = "Approved"
                    
                    # 1.5% fraud rate
                    if random.random() < 0.015:
                        is_fraud = True
                        fraud_score = round(random.uniform(0.75, 0.99), 2)
                        status_tx = "Declined" if random.random() < 0.3 else "Approved"
                        card_hash = f"card_fraud_{random.randint(100, 999)}"
                        device_id = f"device_fraud_{random.randint(100, 999)}"
                        ip_address = f"192.168. fraud_ip_{random.randint(1, 255)}"
                    else:
                        fraud_score = round(random.uniform(0.01, 0.35), 2)
                        card_hash = f"card_{random.randint(100000, 999999)}"
                        device_id = f"device_{random.randint(100000, 999999)}"
                        ip_address = f"{random.randint(1, 223)}.{random.randint(1, 255)}.{random.randint(1, 255)}.{random.randint(1, 255)}"
                    
                    tx = Transaction(
                        id=transaction_id_counter,
                        booking_id=booking.id,
                        amount=amount,
                        timestamp=datetime.combine(check_in - timedelta(days=lead_time), datetime.min.time()) + timedelta(hours=random.randint(8, 22)),
                        card_hash=card_hash,
                        status=status_tx,
                        is_fraud=is_fraud,
                        fraud_score=fraud_score,
                        device_id=device_id,
                        ip_address=ip_address
                    )
                    all_transactions.append(tx)
                    transaction_id_counter += 1
                
                booking_id_counter += 1
                booked_count += 1

            # Daily Schedule generation based on occupancy
            # Staff required correlates with active checkouts & checkins + stay overs
            occupancy_today = sum(occupancy_tracker[rt].get(current_date, 0) for rt in ROOM_TYPES)
            total_rooms = sum(info["count"] for info in ROOM_TYPES.values())
            occ_rate = occupancy_today / total_rooms if total_rooms > 0 else 0
            
            # Roles staffing level mapping
            for role, rate in ROLES.items():
                if role == "Housekeeping":
                    # roughly 1 hour per occupied room
                    hours = max(8.0, round(occupancy_today * 0.8, 1))
                elif role == "Reception":
                    # static base + dynamic
                    hours = 16.0 if occ_rate < 0.6 else 24.0
                elif role == "Kitchen":
                    hours = 8.0 + (8.0 if occ_rate > 0.5 else 0)
                else:  # Security
                    hours = 24.0
                
                cost = hours * rate
                
                sched = StaffSchedule(
                    id=schedule_id_counter,
                    employee_name=f"{role} Staff Member {random.randint(1, 5)}",
                    role=role,
                    shift_date=current_date,
                    hours_worked=hours,
                    hourly_rate=rate,
                    total_cost=cost
                )
                all_schedules.append(sched)
                schedule_id_counter += 1

    # Bulk add transactions, bookings, schedules, and logs
    db.add_all(all_pricing_logs)
    db.add_all(all_bookings)
    db.add_all(all_transactions)
    db.add_all(all_schedules)
    db.commit()

    # Reset postgres primary key sequences since we inserted explicit IDs
    from sqlalchemy import text
    tables = ['rooms', 'guests', 'pricing_logs', 'bookings', 'transactions', 'staff_schedules']
    for table in tables:
        try:
            db.execute(text(f"SELECT setval(pg_get_serial_sequence('{table}', 'id'), coalesce(max(id), 1)) FROM {table};"))
        except Exception as seq_err:
            print(f"Warning: could not reset sequence for {table}: {seq_err}")
    db.commit()

    print(f"Successfully generated: \n"
          f"- {len(rooms)} rooms\n"
          f"- {len(guests)} guests\n"
          f"- {len(all_pricing_logs)} pricing logs\n"
          f"- {len(all_bookings)} bookings\n"
          f"- {len(all_transactions)} transactions\n"
          f"- {len(all_schedules)} staff schedules")
