import { todayIso } from "./format.js";

const CLIMATE = {
  Patna: { tap: 14.6, clearTank: 42.4, fogTank: 27.1, clearGhi: 4.6, fogGhi: 1.5 },
  Delhi: { tap: 11.4, clearTank: 38.8, fogTank: 24.2, clearGhi: 4.1, fogGhi: 1.2 },
  Lucknow: { tap: 13.1, clearTank: 40.6, fogTank: 25.8, clearGhi: 4.3, fogGhi: 1.3 },
  Jaipur: { tap: 13.9, clearTank: 43.2, fogTank: 28.4, clearGhi: 4.9, fogGhi: 1.7 },
  Chandigarh: { tap: 9.6, clearTank: 36.5, fogTank: 22.4, clearGhi: 3.8, fogGhi: 1.1 },
};

const FALLBACK = {
  tap: 13,
  clearTank: 40,
  fogTank: 26,
  clearGhi: 4.4,
  fogGhi: 1.4,
};

const TARIFF_INR_PER_KWH = 8.5;
const SHOWER_MINUTE = 7 * 60;

function round1(value) {
  return Math.round(value * 10) / 10;
}

function minutesToHeat(liters, deltaC, kw) {
  if (deltaC <= 0 || kw <= 0) return 0;
  const kwh = (liters * 4.186 * deltaC) / 3600;
  return Math.round((kwh / kw) * 60);
}

function turnOnTime(minutes) {
  let start = SHOWER_MINUTE - minutes;
  while (start < 0) start += 24 * 60;
  start = start % (24 * 60);
  const h24 = Math.floor(start / 60);
  const m = start % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  let h12 = h24 % 12;
  if (h12 === 0) h12 = 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

function alertMessage({ city, fog, solarReady, target, minutes }) {
  if (fog) {
    return `Fog over ${city} is holding the tank down. Run the geyser for ${minutes} min so the water is hot by 7:00.`;
  }
  if (minutes === 0) {
    return `Clear morning in ${city}. The tank already meets ${target}°C, so the geyser can stay off.`;
  }
  if (solarReady) {
    return `Clear morning in ${city}. The tank is close — ${minutes} min on the geyser finishes it.`;
  }
  return `Clear sky in ${city}, but the tank is still short of ${target}°C. The geyser needs about ${minutes} min.`;
}

export function buildMockForecast(profile, simulateFog) {
  const climate = CLIMATE[profile.city] ?? FALLBACK;
  const fog = Boolean(simulateFog);
  const tap = round1(climate.tap - (fog ? 1.4 : 0));
  const sizeAdj = ((Number(profile.solar_tank_liters) - 150) / 50) * 0.8;
  const baseTank = fog ? climate.fogTank : climate.clearTank;
  const tank = round1(
    Math.min(
      Number(profile.target_temp_c) + 8,
      Math.max(tap + 1, baseTank - sizeAdj),
    ),
  );
  const delta = Math.max(0, round1(Number(profile.target_temp_c) - tank));
  const minutes = minutesToHeat(Number(profile.solar_tank_liters), delta, Number(profile.geyser_kw));
  const solarReady = delta <= 4;
  const storedRise = Math.max(0, tank - tap);
  const solarKwh = (Number(profile.solar_tank_liters) * 4.186 * storedRise) / 3600;
  const today = Math.round(solarKwh * TARIFF_INR_PER_KWH);
  const target = round1(Number(profile.target_temp_c));

  return {
    city: profile.city,
    date: todayIso(),
    weather_mode: fog ? "fog" : "clear",
    predicted_ghi_kwh_m2: fog ? climate.fogGhi : climate.clearGhi,
    incoming_tap_temp_c: tap,
    predicted_solar_tank_temp_c: tank,
    solar_ready: solarReady,
    geyser_minutes_needed: minutes,
    recommended_turn_on_time: turnOnTime(minutes),
    estimated_saving_inr_today: today,
    monthly_savings_inr: today * 26,
    alert_message: alertMessage({
      city: profile.city,
      fog,
      solarReady,
      target,
      minutes,
    }),
  };
}
