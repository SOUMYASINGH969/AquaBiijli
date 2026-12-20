import { useCallback, useEffect, useRef, useState } from "react";
import { Info } from "lucide-react";
import AlertBanner from "./components/AlertBanner.jsx";
import DashboardSkeleton from "./components/DashboardSkeleton.jsx";
import FogToggle from "./components/FogToggle.jsx";
import Header from "./components/Header.jsx";
import ProfileModal from "./components/ProfileModal.jsx";
import RecommendationCard from "./components/RecommendationCard.jsx";
import ThermalGrid from "./components/ThermalGrid.jsx";
import {
  fetchProfileRemote,
  isApiConfigured,
  loadForecast,
  runSimulation,
  saveProfileRemote,
} from "./lib/api.js";
import { formatForecastDate } from "./lib/format.js";
import {
  getOrCreateHouseholdId,
  loadOrDefaultProfile,
  saveProfileLocal,
} from "./lib/storage.js";

const API_CONFIGURED = isApiConfigured();

export default function App() {
  const [profile, setProfile] = useState(() => loadOrDefaultProfile());
  const [profileOpen, setProfileOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [simulateFog, setSimulateFog] = useState(false);
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState(API_CONFIGURED ? "live" : "mock");
  const [notice, setNotice] = useState("");
  const initialHydrationRef = useRef(false);
  const latestInletTempRef = useRef(null);

  // Hydrate saved household profile from GET /profile/{householdId} on mount
  useEffect(() => {
    if (!API_CONFIGURED || initialHydrationRef.current) return undefined;
    initialHydrationRef.current = true;
    let cancelled = false;

    const householdId = getOrCreateHouseholdId();
    fetchProfileRemote(householdId).then((result) => {
      if (cancelled) return;
      if (result.profile) {
        saveProfileLocal(result.profile);
        setProfile(result.profile);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Load initial/profile-updated forecast via GET /forecast/{householdId}
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setSimulateFog(false);

    const started = performance.now();
    loadForecast(profile).then(async (result) => {
      if (cancelled) return;
      const elapsed = performance.now() - started;
      if (elapsed < 300) {
        await new Promise((resolve) => setTimeout(resolve, 300 - elapsed));
      }
      if (cancelled) return;
      setForecast(result.forecast);
      latestInletTempRef.current = result.forecast?.incoming_tap_temp_c ?? null;
      setSource(result.source);
      setNotice(result.notice || "");
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [profile]);

  // Trigger POST /simulate whenever the user toggles Clear Morning / Foggy Morning
  async function handleToggleFog(nextFog) {
    if (nextFog === simulateFog || loading) return;
    setSimulateFog(nextFog);
    setLoading(true);

    const started = performance.now();
    const result = await runSimulation(profile, nextFog, latestInletTempRef.current);
    const elapsed = performance.now() - started;
    if (elapsed < 300) {
      await new Promise((resolve) => setTimeout(resolve, 300 - elapsed));
    }

    setForecast(result.forecast);
    latestInletTempRef.current = result.forecast?.incoming_tap_temp_c ?? null;
    setSource(result.source);
    setNotice(result.notice || "");
    setLoading(false);
  }

  useEffect(() => {
    const city = forecast?.city || profile?.city;
    document.title = city ? `AquaBiijli · ${city}` : "AquaBiijli";
  }, [forecast, profile]);

  const handleCloseProfile = useCallback(() => {
    setSaveError("");
    setProfileOpen(false);
  }, []);

  // Save profile via PUT /profile/{householdId}
  async function handleSave(fields) {
    const next = {
      ...fields,
      householdId: profile?.householdId || getOrCreateHouseholdId(),
    };
    setSaving(true);
    setSaveError("");
    try {
      const result = await saveProfileRemote(next);
      const saved = result.profile || next;
      saveProfileLocal(saved);
      setProfile(saved);
      setProfileOpen(false);
      setNotice(result.mock ? "" : "Profile synced with AWS.");
    } catch (err) {
      setSaveError(err?.message || "Could not save profile to the AWS API.");
    } finally {
      setSaving(false);
    }
  }

  // Optional local save fallback when the live PUT endpoint fails
  function handleSaveLocalFallback(fields) {
    const next = {
      ...fields,
      householdId: profile?.householdId || getOrCreateHouseholdId(),
    };
    saveProfileLocal(next);
    setProfile(next);
    setSaveError("");
    setProfileOpen(false);
    setNotice("Profile saved on this device. Showing preview forecast.");
  }

  const dateLabel = formatForecastDate(forecast?.date);

  return (
    <div className="min-h-screen overflow-x-hidden bg-paper font-sans text-ink">
      <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col px-4 pb-8 pt-6 sm:px-5 sm:pb-10 sm:pt-10">
        <Header
          city={forecast?.city || profile.city}
          dateLabel={dateLabel}
          onEdit={() => {
            setSaveError("");
            setProfileOpen(true);
          }}
        />

        <main className="mt-5 flex-1 space-y-4 sm:mt-6">
          <p className="sr-only" role="status">
            {loading ? "Updating forecast" : "Forecast ready"}
          </p>

          {notice ? (
            <div
              role="status"
              className="flex items-start gap-2.5 border border-line bg-white px-3.5 py-2.5 text-xs leading-5 text-muted"
            >
              <Info size={14} strokeWidth={1.75} className="mt-0.5 shrink-0 text-cold" aria-hidden="true" />
              <span>{notice}</span>
            </div>
          ) : null}

          {!forecast ? <DashboardSkeleton /> : null}

          {forecast ? (
            <div className="space-y-4">
              <div
                key={`${forecast.weather_mode}-${forecast.geyser_minutes_needed}-${forecast.predicted_solar_tank_temp_c}`}
                className="forecast-swap space-y-4"
              >
                <AlertBanner message={forecast.alert_message} mode={forecast.weather_mode} />
                <RecommendationCard
                  forecast={forecast}
                  targetTemp={profile.target_temp_c}
                  loading={loading}
                />
              </div>
              <FogToggle simulateFog={simulateFog} disabled={loading} onChange={handleToggleFog} />
              <div
                key={`grid-${forecast.weather_mode}-${forecast.predicted_solar_tank_temp_c}`}
                className="forecast-swap"
              >
                <ThermalGrid forecast={forecast} />
              </div>
            </div>
          ) : null}
        </main>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line pt-4 text-xs text-muted">
          <span className="inline-flex items-center gap-2">
            <span
              className={`h-1.5 w-1.5 shrink-0 ${source === "live" ? "bg-heat" : "bg-muted/60"}`}
              aria-hidden="true"
            />
            {source === "live" ? "Live AWS API" : "Preview Mode (Mock Data)"}
          </span>
          <span className="tabular-nums">
            {profile.solar_tank_liters} L tank · {profile.geyser_kw} kW geyser · Target {profile.target_temp_c}°C
          </span>
        </footer>
      </div>

      <ProfileModal
        open={profileOpen}
        profile={profile}
        saving={saving}
        apiError={saveError}
        apiConfigured={API_CONFIGURED}
        onClose={handleCloseProfile}
        onSave={handleSave}
        onSaveLocal={handleSaveLocalFallback}
      />
    </div>
  );
}
