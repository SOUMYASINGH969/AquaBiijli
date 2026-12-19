import unittest

from src.scenario_simulator import simulate_weather_scenarios
from src.uncertainty_analysis import calculate_uncertainty


class TestScenarioAndUncertainty(unittest.TestCase):

    def test_scenarios_are_generated(self):
        results = simulate_weather_scenarios(
            ghi_kwh_m2=3.625,
            ambient_temperature_c=8.8
        )

        self.assertEqual(
            set(results.keys()),
            {"Sunny", "Cloudy", "Foggy"}
        )

    def test_savings_are_non_negative(self):
        results = simulate_weather_scenarios(
            ghi_kwh_m2=3.625,
            ambient_temperature_c=8.8
        )

        for scenario in results.values():
            self.assertGreaterEqual(
                scenario["estimated_savings_kwh"], 0
            )
            self.assertGreaterEqual(
                scenario["estimated_savings_inr"], 0
            )

    def test_sunny_has_more_solar_energy_than_foggy(self):
        results = simulate_weather_scenarios(
            ghi_kwh_m2=3.625,
            ambient_temperature_c=8.8
        )

        self.assertGreater(
            results["Sunny"]["solar_energy_kwh"],
            results["Foggy"]["solar_energy_kwh"]
        )

    def test_uncertainty_range_is_valid(self):
        result = calculate_uncertainty(
            ghi_kwh_m2=3.625,
            ambient_temperature_c=8.8
        )

        for metric in result.values():
            self.assertLessEqual(
                metric["minimum"],
                metric["maximum"]
            )


if __name__ == "__main__":
    unittest.main()
