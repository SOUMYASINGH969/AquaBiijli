# SolarGeyser - Member 1 Integration Guide

## 1. Module Responsibility

Member 1 is responsible for:
- Fetching weather and solar radiation data.
- Converting city names into geographic coordinates.
- Predicting solar-heated water temperature.
- Calculating overnight tank heat loss.
- Calculating electric geyser backup runtime.
- Estimating electricity savings.
- Simulating sunny, cloudy and foggy weather scenarios.
- Performing uncertainty and sensitivity analysis.

## 2. API Endpoint

Method: POST
Path: /predict

Local SAM URL:
http://127.0.0.1:<PORT>/predict

Note: This is a local testing endpoint. AWS cloud deployment is pending.

## 3. Request Format

Send a JSON object:

{
  "city": "Lucknow",
  "tank_liters": 200,
  "geyser_kw": 2,
  "target_temp": 55
}

### Input Parameters

| Parameter | Meaning | Default |
|---|---|---|
| city | City name | Required |
| tank_liters | Water volume in litres | 100 |
| geyser_kw | Geyser power in kW | 2.0 |
| target_temp | Desired water temperature in Celsius | 50 |

The city field is required for city-based requests.

The existing API also supports latitude and longitude requests.

## 4. Response Format

Example structure:

{
  "solar_temp": 37.08,
  "geyser_minutes": 153.2,
  "est_savings_inr": 23.31,
  "alert_msg": "Solar heating is not sufficient. Electric backup is recommended."
}

### Response Fields

| Field | Meaning |
|---|---|
| solar_temp | Predicted water temperature after solar heating |
| geyser_minutes | Estimated electric geyser runtime in minutes |
| est_savings_inr | Estimated savings from the Sunny scenario, in INR |
| alert_msg | Recommendation based on predicted backup requirement |

Values above are illustrative example output, not fixed predictions.

## 5. Processing Flow

1. Receive city and geyser parameters.
2. Convert city into latitude and longitude.
3. Fetch weather and solar radiation data from Open-Meteo.
4. Calculate solar energy collected by the system.
5. Estimate water temperature using thermal physics.
6. Estimate overnight heat loss.
7. Calculate required electric backup energy and runtime.
8. Generate recommendation and scenario-based savings.
9. Return the agreed JSON response.

## 6. Main Python Modules

- weather_client.py: Weather API and geocoding.
- thermal_model.py: Thermal physics calculations.
- recommendation_engine.py: Backup recommendations.
- scenario_simulator.py: Weather scenario simulations.
- uncertainty_analysis.py: Sensitivity analysis.
- solar_geyser_service.py: Combines the prediction pipeline.
- lambda_handler.py: API request and response handling.

## 7. Integration Notes for Other Members

- Use the exact JSON field names defined above.
- Send a POST request with Content-Type: application/json.
- Read solar_temp as the predicted temperature after solar heating.
- Use geyser_minutes to estimate backup runtime.
- Use est_savings_inr as an estimated Sunny-scenario saving, not as the cost of backup electricity.
- Display alert_msg to the user as the system recommendation.
- Do not assume that the local URL is publicly accessible.

## 8. Current Limitations

- Weather forecasts can change, so predictions can change.
- City geocoding currently selects the first matching result.
- Minimum hourly air temperature between 18:00 and 08:00 the following morning is used as an approximate overnight ambient temperature.
- Scenario and uncertainty outputs depend on model assumptions.
- Predictions are model estimates, not physical tank sensor measurements.
- The ML model has not yet been trained and integrated using real measured tank-temperature data.
- Cloud deployment is not completed yet.

## 9. Testing

Validation:
sam validate --lint

Unit tests:
python -m unittest discover -s tests -v

Syntax check:
python -m py_compile src/*.py lambda_handler.py

All 13 current unit tests passed during the latest verification.
