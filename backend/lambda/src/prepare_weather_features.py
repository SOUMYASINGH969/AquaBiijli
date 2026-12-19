
import csv
from collections import defaultdict
from pathlib import Path


PROJECT_DIR = Path(__file__).resolve().parent.parent

INPUT_FILE = PROJECT_DIR / "data/raw/global_weather_pilot.csv"
OUTPUT_FILE = PROJECT_DIR / "data/processed/weather_features_pilot.csv"


def prepare_daily_features():
    daily_groups = defaultdict(list)

    with INPUT_FILE.open(newline="", encoding="utf-8") as file:
        reader = csv.DictReader(file)

        for row in reader:
            date = row["timestamp"][:10]

            # Group by geographic coordinates and date.
            key = (
                row["latitude"],
                row["longitude"],
                date
            )

            daily_groups[key].append(row)

    features = []

    for (latitude, longitude, date), records in sorted(
        daily_groups.items()
    ):

        radiation = [
            float(r["shortwave_radiation"])
            for r in records
        ]

        temperatures = [
            float(r["temperature_2m"])
            for r in records
        ]

        humidity = [
            float(r["relative_humidity_2m"])
            for r in records
        ]

        clouds = [
            float(r["cloud_cover"])
            for r in records
        ]

        wind = [
            float(r["wind_speed_10m"])
            for r in records
        ]

        daily_solar_energy = sum(radiation) / 1000

        daylight_hours = sum(
            1 for value in radiation if value > 0
        )

        features.append({
            "location_name": records[0].get("location_name", ""),
            "latitude": latitude,
            "longitude": longitude,
            "date": date,

            "daily_solar_energy_kwh_m2": round(
                daily_solar_energy, 3
            ),

            "average_temperature_c": round(
                sum(temperatures) / len(temperatures), 2
            ),

            "minimum_temperature_c": round(
                min(temperatures), 2
            ),

            "maximum_temperature_c": round(
                max(temperatures), 2
            ),

            "average_humidity_percent": round(
                sum(humidity) / len(humidity), 2
            ),

            "average_cloud_cover_percent": round(
                sum(clouds) / len(clouds), 2
            ),

            "average_wind_speed_kmh": round(
                sum(wind) / len(wind), 2
            ),

            "daylight_hours": daylight_hours
        })

    if not features:
        raise ValueError("No weather records found in input dataset.")

    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)

    with OUTPUT_FILE.open(
        "w", newline="", encoding="utf-8"
    ) as file:

        writer = csv.DictWriter(
            file,
            fieldnames=list(features[0].keys())
        )

        writer.writeheader()
        writer.writerows(features)

    print("Feature engineering completed.")
    print("Daily feature records:", len(features))
    print("Saved to:", OUTPUT_FILE)

    print("\nSample records:")

    for row in features[:5]:
        print(row)


if __name__ == "__main__":
    prepare_daily_features()
