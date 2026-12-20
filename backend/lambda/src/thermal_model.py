
import math


def calculate_solar_heating(
    water_volume_litres,
    initial_temperature_c,
    target_temperature_c,
    ghi_kwh_m2,
    collector_area_m2,
    collector_efficiency,
    geyser_power_kw,
    electric_efficiency=0.90,
    ambient_temperature_c=20.0,
    tank_heat_loss_w_per_c=2.0,
    overnight_hours=8.0,
    max_tank_temperature_c=60.0
):
    """
    Estimate solar heating, overnight cooling and electric backup.

    The maximum tank temperature is a configurable model limit.
    This is not a substitute for physical safety controls.
    """

    # 1. Validate inputs
    values = [
        water_volume_litres,
        initial_temperature_c,
        target_temperature_c,
        ghi_kwh_m2,
        collector_area_m2,
        collector_efficiency,
        geyser_power_kw,
        electric_efficiency,
        ambient_temperature_c,
        tank_heat_loss_w_per_c,
        overnight_hours,
        max_tank_temperature_c
    ]

    if not all(math.isfinite(v) for v in values):
        raise ValueError("All inputs must be finite numbers.")

    if water_volume_litres <= 0:
        raise ValueError("Water volume must be positive.")

    if initial_temperature_c < 0:
        raise ValueError("Initial temperature cannot be negative.")

    if target_temperature_c < initial_temperature_c:
        raise ValueError("Target must not be below initial temperature.")

    if max_tank_temperature_c <= initial_temperature_c:
        raise ValueError("Maximum tank temperature must exceed initial temperature.")

    if target_temperature_c > max_tank_temperature_c:
        raise ValueError("Target cannot exceed maximum tank temperature.")

    if ghi_kwh_m2 < 0 or collector_area_m2 < 0:
        raise ValueError("Solar inputs cannot be negative.")

    if not 0 < collector_efficiency <= 1:
        raise ValueError("Collector efficiency must be between 0 and 1.")

    if not 0 < electric_efficiency <= 1:
        raise ValueError("Electric efficiency must be between 0 and 1.")

    if geyser_power_kw <= 0:
        raise ValueError("Geyser power must be positive.")

    if tank_heat_loss_w_per_c < 0 or overnight_hours < 0:
        raise ValueError("Heat loss and overnight hours cannot be negative.")

    # 2. Calculate available solar energy
    solar_energy_kwh = (
        ghi_kwh_m2 * collector_area_m2 * collector_efficiency
    )

    heat_capacity = 0.001163  # kWh per litre per °C

    # 3. Calculate unrestricted solar temperature
    temperature_rise = solar_energy_kwh / (
        water_volume_litres * heat_capacity
    )

    unrestricted_temperature = (
        initial_temperature_c + temperature_rise
    )

    # 4. Apply configurable tank temperature limit
    temperature_limit_reached = (
        unrestricted_temperature >= max_tank_temperature_c
    )

    solar_temperature = min(
        unrestricted_temperature,
        max_tank_temperature_c
    )

    stored_solar_energy_kwh = (
        water_volume_litres
        * heat_capacity
        * (solar_temperature - initial_temperature_c)
    )

    potential_excess_solar_energy_kwh = max(
        0,
        solar_energy_kwh - stored_solar_energy_kwh
    )

    # 5. Calculate overnight heat loss
    water_mass_kg = water_volume_litres
    specific_heat_j = 4186
    time_seconds = overnight_hours * 3600

    cooling_factor = math.exp(
        -(tank_heat_loss_w_per_c * time_seconds)
        / (water_mass_kg * specific_heat_j)
    )

    morning_temperature = ambient_temperature_c + (
        solar_temperature - ambient_temperature_c
    ) * cooling_factor

    overnight_heat_loss_c = (
        solar_temperature - morning_temperature
    )

    # 6. Calculate electric backup requirement
    remaining_temperature = max(
        0,
        target_temperature_c - morning_temperature
    )

    backup_energy_kwh = (
        water_volume_litres
        * heat_capacity
        * remaining_temperature
        / electric_efficiency
    )

    # 7. Calculate geyser runtime
    runtime_minutes = (
        backup_energy_kwh / geyser_power_kw
    ) * 60

    return {
        "solar_energy_kwh": round(solar_energy_kwh, 3),
        "stored_solar_energy_kwh": round(
            stored_solar_energy_kwh, 3
        ),
        "potential_excess_solar_energy_kwh": round(
            potential_excess_solar_energy_kwh, 3
        ),
        "temperature_after_solar_c": round(
            solar_temperature, 2
        ),
        "unrestricted_solar_temperature_c": round(
            unrestricted_temperature, 2
        ),
        "temperature_limit_reached": temperature_limit_reached,
        "overheating_warning": temperature_limit_reached,
        "morning_temperature_c": round(
            morning_temperature, 2
        ),
        "overnight_heat_loss_c": round(
            overnight_heat_loss_c, 2
        ),
        "backup_energy_kwh": round(backup_energy_kwh, 3),
        "geyser_runtime_minutes": round(runtime_minutes, 1)
    }
