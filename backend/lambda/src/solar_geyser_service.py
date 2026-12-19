
from src.weather_client import fetch_weather_forecast
from src.thermal_model import calculate_solar_heating
from src.recommendation_engine import generate_recommendation
from src.scenario_simulator import simulate_weather_scenarios
from src.uncertainty_analysis import calculate_uncertainty


def generate_solar_geyser_report(
    latitude,
    longitude,
    forecast_index=1,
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
    """Generate a complete JSON-serializable SolarGeyser report."""

    # 1. Fetch weather forecast
    weather = fetch_weather_forecast(
        latitude=latitude,
        longitude=longitude,
        forecast_days=3
    )

    if not 0 <= forecast_index < len(weather["forecast"]):
        raise ValueError("Invalid forecast index.")

    forecast = weather["forecast"][forecast_index]

    ghi = forecast["ghi_kwh_m2"]
    ambient_temperature = forecast["overnight_min_temperature_c"]

    if ghi is None or ambient_temperature is None:
        raise ValueError("Weather forecast is incomplete.")

    # 2. Shared thermal model inputs
    thermal_inputs = {
        "water_volume_litres": water_volume_litres,
        "initial_temperature_c": initial_temperature_c,
        "target_temperature_c": target_temperature_c,
        "collector_area_m2": collector_area_m2,
        "collector_efficiency": collector_efficiency,
        "geyser_power_kw": geyser_power_kw,
        "electric_efficiency": electric_efficiency,
        "tank_heat_loss_w_per_c": tank_heat_loss_w_per_c,
        "overnight_hours": overnight_hours,
        "max_tank_temperature_c": max_tank_temperature_c
    }

    # 3. Main thermal prediction
    thermal = calculate_solar_heating(
        **thermal_inputs,
        ghi_kwh_m2=ghi,
        ambient_temperature_c=ambient_temperature
    )

    # 4. Generate recommendation
    recommendation = generate_recommendation(
        morning_temperature_c=thermal["morning_temperature_c"],
        target_temperature_c=target_temperature_c,
        geyser_runtime_minutes=thermal["geyser_runtime_minutes"],
        backup_energy_kwh=thermal["backup_energy_kwh"],
        electricity_tariff=electricity_tariff
    )

    # 5. Weather scenario simulation
    scenarios = simulate_weather_scenarios(
        ghi_kwh_m2=ghi,
        ambient_temperature_c=ambient_temperature,
        water_volume_litres=water_volume_litres,
        initial_temperature_c=initial_temperature_c,
        target_temperature_c=target_temperature_c,
        collector_area_m2=collector_area_m2,
        collector_efficiency=collector_efficiency,
        geyser_power_kw=geyser_power_kw,
        electricity_tariff=electricity_tariff,
        electric_efficiency=electric_efficiency,
        tank_heat_loss_w_per_c=tank_heat_loss_w_per_c,
        overnight_hours=overnight_hours,
        max_tank_temperature_c=max_tank_temperature_c
    )

    # 6. Uncertainty / sensitivity analysis
    uncertainty = calculate_uncertainty(
        ghi_kwh_m2=ghi,
        ambient_temperature_c=ambient_temperature,
        **thermal_inputs
    )

    # 7. Combined JSON-serializable report
    return {
        "project": "SolarGeyser",

        "forecast_date": forecast["date"],

        "location": weather["location"],

        "weather": forecast,

        "thermal_prediction": thermal,

        "recommendation": recommendation,

        "weather_scenarios": scenarios,

        "uncertainty_analysis": uncertainty,

        "assumptions": {
            "ambient_temperature": (
                "Minimum hourly air temperature between 18:00 "
                "and 08:00 the following morning, used as an "
                "approximate overnight ambient temperature."
            ),

            "uncertainty": (
                "Sensitivity range using GHI +/-20% "
                "and ambient temperature +/-2C. "
                "Not a statistical confidence interval."
            ),

            "scenario_factors": {
                "Sunny": 1.0,
                "Cloudy": 0.5,
                "Foggy": 0.2
            },

            "scenario_note": (
                "Weather scenario factors are illustrative assumptions, "
                "not measured weather forecasts."
            ),

            "tank_temperature_limit_c": max_tank_temperature_c,

            "temperature_limit": (
                "Modelled limit only; not a physical safety control."
            )
        }
    }
