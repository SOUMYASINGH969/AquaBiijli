def generate_recommendation(
    morning_temperature_c,
    target_temperature_c,
    geyser_runtime_minutes,
    backup_energy_kwh,
    electricity_tariff=8.0
):
    temperature_gap = target_temperature_c - morning_temperature_c

    if temperature_gap <= 0:
        status = "SOLAR READY"
        message = "Solar heating is sufficient. No electric backup needed."
        runtime = 0
    elif temperature_gap <= 5:
        status = "SMALL BACKUP"
        message = "Water is nearly ready. Use a short geyser backup."
        runtime = geyser_runtime_minutes
    else:
        status = "BACKUP REQUIRED"
        message = "Solar heating is not sufficient. Electric backup is recommended."
        runtime = geyser_runtime_minutes

    # Estimate electricity cost for the required backup
    backup_cost = backup_energy_kwh * electricity_tariff

    return {
        "status": status,
        "message": message,
        "temperature_gap_c": round(max(0, temperature_gap), 2),
        "recommended_geyser_runtime_minutes": round(runtime, 1),
        "backup_energy_kwh": round(backup_energy_kwh, 3),
        "estimated_backup_cost_inr": round(backup_cost, 2)
    }
