import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { CITIES, findCity } from "../lib/cities.js";
import { formatCoord } from "../lib/format.js";

const MANUAL = "__manual__";

const fieldClass =
  "mt-1.5 w-full border border-line bg-white px-3 py-2.5 text-base text-ink outline-none focus:border-heat sm:text-sm";

function toForm(profile) {
  const preset = profile ? findCity(profile.city) : findCity("Patna");
  return {
    cityChoice: profile ? (preset ? preset.name : MANUAL) : "Patna",
    cityName: profile?.city || "Patna",
    lat: String(profile?.lat ?? preset?.lat ?? ""),
    lon: String(profile?.lon ?? preset?.lon ?? ""),
    solar_tank_liters: String(profile?.solar_tank_liters ?? 150),
    geyser_kw: String(profile?.geyser_kw ?? 3),
    target_temp_c: String(profile?.target_temp_c ?? 45),
    email: profile?.email || "",
  };
}

function validate(form) {
  const cityName = (form.cityChoice === MANUAL ? form.cityName : form.cityChoice).trim();
  const lat = Number(form.lat);
  const lon = Number(form.lon);
  const tank = Number(form.solar_tank_liters);
  const kw = Number(form.geyser_kw);
  const target = Number(form.target_temp_c);
  const email = form.email.trim();

  if (!cityName) return { error: "Enter a city." };
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) return { error: "Latitude should be between -90 and 90." };
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) return { error: "Longitude should be between -180 and 180." };
  if (!Number.isFinite(tank) || tank < 50 || tank > 500) return { error: "Tank size should be between 50 and 500 litres." };
  if (!Number.isFinite(kw) || kw < 0.5 || kw > 6) return { error: "Geyser rating should be between 0.5 and 6 kW." };
  if (!Number.isFinite(target) || target < 35 || target > 65) {
    return { error: "Target temperature should be between 35 and 65°C." };
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Enter a valid email address for morning SNS alerts." };
  }

  return {
    error: "",
    profile: {
      city: cityName,
      lat,
      lon,
      solar_tank_liters: tank,
      geyser_kw: kw,
      target_temp_c: target,
      email,
    },
  };
}

export default function ProfileModal({
  open,
  profile,
  saving,
  apiError = "",
  apiConfigured = false,
  usingMock = true,
  onClose,
  onSave,
  onSaveLocal,
}) {
  const titleId = useId();
  const cityRef = useRef(null);
  const [form, setForm] = useState(() => toForm(profile));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setForm(toForm(profile));
    setError("");
    const handle = window.setTimeout(() => cityRef.current?.focus(), 40);
    return () => window.clearTimeout(handle);
  }, [open, profile]);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const preset = form.cityChoice !== MANUAL ? findCity(form.cityChoice) : null;

  function update(partial) {
    setForm((current) => ({ ...current, ...partial }));
  }

  function onCity(value) {
    const next = findCity(value);
    if (next) {
      update({ cityChoice: next.name, cityName: next.name, lat: String(next.lat), lon: String(next.lon) });
      return;
    }
    update({ cityChoice: MANUAL, cityName: form.cityChoice === MANUAL ? form.cityName : "" });
  }

  function submit(event) {
    event.preventDefault();
    const result = validate(form);
    if (result.error) {
      setError(result.error);
      return;
    }
    setError("");
    onSave(result.profile);
  }

  function saveLocalInstead() {
    const result = validate(form);
    if (result.error) {
      setError(result.error);
      return;
    }
    setError("");
    onSaveLocal?.(result.profile);
  }

  const displayError = error || apiError;

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-6">
      <button
        type="button"
        aria-label="Close tank profile"
        className="absolute inset-0 bg-ink/35"
        onClick={onClose}
      />
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onSubmit={submit}
        className="relative z-10 flex max-h-[100dvh] w-full flex-col border border-line bg-white sm:max-h-[calc(100dvh-3rem)] sm:max-w-md"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 id={titleId} className="text-base font-semibold tracking-tight text-ink">
              Tank Profile
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              Set location, rooftop tank size, geyser rating, and target water temperature.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tank profile"
            className="p-1 text-muted hover:bg-wash hover:text-ink"
          >
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-4">
          {displayError ? (
            <div className="border border-line border-l-[3px] border-l-cold bg-white px-3 py-2.5 text-sm text-ink" role="alert">
              <p>{displayError}</p>
              {!error && apiError && apiConfigured && !usingMock && onSaveLocal ? (
                <button
                  type="button"
                  onClick={saveLocalInstead}
                  className="mt-2 text-xs font-medium text-ink underline decoration-line underline-offset-2 hover:text-cold"
                >
                  Save locally and switch to Preview Mode
                </button>
              ) : null}
            </div>
          ) : null}

          <label className="block text-sm text-ink">
            City
            <select
              ref={cityRef}
              className={fieldClass}
              value={form.cityChoice}
              onChange={(event) => onCity(event.target.value)}
            >
              {CITIES.map((city) => (
                <option key={city.name} value={city.name}>
                  {city.name}
                </option>
              ))}
              <option value={MANUAL}>Other (manual entry)</option>
            </select>
          </label>

          {preset ? (
            <p className="text-xs tabular-nums text-muted">
              {formatCoord(preset.lat, "lat")}, {formatCoord(preset.lon, "lon")}
            </p>
          ) : (
            <>
              <label className="block text-sm text-ink">
                City name
                <input
                  className={fieldClass}
                  value={form.cityName}
                  onChange={(event) => update({ cityName: event.target.value })}
                  autoComplete="address-level2"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm text-ink">
                  Latitude
                  <input
                    className={`${fieldClass} tabular-nums`}
                    inputMode="decimal"
                    value={form.lat}
                    onChange={(event) => update({ lat: event.target.value })}
                  />
                </label>
                <label className="block text-sm text-ink">
                  Longitude
                  <input
                    className={`${fieldClass} tabular-nums`}
                    inputMode="decimal"
                    value={form.lon}
                    onChange={(event) => update({ lon: event.target.value })}
                  />
                </label>
              </div>
            </>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm text-ink">
              Solar Tank Size
              <span className="mt-1.5 flex items-center border border-line focus-within:border-heat">
                <input
                  className="w-full min-w-0 bg-white px-3 py-2.5 text-base tabular-nums outline-none sm:text-sm"
                  inputMode="decimal"
                  value={form.solar_tank_liters}
                  onChange={(event) => update({ solar_tank_liters: event.target.value })}
                />
                <span className="pr-3 text-xs text-muted">L</span>
              </span>
            </label>
            <label className="block text-sm text-ink">
              Geyser Rating
              <span className="mt-1.5 flex items-center border border-line focus-within:border-heat">
                <input
                  className="w-full min-w-0 bg-white px-3 py-2.5 text-base tabular-nums outline-none sm:text-sm"
                  inputMode="decimal"
                  value={form.geyser_kw}
                  onChange={(event) => update({ geyser_kw: event.target.value })}
                />
                <span className="pr-3 text-xs text-muted">kW</span>
              </span>
            </label>
          </div>

          <label className="block text-sm text-ink">
            Target Temp
            <span className="mt-1.5 flex items-center border border-line focus-within:border-heat">
              <input
                className="w-full min-w-0 bg-white px-3 py-2.5 text-base tabular-nums outline-none sm:text-sm"
                inputMode="decimal"
                value={form.target_temp_c}
                onChange={(event) => update({ target_temp_c: event.target.value })}
              />
              <span className="pr-3 text-xs text-muted">°C</span>
            </span>
          </label>

          <label className="block text-sm text-ink">
            <span>Email</span>
            <span className="ml-1.5 text-xs text-muted">(for morning SNS alerts)</span>
            <input
              type="email"
              autoComplete="email"
              className={fieldClass}
              placeholder="you@example.com"
              value={form.email}
              onChange={(event) => update({ email: event.target.value })}
            />
          </label>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-line px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-3 py-2 text-sm text-muted hover:text-ink disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="bg-ink px-4 py-2.5 text-sm font-medium text-white hover:bg-ink/90 disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save profile"}
          </button>
        </div>
      </form>
    </div>
  );
}
