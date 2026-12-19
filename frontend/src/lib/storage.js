const PROFILE_KEY = "aquabiijli.profile.v1";
const USER_ID_KEY = "aquabiijli.user_id";

export const DEFAULT_PROFILE = {
  city: "Patna",
  lat: 25.5941,
  lon: 85.1376,
  solar_tank_liters: 150,
  geyser_kw: 3,
  target_temp_c: 45,
  email: "",
};

function createUserId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `ab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getOrCreateUserId() {
  try {
    const existing = localStorage.getItem(USER_ID_KEY);
    if (existing && existing.trim()) return existing.trim();
    const next = createUserId();
    localStorage.setItem(USER_ID_KEY, next);
    return next;
  } catch {
    return createUserId();
  }
}

function isProfile(value) {
  if (!value || typeof value !== "object") return false;
  const tank = Number(value.solar_tank_liters);
  const kw = Number(value.geyser_kw);
  const target = Number(value.target_temp_c);
  return (
    typeof value.user_id === "string" &&
    value.user_id.length > 0 &&
    typeof value.city === "string" &&
    value.city.trim().length > 0 &&
    Number.isFinite(Number(value.lat)) &&
    Number.isFinite(Number(value.lon)) &&
    Number.isFinite(tank) &&
    tank > 0 &&
    Number.isFinite(kw) &&
    kw > 0 &&
    Number.isFinite(target) &&
    typeof value.email === "string"
  );
}

export function loadProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!isProfile(parsed)) return null;
    localStorage.setItem(USER_ID_KEY, parsed.user_id);
    return {
      user_id: parsed.user_id,
      city: parsed.city.trim(),
      lat: Number(parsed.lat),
      lon: Number(parsed.lon),
      solar_tank_liters: Number(parsed.solar_tank_liters),
      geyser_kw: Number(parsed.geyser_kw),
      target_temp_c: Number(parsed.target_temp_c),
      email: parsed.email.trim(),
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
    user_id: getOrCreateUserId(),
  };
}

export function saveProfileLocal(profile) {
  try {
    if (profile?.user_id) {
      localStorage.setItem(USER_ID_KEY, profile.user_id);
    }
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}
