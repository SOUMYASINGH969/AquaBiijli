
import math

from src.thermal_model import calculate_solar_heating


def calculate_uncertainty(
    ghi_kwh_m2,
    ambient_temperature_c,
    water_volume_litres=100,
    initial_temperature_c=25,
    target_temperature_c=50,
    collector_area_m2=2.0,
    collector_efficiency=0.40,
    geyser_power_kw=2.0,
    electric_efficiency=0.90,
    tank_heat_loss_w_per_c=2.0,
    overnight_hours=8.0,
    max_tank_temperature_c=60.0
):
    """
    Calculate sensitivity ranges using:
    - Solar radiation: +/-20%
    - Ambient temperature: +/-2°C

    These are sensitivity ranges, not statistical
    confidence intervals.
    """

    # Validate weather inputs
    if not isinstance(ghi_kwh_m2, (int, float)):
        raise ValueError("GHI must be a number.")

    if not math.isfinite(ghi_kwh_m2) or ghi_kwh_m2 < 0:
        raise ValueError("GHI must be finite and non-negative.")

    if not isinstance(ambient_temperature_c, (int, float)):
        raise ValueError("Ambient temperature must be a number.")

    if not math.isfinite(ambient_temperature_c):
        raise ValueError("Ambient temperature must be finite.")

    # GHI sensitivity: +/-20%
    ghi_values = [
        ghi_kwh_m2 * 0.8,
        ghi_kwh_m2 * 1.2
    ]

    # Ambient temperature sensitivity: +/-2°C
    ambient_values = [
        ambient_temperature_c - 2,
        ambient_temperature_c + 2
    ]

    predictions = []

    # Evaluate all four combinations
    for ghi in ghi_values:
        for ambient in ambient_values:

            result = calculate_solar_heating(
                water_volume_litres=water_volume_litres,
                initial_temperature_c=initial_temperature_c,
                target_temperature_c=target_temperature_c,
                ghi_kwh_m2=ghi,
                collector_area_m2=collector_area_m2,
                collector_efficiency=collector_efficiency,
                geyser_power_kw=geyser_power_kw,
                electric_efficiency=electric_efficiency,
                ambient_temperature_c=ambient,
                tank_heat_loss_w_per_c=tank_heat_loss_w_per_c,
                overnight_hours=overnight_hours,
                max_tank_temperature_c=max_tank_temperature_c
            )

            predictions.append(result)

    # Metrics to analyze
    metrics = [
        "morning_temperature_c",
        "backup_energy_kwh",
        "geyser_runtime_minutes"
    ]

    uncertainty = {}

    for metric in metrics:

        values = [prediction[metric] for prediction in predictions]

        uncertainty[metric] = {
            "minimum": round(min(values), 2),
            "maximum": round(max(values), 2)
        }

    return uncertainty
