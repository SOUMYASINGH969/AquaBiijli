import json

from src.solar_geyser_service import generate_solar_geyser_report
from src.weather_client import get_city_coordinates


def handler(event, context):
    try:
        # Support direct Lambda and API Gateway requests.
        payload = event if isinstance(event, dict) else {}

        if "body" in payload:
            payload = payload["body"]

        if isinstance(payload, str):
            payload = json.loads(payload)

        if not isinstance(payload, dict):
            raise ValueError("Request must contain a JSON object.")

        # New team contract: city-based input.
        if "city" in payload:
            coordinates = get_city_coordinates(payload["city"])

            parameters = {
                "latitude": coordinates["latitude"],
                "longitude": coordinates["longitude"],
                "water_volume_litres": payload.get("tank_liters", 100),
                "geyser_power_kw": payload.get("geyser_kw", 2.0),
                "target_temperature_c": payload.get("target_temp", 50)
            }

            # Optional advanced parameters.
            optional_parameters = {
                "forecast_index",
                "initial_temperature_c",
                "collector_area_m2",
                "collector_efficiency",
                "electricity_tariff",
                "electric_efficiency",
                "tank_heat_loss_w_per_c",
                "overnight_hours",
                "max_tank_temperature_c"
            }

            for key in optional_parameters:
                if key in payload:
                    parameters[key] = payload[key]

            report = generate_solar_geyser_report(**parameters)

            # Convert detailed report into the team's agreed API contract.
            response_data = {
                "solar_temp": round(
                    report["thermal_prediction"]["temperature_after_solar_c"], 2
                ),
                "geyser_minutes": round(
                    report["thermal_prediction"]["geyser_runtime_minutes"], 1
                ),
                "est_savings_inr": round(
                    report["weather_scenarios"]["Sunny"]["estimated_savings_inr"], 2
                ),
                "alert_msg": report["recommendation"]["message"]
            }

        else:
            # Preserve the original latitude/longitude API.
            allowed_parameters = {
                "latitude",
                "longitude",
                "forecast_index",
                "water_volume_litres",
                "initial_temperature_c",
                "target_temperature_c",
                "collector_area_m2",
                "collector_efficiency",
                "geyser_power_kw",
                "electricity_tariff",
                "electric_efficiency",
                "tank_heat_loss_w_per_c",
                "overnight_hours",
                "max_tank_temperature_c"
            }

            if "latitude" not in payload or "longitude" not in payload:
                raise ValueError(
                    "Provide either city or both latitude and longitude."
                )

            parameters = {
                key: value
                for key, value in payload.items()
                if key in allowed_parameters
            }

            response_data = generate_solar_geyser_report(**parameters)

        return {
            "statusCode": 200,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps(response_data)
        }

    except (ValueError, TypeError, json.JSONDecodeError) as error:
        return {
            "statusCode": 400,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps({"error": str(error)})
        }

    except Exception:
        return {
            "statusCode": 500,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps({
                "error": "Internal server error while generating prediction."
            })
        }
