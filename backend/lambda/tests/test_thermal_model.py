
import unittest

from src.thermal_model import calculate_solar_heating


class TestSolarGeyser(unittest.TestCase):

    def calculate(self, ghi, **kwargs):
        params = {
            "water_volume_litres": 100,
            "initial_temperature_c": 25,
            "target_temperature_c": 50,
            "ghi_kwh_m2": ghi,
            "collector_area_m2": 2.0,
            "collector_efficiency": 0.40,
            "geyser_power_kw": 2.0,
            "ambient_temperature_c": 8.8
        }
        params.update(kwargs)
        return calculate_solar_heating(**params)

    def test_zero_sunlight(self):
        result = self.calculate(0)
        self.assertEqual(result["solar_energy_kwh"], 0)
        self.assertGreater(result["backup_energy_kwh"], 0)

    def test_normal_sunny_weather(self):
        result = self.calculate(3.625)
        self.assertAlmostEqual(
            result["temperature_after_solar_c"], 49.94, places=1
        )
        self.assertFalse(result["overheating_warning"])

    def test_strong_sunlight_limit(self):
        result = self.calculate(8)
        self.assertEqual(result["temperature_after_solar_c"], 60)
        self.assertTrue(result["overheating_warning"])
        self.assertGreater(
            result["potential_excess_solar_energy_kwh"], 0
        )

    def test_no_negative_backup(self):
        result = self.calculate(8)
        self.assertGreaterEqual(result["backup_energy_kwh"], 0)
        self.assertGreaterEqual(result["geyser_runtime_minutes"], 0)

    def test_invalid_water_volume(self):
        with self.assertRaises(ValueError):
            self.calculate(3, water_volume_litres=0)

    def test_invalid_efficiency(self):
        with self.assertRaises(ValueError):
            self.calculate(3, collector_efficiency=1.5)


if __name__ == "__main__":
    unittest.main()
