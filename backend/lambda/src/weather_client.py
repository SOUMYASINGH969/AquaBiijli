
import requests
from datetime import datetime, timedelta, time

API_URL = "https://api.open-meteo.com/v1/forecast"


def fetch_weather_forecast(latitude, longitude, forecast_days=3):
    """Fetch hourly weather and calculate daily solar and overnight metrics."""

    if not -90 <= latitude <= 90:
        raise ValueError("Invalid latitude")

    if not -180 <= longitude <= 180:
        raise ValueError("Invalid longitude")

    if not isinstance(forecast_days, int) or forecast_days < 2:
        raise ValueError("Forecast days must be an integer of at least 2.")

    params = {
        "latitude": latitude,
        "longitude": longitude,
        "hourly": "shortwave_radiation,temperature_2m,cloud_cover",
        "forecast_days": forecast_days,
        "timezone": "auto"
    }

    response = requests.get(API_URL, params=params, timeout=20)
    response.raise_for_status()

    data = response.json()

    hourly = data["hourly"]

    times = hourly["time"]
    radiation = hourly["shortwave_radiation"]
    temperatures = hourly["temperature_2m"]
    clouds = hourly["cloud_cover"]

    # Convert hourly timestamps once
    hourly_records = []

    for i, timestamp in enumerate(times):
        hourly_records.append({
            "datetime": datetime.fromisoformat(timestamp),
            "radiation": radiation[i],
            "temperature": temperatures[i],
            "cloud": clouds[i]
        })

    # Get all available forecast dates
    forecast_dates = sorted({
        record["datetime"].date()
        for record in hourly_records
    })

    results = []

    for forecast_date in forecast_dates:

        daytime_temps = []
        daytime_clouds = []
        daytime_radiation = []

        # 1. Calculate daytime weather metrics
        for record in hourly_records:

            current_time = record["datetime"]

            if current_time.date() != forecast_date:
                continue

            if 6 <= current_time.hour < 18:

                if record["radiation"] is not None:
                    daytime_radiation.append(record["radiation"])

                if record["temperature"] is not None:
                    daytime_temps.append(record["temperature"])

                if record["cloud"] is not None:
                    daytime_clouds.append(record["cloud"])

        # Sum hourly solar radiation.
        # Hourly values are in W/m²; dividing by 1000
        # approximates daily solar energy in kWh/m².
        ghi = (
            sum(daytime_radiation) / 1000
            if daytime_radiation else None
        )

        # 2. Calculate overnight temperature:
        # 18:00 on forecast date to 08:00 next morning.
        overnight_start = datetime.combine(
            forecast_date,
            time(18, 0)
        )

        overnight_end = datetime.combine(
            forecast_date + timedelta(days=1),
            time(8, 0)
        )

        overnight_temps = []

        for record in hourly_records:

            current_time = record["datetime"]

            if (
                overnight_start <= current_time < overnight_end
                and record["temperature"] is not None
            ):
                overnight_temps.append(record["temperature"])

        overnight_min = (
            min(overnight_temps)
            if overnight_temps else None
        )

        results.append({
            "date": forecast_date.isoformat(),

            "ghi_kwh_m2": (
                round(ghi, 3) if ghi is not None else None
            ),

            "overnight_min_temperature_c": (
                round(overnight_min, 1)
                if overnight_min is not None else None
            ),

            "average_daytime_temperature_c": (
                round(sum(daytime_temps) / len(daytime_temps), 1)
                if daytime_temps else None
            ),

            "average_daytime_cloud_cover_percent": (
                round(sum(daytime_clouds) / len(daytime_clouds), 1)
                if daytime_clouds else None
            )
        })

    return {
        "location": {
            "latitude": data["latitude"],
            "longitude": data["longitude"],
            "timezone": data["timezone"]
        },
        "forecast": results
    }


def get_city_coordinates(city):
    """Convert a city name into geographic coordinates."""

    if not isinstance(city, str) or not city.strip():
        raise ValueError("A valid city name is required.")

    url = "https://geocoding-api.open-meteo.com/v1/search"

    response = requests.get(
        url,
        params={
            "name": city.strip(),
            "count": 1,
            "language": "en",
            "format": "json"
        },
        timeout=20
    )

    response.raise_for_status()

    data = response.json()

    results = data.get("results", [])

    if not results:
        raise ValueError(f"City not found: {city}")

    place = results[0]

    return {
        "latitude": place["latitude"],
        "longitude": place["longitude"],
        "city": place["name"],
        "country": place.get("country", "")
    }
