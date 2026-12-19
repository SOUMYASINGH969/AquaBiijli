import { useCallback, useEffect, useState } from "react";
import { AlertCircle, RotateCw } from "lucide-react";
import AlertBanner from "./components/AlertBanner.jsx";
import DashboardSkeleton from "./components/DashboardSkeleton.jsx";
import FogToggle from "./components/FogToggle.jsx";
import Header from "./components/Header.jsx";
import ProfileModal from "./components/ProfileModal.jsx";
import RecommendationCard from "./components/RecommendationCard.jsx";
import ThermalGrid from "./components/ThermalGrid.jsx";
import { isApiConfigured, loadForecast, saveProfileRemote } from "./lib/api.js";
import { formatForecastDate } from "./lib/format.js";
import { getOrCreateUserId, loadOrDefaultProfile, saveProfileLocal } from "./lib/storage.js";

const API_CONFIGURED = isApiConfigured();

export default function App() {
  const [profile, setProfile] = useState(() => loadOrDefaultProfile());
  const [profileOpen, setProfileOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [simulateFog, setSimulateFog] = useState(false);
  const [useMock, setUseMock] = useState(!API_CONFIGURED);
  const [retryKey, setRetryKey] = useState(0);
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState(API_CONFIGURED ? "live" : "mock");
  const [apiError, setApiError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setApiError(null);

    const started = performance.now();
    loadForecast(profile, simulateFog, { forceMock: useMock }).then(async (result) => {
      if (cancelled) return;
      const elapsed = performance.now() - started;
      if (elapsed < 300) {
        await new Promise((resolve) => setTimeout(resolve, 300 - elapsed));
      }
      if (cancelled) return;

      if (result.error) {
        setForecast(null);
        setApiError(result.error);
      } else {
        setForecast(result.forecast);
        setApiError(null);
      }
      setSource(result.source);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [profile, simulateFog, useMock, retryKey]);

  useEffect(() => {
    const city = forecast?.city || profile?.city;
    document.title = city ? `AquaBiijli · ${city}` : "AquaBiijli";
  }, [forecast, profile]);

  const handleCloseProfile = useCallback(() => {
    setSaveError("");
    setProfileOpen(false);
  }, []);

  async function handleSave(fields) {
    const next = {
      ...fields,
      user_id: profile?.user_id || getOrCreateUserId(),
    };
    setSaving(true);
    setSaveError("");
    try {
      const result = await saveProfileRemote(next, { forceMock: useMock });
      if (result.data?.user_id) next.user_id = result.data.user_id;
      saveProfileLocal(next);
      setProfile(next);
      setProfileOpen(false);
    } catch (err) {
      setSaveError(err?.message || "Could not save profile to the AWS API. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function handleSaveLocalFallback(fields) {
    const next = {
      ...fields,
      user_id: profile?.user_id || getOrCreateUserId(),
    };
    saveProfileLocal(next);
    setUseMock(true);
    setProfile(next);
    setSaveError("");
    setProfileOpen(false);
  }

  const dateLabel = formatForecastDate(forecast?.date);
  const showSkeleton = loading && !forecast && !apiError;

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
            {loading ? "Updating forecast" : apiError ? "Forecast error" : "Forecast ready"}
          </p>

          {apiError ? (
            <section
              role="alert"
              className="border border-line border-l-[3px] border-l-cold bg-white px-4 py-4 sm:px-5"
            >
              <div className="flex items-start gap-3">
                <AlertCircle
                  size={16}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-cold"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">Could not load live forecast</p>
                  <p className="mt-1 text-xs leading-5 text-muted">{apiError.message}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setRetryKey((count) => count + 1)}
                      disabled={loading}
                      className="inline-flex items-center gap-1.5 bg-ink px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-ink/90 disabled:opacity-60"
                    >
                      <RotateCw size={12} strokeWidth={2} aria-hidden="true" />
                      <span>Retry</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setApiError(null);
                        setUseMock(true);
                      }}
                      className="border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-wash"
                    >
                      Use Preview Mode
                    </button>
                  </div>
                </div>
              </div>
            </section>
          ) : null}

          {showSkeleton ? <DashboardSkeleton /> : null}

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
              <FogToggle simulateFog={simulateFog} disabled={loading} onChange={setSimulateFog} />
              <div
                key={`grid-${forecast.weather_mode}-${forecast.predicted_solar_tank_temp_c}`}
                className="forecast-swap"
              >
                <ThermalGrid forecast={forecast} />
              </div>
            </div>
          ) : !showSkeleton && apiError ? (
            <FogToggle simulateFog={simulateFog} disabled={loading} onChange={setSimulateFog} />
          ) : null}
        </main>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line pt-4 text-xs text-muted">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-2">
              <span
                className={`h-1.5 w-1.5 shrink-0 ${source === "live" && !apiError ? "bg-heat" : "bg-muted/60"}`}
                aria-hidden="true"
              />
              {source === "live" && !useMock ? "Live AWS API" : "Preview Mode (Mock Data)"}
            </span>
            {API_CONFIGURED ? (
              <button
                type="button"
                onClick={() => {
                  setApiError(null);
                  setUseMock((prev) => !prev);
                }}
                className="underline decoration-line underline-offset-2 transition-colors hover:text-ink"
              >
                {useMock ? "Switch to Live API" : "Switch to Preview Mode"}
              </button>
            ) : null}
          </div>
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
        usingMock={useMock}
        onClose={handleCloseProfile}
        onSave={handleSave}
        onSaveLocal={handleSaveLocalFallback}
      />
    </div>
  );
}
