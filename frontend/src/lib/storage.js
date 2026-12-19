const PROFILE_KEY = "aquabiijli.profile.v1";
const HOUSEHOLD_ID_KEY = "aquabiijli.householdId";
const LEGACY_USER_ID_KEY = "aquabiijli.user_id";

export const DEFAULT_PROFILE = {
  city: "Patna",
  lat: 25.5941,
  lon: 85.1376,
  solar_tank_liters: 150,
  geyser_kw: 3,
  target_temp_c: 45,
  email: "",
};

function createHouseholdId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `hh-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getOrCreateHouseholdId() {
  try {
    const existing =
      localStorage.getItem(HOUSEHOLD_ID_KEY) ||
      localStorage.getItem(LEGACY_USER_ID_KEY);
    if (existing && existing.trim()) {
      const id = existing.trim();
      localStorage.setItem(HOUSEHOLD_ID_KEY, id);
      return id;
    }
    const next = createHouseholdId();
    localStorage.setItem(HOUSEHOLD_ID_KEY, next);
    return next;
  } catch {
    return createHouseholdId();
  }
}

function isProfile(value) {
  if (!value || typeof value !== "object") return false;
  const id = value.householdId || value.user_id;
  const tank = Number(value.solar_tank_liters ?? value.tankCapacityLitres);
  const kw = Number(value.geyser_kw ?? value.geyserPowerKW);
  const target = Number(value.target_temp_c ?? value.targetTempC);
  const lat = Number(value.lat ?? value.latitude);
  const lon = Number(value.lon ?? value.longitude);
  return (
    typeof id === "string" &&
    id.trim().length > 0 &&
    typeof value.city === "string" &&
    value.city.trim().length > 0 &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Number.isFinite(tank) &&
    tank > 0 &&
    Number.isFinite(kw) &&
    kw > 0 &&
    Number.isFinite(target)
  );
}

export function loadProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!isProfile(parsed)) return null;
    const householdId = String(parsed.householdId || parsed.user_id).trim();
    localStorage.setItem(HOUSEHOLD_ID_KEY, householdId);
    return {
      householdId,
      city: parsed.city.trim(),
      lat: Number(parsed.lat ?? parsed.latitude),
      lon: Number(parsed.lon ?? parsed.longitude),
      solar_tank_liters: Number(parsed.solar_tank_liters ?? parsed.tankCapacityLitres),
      geyser_kw: Number(parsed.geyser_kw ?? parsed.geyserPowerKW),
      target_temp_c: Number(parsed.target_temp_c ?? parsed.targetTempC),
      email: typeof parsed.email === "string" ? parsed.email.trim() : "",
    };
  } catch {
    return null;
  }
}

export function loadOrDefaultProfile() {
  const stored = loadProfile();
  if (stored) return stored;
  return {
    ...DEFAULT_PROFILE,
    householdId: getOrCreateHouseholdId(),
  };
}

export function saveProfileLocal(profile) {
  try {
    const householdId = profile?.householdId || profile?.user_id || getOrCreateHouseholdId();
    localStorage.setItem(HOUSEHOLD_ID_KEY, householdId);
    localStorage.setItem(
      PROFILE_KEY,
      JSON.stringify({
        householdId,
        city: profile.city,
        lat: Number(profile.lat),
        lon: Number(profile.lon),
        solar_tank_liters: Number(profile.solar_tank_liters),
        geyser_kw: Number(profile.geyser_kw),
        target_temp_c: Number(profile.target_temp_c),
        email: typeof profile.email === "string" ? profile.email.trim() : "",
      }),
    );
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}
