
import csv
import time
from datetime import date
from pathlib import Path

import requests


HISTORICAL_API_URL = "https://archive-api.open-meteo.com/v1/archive"

PROJECT_DIR = Path(__file__).resolve().parent.parent

DEFAULT_OUTPUT_FILE = (
    PROJECT_DIR / "data" / "raw" / "global_weather_pilot.csv"
)

HOURLY_VARIABLES = [
    "shortwave_radiation",
    "temperature_2m",
    "relative_humidity_2m",
    "cloud_cover",
    "wind_speed_10m"
]

LOCATIONS = [
    {"name": "Lucknow", "latitude": 26.83928, "longitude": 80.92313},
    {"name": "Nairobi", "latitude": -1.2864, "longitude": 36.8172},
    {"name": "Sao Paulo", "latitude": -23.5505, "longitude": -46.6333}
]

FIELDNAMES = [
    "location_name",
    "timestamp",
    "requested_latitude",
    "requested_longitude",
    "latitude",
    "longitude",
    "timezone"
] + HOURLY_VARIABLES


def validate_dates(start_date, end_date):
    try:
        start = date.fromisoformat(start_date)
        end = date.fromisoformat(end_date)
    except (ValueError, TypeError):
        raise ValueError("Dates must use YYYY-MM-DD format.")

    if start > end:
        raise ValueError("Start date cannot be after end date.")


def validate_location(location):
    latitude = float(location["latitude"])
    longitude = float(location["longitude"])

    if not -90 <= latitude <= 90:
        raise ValueError("Invalid latitude.")

    if not -180 <= longitude <= 180:
        raise ValueError("Invalid longitude.")


def parse_location_response(data):
    """Convert one API location response into hourly records."""

    hourly = data["hourly"]
    timestamps = hourly["time"]

    records = []

    for index, timestamp in enumerate(timestamps):
        record = {
            "timestamp": timestamp,
            "latitude": data["latitude"],
            "longitude": data["longitude"],
            "timezone": data["timezone"]
        }

        for variable in HOURLY_VARIABLES:
            record[variable] = hourly[variable][index]

        records.append(record)

    return records


def fetch_historical_weather(
    latitude,
    longitude,
    start_date,
    end_date,
    max_retries=3
):
    """Fetch historical weather for one coordinate."""

    location = {
        "latitude": latitude,
        "longitude": longitude
    }

    validate_location(location)
    validate_dates(start_date, end_date)

    return fetch_historical_weather_batch(
        [location],
        start_date,
        end_date,
        max_retries
    )[0]


def fetch_historical_weather_batch(
    locations,
    start_date,
    end_date,
    max_retries=3
):
    """Fetch historical weather for multiple coordinates in one request."""

    if not locations:
        raise ValueError("At least one location is required.")

    if len(locations) > 1000:
        raise ValueError("Maximum 1000 locations per API request.")

    validate_dates(start_date, end_date)

    for location in locations:
        validate_location(location)

    params = {
        "latitude": ",".join(
            str(location["latitude"]) for location in locations
        ),
        "longitude": ",".join(
            str(location["longitude"]) for location in locations
        ),
        "start_date": start_date,
        "end_date": end_date,
        "hourly": ",".join(HOURLY_VARIABLES),
        "timezone": "auto",
        "cell_selection": "land"
    }

    for attempt in range(1, max_retries + 1):
        try:
            response = requests.get(
                HISTORICAL_API_URL,
                params=params,
                timeout=120
            )

            response.raise_for_status()
            data = response.json()

            # Multiple locations return a list.
            # A single location may return a dictionary.
            if isinstance(data, dict):
                data = [data]

            if len(data) != len(locations):
                raise ValueError(
                    "API response count does not match requested locations."
                )

            all_records = []

            for location, location_data in zip(locations, data):
                records = parse_location_response(location_data)

                for record in records:
                    record["location_name"] = location.get(
                        "name", "Unnamed location"
                    )
                    record["requested_latitude"] = location["latitude"]
                    record["requested_longitude"] = location["longitude"]

                all_records.append(records)

            return all_records

        except (
            requests.RequestException,
            KeyError,
            TypeError,
            ValueError
        ) as error:

            print(
                f"  Attempt {attempt}/{max_retries} failed: {error}"
            )

            if attempt == max_retries:
                raise

            time.sleep(attempt * 2)


def collect_global_dataset(
    locations,
    start_date,
    end_date,
    output_file=DEFAULT_OUTPUT_FILE,
    batch_size=5
):
    """Collect global weather using multi-coordinate API requests."""

    validate_dates(start_date, end_date)

    if not locations:
        raise ValueError("At least one location is required.")

    if not 1 <= batch_size <= 1000:
        raise ValueError("Batch size must be between 1 and 1000.")

    for location in locations:
        validate_location(location)

    output_file = Path(output_file)
    output_file.parent.mkdir(parents=True, exist_ok=True)

    total_records = 0
    successful_locations = 0
    failed_locations = []

    with output_file.open(
        "w", newline="", encoding="utf-8"
    ) as file:

        writer = csv.DictWriter(
            file,
            fieldnames=FIELDNAMES
        )

        writer.writeheader()

        for batch_start in range(0, len(locations), batch_size):

            batch = locations[
                batch_start:batch_start + batch_size
            ]

            batch_number = batch_start // batch_size + 1

            print(
                f"\nProcessing batch {batch_number} "
                f"({len(batch)} locations in one API request)..."
            )

            try:
                batch_results = fetch_historical_weather_batch(
                    batch,
                    start_date,
                    end_date
                )

                for location, records in zip(batch, batch_results):
                    writer.writerows(records)

                    total_records += len(records)
                    successful_locations += 1

                    print(
                        f"  {location.get('name', 'Unnamed')}: "
                        f"{len(records)} records"
                    )

                file.flush()

            except Exception as error:
                print(f"  Batch failed: {error}")

                failed_locations.extend(
                    location.get("name", "Unnamed")
                    for location in batch
                )

            if batch_start + batch_size < len(locations):
                time.sleep(2)

    print("\n===== COLLECTION SUMMARY =====")
    print("Locations requested:", len(locations))
    print("Successful locations:", successful_locations)
    print("Failed locations:", len(failed_locations))
    print("Total hourly records:", total_records)
    print("Saved to:", output_file)

    if failed_locations:
        print("Failed locations:", failed_locations)


def collect_pilot_dataset():
    """Run the three-location pilot in one API request."""

    collect_global_dataset(
        locations=LOCATIONS,
        start_date="2025-01-01",
        end_date="2025-01-03",
        output_file=DEFAULT_OUTPUT_FILE,
        batch_size=3
    )


if __name__ == "__main__":
    collect_pilot_dataset()
