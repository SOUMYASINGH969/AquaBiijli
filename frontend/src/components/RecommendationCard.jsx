import { Clock } from "lucide-react";
import { formatMinutes, formatTemp } from "../lib/format.js";

function StatusLabel({ ready }) {
  const label = ready ? "Solar Ready" : "Geyser Boost Needed";
  const tone = ready ? "text-heat" : "text-cold";
  const mark = ready ? "bg-heat" : "bg-cold";

  return (
    <span className={`inline-flex items-center gap-2 text-xs font-medium ${tone}`}>
      <span className={`h-1.5 w-1.5 ${mark}`} aria-hidden="true" />
      {label}
    </span>
  );
}

export default function RecommendationCard({ forecast, targetTemp, loading }) {
  const minutesLabel = formatMinutes(forecast.geyser_minutes_needed);
  const minutes = Number(forecast.geyser_minutes_needed);
  const time = forecast.recommended_turn_on_time || "—";
  const ready = Boolean(forecast.solar_ready);
  const fog = String(forecast.weather_mode).toLowerCase() === "fog";
  const hasMinutes = Number.isFinite(minutes) && minutes > 0;
  const targetLabel = Number.isFinite(Number(targetTemp)) ? `${Number(targetTemp).toFixed(0)}°C` : "—";

  return (
    <section className="border border-line bg-white" aria-busy={loading}>
      <div className="h-[2px] w-full bg-transparent" aria-hidden="true">
        {loading ? (
          <div className={`loading-bar ${fog ? "cold" : ""}`}>
            <span />
          </div>
        ) : null}
      </div>
      <div className={`px-4 pb-5 pt-4 transition-opacity duration-200 sm:px-6 sm:pb-7 sm:pt-5 ${loading ? "opacity-55" : ""}`}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <h2 className="text-xs font-medium uppercase tracking-[0.06em] text-muted">Morning recommendation</h2>
          <StatusLabel ready={ready} />
        </div>

        <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-[52px] font-semibold leading-none tracking-tight tabular-nums text-ink sm:text-[72px]">
              {minutesLabel}
              <span className="ml-2 align-baseline text-lg font-medium text-muted sm:text-2xl">min</span>
            </p>
            <p className="mt-3 flex items-start gap-2 text-base font-medium leading-snug tracking-tight tabular-nums text-ink sm:items-center sm:text-xl">
              <Clock
                size={16}
                strokeWidth={1.75}
                className={`mt-0.5 shrink-0 sm:mt-0 ${fog ? "text-cold" : "text-heat"}`}
                aria-hidden="true"
              />
              <span>
                {hasMinutes ? `Turn on at ${time} for ${minutesLabel} min` : `Turn on at ${time} (geyser off)`}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-3 text-xs text-muted tabular-nums sm:flex-col sm:items-end sm:gap-1 sm:border-t-0 sm:pt-0 sm:text-right">
            <p>
              Target: <span className="font-medium text-ink">{targetLabel}</span>
            </p>
            <p>
              Incoming tap: <span className="font-medium text-ink">{formatTemp(forecast.incoming_tap_temp_c)}°C</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
