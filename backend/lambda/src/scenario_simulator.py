
from src.thermal_model import calculate_solar_heating


def simulate_weather_scenarios(
    ghi_kwh_m2,
    ambient_temperature_c,
    water_volume_litres=100,
    initial_temperature_c=25,
    target_temperature_c=50,
    collector_area_m2=2.0,
    collector_efficiency=0.40,
    geyser_power_kw=2.0,
    electricity_tariff=8.0,
    electric_efficiency=0.90,
    tank_heat_loss_w_per_c=2.0,
    overnight_hours=8.0,
    max_tank_temperature_c=60.0
):
    scenarios = {
        "Sunny": 1.0,
        "Cloudy": 0.5,
        "Foggy": 0.2
    }

    common_inputs = {
        "water_volume_litres": water_volume_litres,
        "initial_temperature_c": initial_temperature_c,
        "target_temperature_c": target_temperature_c,
        "collector_area_m2": collector_area_m2,
        "collector_efficiency": collector_efficiency,
        "geyser_power_kw": geyser_power_kw,
        "electric_efficiency": electric_efficiency,
        "ambient_temperature_c": ambient_temperature_c,
        "tank_heat_loss_w_per_c": tank_heat_loss_w_per_c,
        "overnight_hours": overnight_hours,
        "max_tank_temperature_c": max_tank_temperature_c
    }

    # No-solar baseline
    baseline = calculate_solar_heating(
        ghi_kwh_m2=0,
        **common_inputs
    )

    baseline_energy = baseline["backup_energy_kwh"]
    baseline_cost = baseline_energy * electricity_tariff

    results = {}

    for scenario, factor in scenarios.items():

        adjusted_ghi = ghi_kwh_m2 * factor

        prediction = calculate_solar_heating(
            ghi_kwh_m2=adjusted_ghi,
            **common_inputs
        )

        backup_energy = prediction["backup_energy_kwh"]
        backup_cost = backup_energy * electricity_tariff

        saved_energy = max(
            0,
            baseline_energy - backup_energy
        )

        money_saved = saved_energy * electricity_tariff

        prediction["baseline_energy_kwh"] = round(
            baseline_energy, 3
        )
        prediction["baseline_cost_inr"] = round(
            baseline_cost, 2
        )
        prediction["estimated_backup_cost_inr"] = round(
            backup_cost, 2
        )
        prediction["estimated_savings_kwh"] = round(
            saved_energy, 3
        )
        prediction["estimated_savings_inr"] = round(
            money_saved, 2
        )

        results[scenario] = prediction

    return results
