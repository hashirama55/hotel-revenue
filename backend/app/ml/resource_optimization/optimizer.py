import pulp
from app.models.orm_models import Room

# Staff Roles and details
ROLES = {
    "Reception": {"hourly_rate": 20.0, "min_base_hours": 16.0},
    "Housekeeping": {"hourly_rate": 15.0, "min_base_hours": 8.0},
    "Kitchen": {"hourly_rate": 18.0, "min_base_hours": 8.0},
    "Security": {"hourly_rate": 22.0, "min_base_hours": 24.0}
}

class ResourceOptimizer:
    @staticmethod
    def optimize_staffing(occupancy_rate: float, total_rooms: int = 100) -> dict:
        """
        Formulates and solves a Linear Programming problem to minimize staffing cost.
        """
        occupied_rooms = occupancy_rate * total_rooms
        
        # Create the LP Problem
        prob = pulp.LpProblem("Staffing_Optimization", pulp.LpMinimize)
        
        # Decision Variables: Hours scheduled for each role
        hours = {role: pulp.LpVariable(f"hours_{role}", lowBound=0, cat='Continuous') for role in ROLES}
        
        # Objective Function: Minimize total staffing cost
        prob += pulp.lpSum([hours[role] * ROLES[role]["hourly_rate"] for role in ROLES])
        
        # Constraints
        # 1. Security: Must always be 24 hours
        prob += hours["Security"] >= 24.0
        
        # 2. Reception: Requires 16 hours base. If occupancy > 60%, requires 24 hours.
        reception_demand = 24.0 if occupancy_rate > 0.6 else 16.0
        prob += hours["Reception"] >= reception_demand
        
        # 3. Kitchen: Requires 8 hours base. If occupancy > 50%, requires 16 hours.
        kitchen_demand = 16.0 if occupancy_rate > 0.5 else 8.0
        prob += hours["Kitchen"] >= kitchen_demand
        
        # 4. Housekeeping: 0.5 hours per occupied room, subject to a minimum base of 8 hours
        housekeeping_demand = max(8.0, 0.5 * occupied_rooms)
        prob += hours["Housekeeping"] >= housekeeping_demand
        
        # Solve the LP problem
        prob.solve(pulp.PULP_CBC_CMD(msg=False))
        
        # Extract results
        optimized_hours = {}
        total_optimized_cost = 0.0
        
        for role in ROLES:
            val = round(float(hours[role].varValue), 1)
            optimized_hours[role] = val
            total_optimized_cost += val * ROLES[role]["hourly_rate"]
            
        # Baseline Cost: Constant high staffing (e.g. 24 hours for all except housekeeping which is 40 hours)
        baseline_hours = {
            "Reception": 24.0,
            "Housekeeping": max(16.0, 0.7 * total_rooms * 0.5), # static high estimate
            "Kitchen": 16.0,
            "Security": 24.0
        }
        total_baseline_cost = sum(baseline_hours[r] * ROLES[r]["hourly_rate"] for r in ROLES)
        
        savings = round(total_baseline_cost - total_optimized_cost, 2)
        savings_percentage = round((savings / total_baseline_cost) * 100, 2) if total_baseline_cost > 0 else 0.0
        
        # Headcount estimation (assuming 8-hour shifts)
        headcount = {role: round(hrs / 8.0, 1) for role, hrs in optimized_hours.items()}
        
        return {
            "occupancy_rate": occupancy_rate,
            "occupied_rooms": int(occupied_rooms),
            "optimized_hours": optimized_hours,
            "headcount": headcount,
            "optimized_cost": round(total_optimized_cost, 2),
            "baseline_cost": round(total_baseline_cost, 2),
            "savings": savings,
            "savings_percentage": savings_percentage,
            "hourly_rates": {role: ROLES[role]["hourly_rate"] for role in ROLES}
        }

