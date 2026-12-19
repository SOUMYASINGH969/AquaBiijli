import { useEffect, useState } from "react";
import AlertBanner from "./components/AlertBanner.jsx";
import DashboardSkeleton from "./components/DashboardSkeleton.jsx";
import FogToggle from "./components/FogToggle.jsx";
import Header from "./components/Header.jsx";
import ProfileModal from "./components/ProfileModal.jsx";
import RecommendationCard from "./components/RecommendationCard.jsx";
import ThermalGrid from "./components/ThermalGrid.jsx";
import { loadForecast, saveProfileRemote } from "./lib/api.js";
import { formatForecastDate } from "./lib/format.js";
import { getOrCreateUserId, loadOrDefaultProfile, saveProfileLocal } from "./lib/storage.js";

export default function App() {
  const [profile, setProfile] = useState(() => loadOrDefaultProfile());
  const [profileOpen, setProfileOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [simulateFog, setSimulateFog] = useState(false);
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState("mock");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const started = performance.now();
    loadForecast(profile, simulateFog).then(async (result) => {
      if (cancelled) return;
      const elapsed = performance.now() - started;
      if (elapsed < 300) {
        await new Promise((resolve) => setTimeout(resolve, 300 - elapsed));
      }
      if (cancelled) return;
      setForecast(result.forecast);
      setSource(result.source);
      setNotice(result.notice);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [profile, simulateFog]);

  useEffect(() => {
    const city = forecast?.city || profile?.city;
    document.title = city ? `AquaBiijli · ${city}` : "AquaBiijli";
  }, [forecast, profile]);

  async function handleSave(fields) {
    const next = {
      ...fields,
      user_id: profile?.user_id || getOrCreateUserId(),
    };
    setSaving(true);
    try {
      const result = await saveProfileRemote(next);
      if (result.data?.user_id) next.user_id = result.data.user_id;
      saveProfileLocal(next);
      setProfile(next);
      setProfileOpen(false);
      if (!result.mock) setNotice("");
    } catch {
      saveProfileLocal(next);
      setProfile(next);
      setProfileOpen(false);
      setNotice("Profile saved on this device. API unavailable, showing local forecast.");
    } finally {
      setSaving(false);
    }
  }

  const dateLabel = formatForecastDate(forecast?.date);

  return (
    <div className="min-h-screen bg-paper font-sans text-ink">
      <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col px-5 pb-10 pt-7 sm:pt-10">
        <Header
          city={forecast?.city || profile.city}
          dateLabel={dateLabel}
          onEdit={() => setProfileOpen(true)}
        />

        {notice ? <p className="mt-4 text-xs text-muted">{notice}</p> : null}

        <main className="mt-6 flex-1">
          {!forecast ? <DashboardSkeleton /> : null}

          {forecast ? (
            <div className="space-y-4">
              <p className="sr-only" role="status">
                {loading ? "Updating forecast" : "Forecast ready"}
              </p>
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
          ) : null}
        </main>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-xs text-muted">
          <span className="inline-flex items-center gap-2">
            <span
              className={`h-1.5 w-1.5 ${source === "live" ? "bg-heat" : "bg-muted/60"}`}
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
        onClose={() => setProfileOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
