import json
import unittest
from unittest.mock import patch

from lambda_handler import handler


class TestLambdaHandler(unittest.TestCase):

    @patch("lambda_handler.generate_solar_geyser_report")
    @patch("lambda_handler.get_city_coordinates")
    def test_valid_city_request(self, mock_coordinates, mock_report):

        mock_coordinates.return_value = {
            "latitude": 26.83928,
            "longitude": 80.92313,
            "city": "Lucknow",
            "country": "India"
        }

        mock_report.return_value = {
            "thermal_prediction": {
                "temperature_after_solar_c": 37.08,
                "geyser_runtime_minutes": 153.2
            },
            "weather_scenarios": {
                "Sunny": {
                    "estimated_savings_inr": 23.31
                }
            },
            "recommendation": {
                "message": "Electric backup recommended."
            }
        }

        event = {
            "body": json.dumps({
                "city": "Lucknow",
                "tank_liters": 200,
                "geyser_kw": 2,
                "target_temp": 55
            })
        }

        response = handler(event, None)

        self.assertEqual(response["statusCode"], 200)

        body = json.loads(response["body"])

        self.assertEqual(
            set(body.keys()),
            {"solar_temp", "geyser_minutes", "est_savings_inr", "alert_msg"}
        )

        self.assertEqual(body["solar_temp"], 37.08)
        self.assertEqual(body["geyser_minutes"], 153.2)
        self.assertEqual(body["est_savings_inr"], 23.31)

        mock_coordinates.assert_called_once_with("Lucknow")

    def test_missing_location_returns_400(self):

        response = handler({"body": "{}"}, None)

        self.assertEqual(response["statusCode"], 400)

        body = json.loads(response["body"])

        self.assertIn("error", body)

    def test_invalid_json_returns_400(self):

        response = handler({"body": "{invalid json"}, None)

        self.assertEqual(response["statusCode"], 400)

        body = json.loads(response["body"])

        self.assertIn("error", body)


if __name__ == "__main__":
    unittest.main()
