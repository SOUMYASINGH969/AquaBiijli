import { buildMockForecast } from "./mockForecast.js";
import { todayIso } from "./format.js";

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
  const base = data.error || data.message || data.detail;
  if (typeof base === "string" && base.trim()) {
    if (Array.isArray(data.details) && data.details.length > 0) {
      return `${base.trim()} (${data.details.join("; ")})`;
    }
    return base.trim();
  }
  return "";
}

function normalizeFetchError(error) {
  if (error?.name === "TimeoutError" || error?.name === "AbortError") {
    return {
      code: "timeout",
      status: null,
      message: "Request timed out after 10s. Please retry.",
    };
  }
  if (error?.status) {
    return {
      code: "http",
      status: error.status,
      message: error.message || `API returned HTTP ${error.status}.`,
    };
  }
  return {
    code: "network",
    status: null,
    message: "Unable to reach the AWS API. Check your connection or API Gateway CORS settings.",
  };
}

function pickNumber(...values) {
  for (const v of values) {
    const n = Number(v);
    if (v !== undefined && v !== null && v !== "" && Number.isFinite(n)) return n;
  }
  return null;
}

function pickString(...values) {
  for (const v of values) {
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}

function normalizeProfile(raw, fallbackId) {
  const payload = raw?.profile || raw?.data || raw;
  if (!payload || typeof payload !== "object") return null;

  const city = pickString(payload.city);
  const lat = pickNumber(payload.latitude, payload.lat);
  const lon = pickNumber(payload.longitude, payload.lon);
  const tank = pickNumber(
    payload.tankCapacityLitres,
    payload.waterVolumeLitres,
    payload.solar_tank_liters,
  );
  const kw = pickNumber(payload.geyserPowerKW, payload.geyser_kw);
  const target = pickNumber(payload.targetTempC, payload.target_temp_c);

  if (!city && lat === null && tank === null && kw === null && target === null) return null;

  return {
    householdId: pickString(payload.householdId, payload.user_id, fallbackId),
    city: city || "Patna",
    lat: lat ?? 25.5941,
    lon: lon ?? 85.1376,
    solar_tank_liters: tank ?? 150,
    geyser_kw: kw ?? 3,
    target_temp_c: target ?? 45,
    email: pickString(payload.email, payload.alertEmail),
  };
}

function normalizeForecast(raw, profile, simulateFog) {
  const payload = raw?.forecast || raw?.data || raw?.result || raw?.simulation || raw;
  if (!payload || typeof payload !== "object" || payload.__invalidJson) return null;

  const tankTemp = pickNumber(
    payload.predicted_solar_tank_temp_c,
    payload.predictedSolarTankTempC,
    payload.solarTankTempC,
  );
  const tapTemp = pickNumber(
    payload.incoming_tap_temp_c,
    payload.incomingTapTempC,
    payload.inletWaterTempC,
  );
  const ghi = pickNumber(
    payload.predicted_ghi_kwh_m2,
    payload.predictedGhiKwhM2,
    payload.ghiKwhM2,
    payload.ghi,
  );
  const minutes = pickNumber(
    payload.geyser_minutes_needed,
    payload.geyserMinutesNeeded,
    payload.boostMinutes,
  );
  const todaySaving = pickNumber(
    payload.estimated_saving_inr_today,
    payload.estimatedSavingInrToday,
    payload.savingTodayInr,
  );
  const monthlySaving = pickNumber(
    payload.monthly_savings_inr,
    payload.monthlySavingsInr,
  );

  // Require at least the core thermal outputs before treating as a valid forecast response
  if (tankTemp === null || minutes === null) return null;

  const fallback = buildMockForecast(profile, simulateFog);
  const weatherMode =
    pickString(payload.weather_mode, payload.weatherMode) || (simulateFog ? "fog" : "clear");
  const solarReadyRaw = payload.solar_ready ?? payload.solarReady;

  return {
    city: pickString(payload.city, profile.city),
    date: pickString(payload.date, todayIso()),
    weather_mode: weatherMode.toLowerCase().includes("fog") ? "fog" : "clear",
    predicted_ghi_kwh_m2: ghi ?? fallback.predicted_ghi_kwh_m2,
    incoming_tap_temp_c: tapTemp ?? fallback.incoming_tap_temp_c,
    predicted_solar_tank_temp_c: tankTemp,
    solar_ready: typeof solarReadyRaw === "boolean" ? solarReadyRaw : minutes <= 15,
    geyser_minutes_needed: minutes,
    recommended_turn_on_time: pickString(
      payload.recommended_turn_on_time,
      payload.recommendedTurnOnTime,
      fallback.recommended_turn_on_time,
    ),
    estimated_saving_inr_today: todaySaving ?? fallback.estimated_saving_inr_today,
    monthly_savings_inr: monthlySaving ?? (todaySaving !== null ? Math.round(todaySaving * 26) : fallback.monthly_savings_inr),
    alert_message: pickString(
      payload.alert_message,
      payload.alertMessage,
      fallback.alert_message,
    ),
  };
}

/**
 * GET /profile/{householdId}
 */
export async function fetchProfileRemote(householdId) {
  const base = apiBase();
  if (!base || !householdId) {
    return { profile: null, source: "mock", notFound: false, error: null };
  }

  try {
    const response = await fetch(`${base}/profile/${encodeURIComponent(householdId)}`, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const data = await readJsonSafe(response);
    if (response.status === 404) {
      return { profile: null, source: "live", notFound: true, error: null };
    }
    if (!response.ok) {
      const serverMsg = extractServerMessage(data);
      const err = new Error(
        serverMsg
          ? `Could not load profile (HTTP ${response.status}): ${serverMsg}`
          : `Could not load profile (HTTP ${response.status}).`,
      );
      err.status = response.status;
      throw err;
    }

    const normalized = normalizeProfile(data, householdId);
    return { profile: normalized, source: "live", notFound: false, error: null };
  } catch (err) {
    return {
      profile: null,
      source: "mock",
      notFound: false,
      error: normalizeFetchError(err),
    };
  }
}

/**
 * PUT /profile/{householdId}
 */
export async function saveProfileRemote(profile) {
  const base = apiBase();
  const householdId = profile.householdId;

  if (!base) {
    return { mock: true, profile, data: { success: true, householdId } };
  }

  const body = {
    city: profile.city,
    latitude: Number(profile.lat),
    longitude: Number(profile.lon),
    tankCapacityLitres: Number(profile.solar_tank_liters),
    geyserPowerKW: Number(profile.geyser_kw),
    targetTempC: Number(profile.target_temp_c),
  };
  if (profile.email && profile.email.trim()) {
    body.email = profile.email.trim();
  }

  let response;
  try {
    response = await fetch(`${base}/profile/${encodeURIComponent(householdId)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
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
        : `Could not save profile (HTTP ${response.status}).`,
    );
    err.status = response.status;
    err.code = "http";
    throw err;
  }

  const normalizedProfile = normalizeProfile(data, householdId) || profile;
  return { mock: false, profile: { ...profile, ...normalizedProfile, householdId }, data };
}

/**
 * GET /forecast/{householdId}
 */
export async function loadForecast(profile) {
  const fallback = () => buildMockForecast(profile, false);
  const base = apiBase();

  if (!base) {
    return { forecast: fallback(), source: "mock", notice: "", error: null };
  }

  try {
    const response = await fetch(`${base}/forecast/${encodeURIComponent(profile.householdId)}`, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const data = await readJsonSafe(response);
    if (response.status === 404) {
      return {
        forecast: fallback(),
        source: "mock",
        notFound: true,
        notice: "Profile not saved to AWS yet. Showing preview forecast — open Tank Profile to save.",
        error: null,
      };
    }
    if (!response.ok) {
      const serverMsg = extractServerMessage(data);
      const err = new Error(
        serverMsg
          ? `Forecast unavailable (HTTP ${response.status}): ${serverMsg}`
          : `Forecast unavailable (HTTP ${response.status}).`,
      );
      err.status = response.status;
      throw err;
    }

    const normalized = normalizeForecast(data, profile, false);
    if (!normalized) {
      return {
        forecast: fallback(),
        source: "mock",
        notice: "Live forecast data is not ready yet. Showing preview estimate.",
        error: null,
      };
    }

    return { forecast: normalized, source: "live", notice: "", error: null };
  } catch (err) {
    const normalizedError = normalizeFetchError(err);
    return {
      forecast: fallback(),
      source: "mock",
      notice: `${normalizedError.message} Showing preview estimate.`,
      error: normalizedError,
    };
  }
}

/**
 * POST /simulate
 */
export async function runSimulation(profile, simulateFog, inletTempC) {
  const fallback = () => buildMockForecast(profile, simulateFog);
  const base = apiBase();

  if (!base) {
    return { forecast: fallback(), source: "mock", notice: "", error: null };
  }

  const fallbackEstimate = fallback();
  const inletWaterTempC = Number.isFinite(Number(inletTempC))
    ? Number(inletTempC)
    : fallbackEstimate.incoming_tap_temp_c;

  try {
    const response = await fetch(`${base}/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        householdId: profile.householdId,
        targetTempC: Number(profile.target_temp_c),
        inletWaterTempC,
        waterVolumeLitres: Number(profile.solar_tank_liters),
        geyserPowerKW: Number(profile.geyser_kw),
        simulateFog: Boolean(simulateFog),
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const data = await readJsonSafe(response);
    if (!response.ok) {
      const serverMsg = extractServerMessage(data);
      const err = new Error(
        serverMsg
          ? `Simulation unavailable (HTTP ${response.status}): ${serverMsg}`
          : `Simulation unavailable (HTTP ${response.status}).`,
      );
      err.status = response.status;
      throw err;
    }

    const normalized = normalizeForecast(data, profile, simulateFog);
    if (!normalized) {
      return {
        forecast: fallbackEstimate,
        source: "mock",
        notice: "Live simulation response did not contain thermal figures. Showing preview estimate.",
        error: null,
      };
    }

    return { forecast: normalized, source: "live", notice: "", error: null };
  } catch (err) {
    const normalizedError = normalizeFetchError(err);
    return {
      forecast: fallbackEstimate,
      source: "mock",
      notice: `${normalizedError.message} Showing preview estimate.`,
      error: normalizedError,
    };
  }
}
