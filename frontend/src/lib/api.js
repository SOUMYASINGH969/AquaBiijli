import { buildMockForecast } from "./mockForecast.js";

const FORECAST_KEYS = [
  "city",
  "date",
  "weather_mode",
  "predicted_ghi_kwh_m2",
  "incoming_tap_temp_c",
  "predicted_solar_tank_temp_c",
  "solar_ready",
  "geyser_minutes_needed",
  "recommended_turn_on_time",
  "estimated_saving_inr_today",
  "monthly_savings_inr",
  "alert_message",
];

export function apiBase() {
  const base = String(import.meta.env.VITE_API_BASE_URL || "")
    .trim()
    .replace(/\/$/, "");
  if (!base || base.includes("your-api-gateway-url")) return "";
  return base;
}

function isForecast(data) {
  return Boolean(data) && typeof data === "object" && FORECAST_KEYS.every((key) => key in data);
}

async function readJson(response) {
  const text = await response.text();
  if (!text) return null;
  return JSON.parse(text);
}

export async function saveProfileRemote(profile) {
  const base = apiBase();
  if (!base) return { mock: true, data: { status: "saved", user_id: profile.user_id } };

  const response = await fetch(`${base}/profile`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      user_id: profile.user_id,
      city: profile.city,
      lat: profile.lat,
      lon: profile.lon,
      solar_tank_liters: profile.solar_tank_liters,
      geyser_kw: profile.geyser_kw,
      target_temp_c: profile.target_temp_c,
      email: profile.email,
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`Profile save failed (${response.status})`);
  }

  const data = await readJson(response);
  return { mock: false, data: data ?? { status: "saved", user_id: profile.user_id } };
}

export async function loadForecast(profile, simulateFog) {
  const fallback = () => buildMockForecast(profile, simulateFog);
  const base = apiBase();

  if (!base) {
    return { forecast: fallback(), source: "mock", notice: "" };
  }

  try {
    const params = new URLSearchParams({
      user_id: profile.user_id,
      simulate_fog: simulateFog ? "true" : "false",
    });
    const response = await fetch(`${base}/forecast?${params.toString()}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      throw new Error(`Forecast failed (${response.status})`);
    }
    const data = await readJson(response);
    if (!isForecast(data)) {
      throw new Error("Forecast response did not match the contract");
    }
    return { forecast: data, source: "live", notice: "" };
  } catch {
    return {
      forecast: fallback(),
      source: "mock",
      notice: "Couldn’t reach the API. Showing a local estimate.",
    };
  }
}
