import { CloudFog, Sun } from "lucide-react";

export default function FogToggle({ simulateFog, disabled, onChange }) {
  return (
    <section className="border border-line bg-white" aria-busy={disabled}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5 sm:px-5">
        <h2 className="text-xs font-medium uppercase tracking-[0.06em] text-muted">Simulate foggy day</h2>
        <span className="text-xs text-muted">{disabled ? "Updating…" : simulateFog ? "Fog active" : "Clear sky"}</span>
      </div>
      <div className="grid grid-cols-2 p-1" role="group" aria-label="Simulate foggy day">
        <button
          type="button"
          aria-pressed={!simulateFog}
          disabled={disabled}
          onClick={() => onChange(false)}
          className={`flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap px-2 py-2.5 text-[13px] font-medium transition-colors disabled:cursor-wait sm:gap-2 sm:px-3 sm:text-sm ${
            !simulateFog
              ? "bg-ink text-white"
              : "bg-white text-muted hover:bg-wash hover:text-ink"
          }`}
        >
          <Sun
            size={15}
            strokeWidth={1.75}
            className={`shrink-0 ${!simulateFog ? "text-heat" : "text-muted"}`}
            aria-hidden="true"
          />
          <span>Clear Morning</span>
        </button>
        <button
          type="button"
          aria-pressed={simulateFog}
          disabled={disabled}
          onClick={() => onChange(true)}
          className={`flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap px-2 py-2.5 text-[13px] font-medium transition-colors disabled:cursor-wait sm:gap-2 sm:px-3 sm:text-sm ${
            simulateFog
              ? "bg-cold text-white"
              : "bg-white text-muted hover:bg-wash hover:text-ink"
          }`}
        >
          <CloudFog
            size={15}
            strokeWidth={1.75}
            className={`shrink-0 ${simulateFog ? "text-white" : "text-muted"}`}
            aria-hidden="true"
          />
          <span>Foggy Morning</span>
        </button>
      </div>
    </section>
  );
}
