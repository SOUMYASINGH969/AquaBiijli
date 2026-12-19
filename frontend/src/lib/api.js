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

const REQUEST_TIMEOUT_MS = 10000;

export function apiBase() {
  const raw = String(import.meta.env.VITE_API_BASE_URL || "").trim();
  if (!raw || raw.includes("your-api-gateway-url")) return "";
  const cleaned = raw.replace(/\/+$/, "");
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "";
    return cleaned;
  } catch {
    return "";
  }
}

export function isApiConfigured() {
  return apiBase().length > 0;
}

function isForecast(data) {
  return Boolean(data) && typeof data === "object" && FORECAST_KEYS.every((key) => key in data);
}

async function readJsonSafe(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { __invalidJson: true };
  }
}

function extractServerMessage(data) {
  if (!data || typeof data !== "object" || data.__invalidJson) return "";
  const candidate = data.message || data.error || data.detail;
  return typeof candidate === "string" ? candidate.trim() : "";
}

function normalizeFetchError(error) {
  if (error?.name === "TimeoutError" || error?.name === "AbortError") {
    return {
      code: "timeout",
      status: null,
      message: "Request timed out after 10s. Please retry or check API Gateway status.",
    };
  }
  if (error?.status) {
    return {
      code: "http",
      status: error.status,
      message: error.message || `API returned HTTP ${error.status}. Please try again.`,
    };
  }
  if (error?.code === "schema") {
    return {
      code: "schema",
      status: null,
      message: error.message,
    };
  }
  return {
    code: "network",
    status: null,
    message: "Unable to reach the AWS API. Check VITE_API_BASE_URL and CORS settings.",
  };
}

export async function saveProfileRemote(profile, { forceMock = false } = {}) {
  const base = apiBase();
  if (forceMock || !base) {
    return { mock: true, data: { status: "saved", user_id: profile.user_id } };
  }

  let response;
  try {
    response = await fetch(`${base}/profile`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    const normalized = normalizeFetchError(err);
    const wrapped = new Error(normalized.message);
    wrapped.code = normalized.code;
    wrapped.status = normalized.status;
    throw wrapped;
  }

  const data = await readJsonSafe(response);
  if (!response.ok) {
    const serverMsg = extractServerMessage(data);
    const err = new Error(
      serverMsg
        ? `Could not save profile (HTTP ${response.status}): ${serverMsg}`
        : `Could not save profile (HTTP ${response.status}). Please try again.`,
    );
    err.status = response.status;
    err.code = "http";
    throw err;
  }

  if (data?.__invalidJson) {
    const err = new Error("API returned an invalid response when saving the profile.");
    err.code = "schema";
    throw err;
  }

  return { mock: false, data: data ?? { status: "saved", user_id: profile.user_id } };
}

export async function loadForecast(profile, simulateFog, { forceMock = false } = {}) {
  const base = apiBase();
  if (forceMock || !base) {
    return { forecast: buildMockForecast(profile, simulateFog), source: "mock", error: null };
  }

  try {
    const params = new URLSearchParams({
      user_id: profile.user_id,
      simulate_fog: simulateFog ? "true" : "false",
    });
    const response = await fetch(`${base}/forecast?${params.toString()}`, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const data = await readJsonSafe(response);
    if (!response.ok) {
      const serverMsg = extractServerMessage(data);
      const err = new Error(
        serverMsg
          ? `Forecast request failed (HTTP ${response.status}): ${serverMsg}`
          : `Forecast request failed (HTTP ${response.status}). Please try again.`,
      );
      err.status = response.status;
      throw err;
    }

    if (!data || data.__invalidJson || !isForecast(data)) {
      const err = new Error("Forecast response did not match the expected API contract.");
      err.code = "schema";
      throw err;
    }

    return { forecast: data, source: "live", error: null };
  } catch (err) {
    return {
      forecast: null,
      source: "live",
      error: normalizeFetchError(err),
    };
  }
}
