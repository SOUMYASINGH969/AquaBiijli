import { Droplets, IndianRupee, Sun, Thermometer } from "lucide-react";
import { formatGhi, formatInr, formatTemp } from "../lib/format.js";

function Metric({ icon: Icon, iconClass, label, value, unit }) {
  return (
    <div className="flex min-h-[120px] flex-col justify-between bg-white px-4 py-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted">{label}</p>
        <Icon size={14} strokeWidth={1.75} className={iconClass} aria-hidden="true" />
      </div>
      <p className="mt-4 text-[30px] font-semibold leading-none tracking-tight tabular-nums text-ink">
        {value}
        {unit ? <span className="ml-1 text-xs font-medium text-muted">{unit}</span> : null}
      </p>
    </div>
  );
}

export default function ThermalGrid({ forecast }) {
  const fog = String(forecast.weather_mode).toLowerCase() === "fog";

  return (
    <section aria-label="Thermal breakdown and savings">
      <div className="grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-4">
        <Metric
          icon={Thermometer}
          iconClass={fog ? "text-cold" : "text-heat"}
          label="Solar Tank Temp"
          value={formatTemp(forecast.predicted_solar_tank_temp_c)}
          unit="°C"
        />
        <Metric
          icon={Droplets}
          iconClass="text-cold"
          label="Incoming Tap Temp"
          value={formatTemp(forecast.incoming_tap_temp_c)}
          unit="°C"
        />
        <Metric
          icon={Sun}
          iconClass={fog ? "text-cold" : "text-heat"}
          label="Solar Radiation (GHI)"
          value={formatGhi(forecast.predicted_ghi_kwh_m2)}
          unit="kWh/m²"
        />
        <div className="flex min-h-[120px] flex-col justify-between bg-white px-4 py-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted">Savings</p>
            <IndianRupee size={14} strokeWidth={1.75} className="text-heat" aria-hidden="true" />
          </div>
          <dl className="mt-3 space-y-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-xs text-muted">Today</dt>
              <dd className="text-lg font-semibold leading-none tabular-nums text-ink">
                {formatInr(forecast.estimated_saving_inr_today)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-xs text-muted">Monthly</dt>
              <dd className="text-lg font-semibold leading-none tabular-nums text-ink">
                {formatInr(forecast.monthly_savings_inr)}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
