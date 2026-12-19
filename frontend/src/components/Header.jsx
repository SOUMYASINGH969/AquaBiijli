import { Droplet, SlidersHorizontal, Sun } from "lucide-react";

export default function Header({ city, dateLabel, onEdit }) {
  return (
    <header className="flex items-center justify-between gap-4 border-b border-line pb-5">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <div className="flex items-center" aria-hidden="true">
            <Sun className="text-heat shrink-0" size={18} strokeWidth={1.75} />
            <Droplet className="text-cold -ml-1.5 shrink-0" size={15} strokeWidth={1.75} />
          </div>
          <h1 className="truncate text-lg font-semibold tracking-tight text-ink">AquaBiijli</h1>
        </div>
        <p className="mt-1 flex items-center gap-2 text-xs text-muted">
          {city ? <span className="font-medium text-ink">{city}</span> : null}
          {city && dateLabel ? <span aria-hidden="true">·</span> : null}
          <span>{dateLabel || "This morning"}</span>
        </p>
      </div>
      <button
        type="button"
        onClick={onEdit}
        className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border border-line bg-white px-2.5 py-2 text-xs font-medium text-ink transition-colors hover:bg-wash focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-heat sm:gap-2 sm:px-3 sm:text-sm"
      >
        <SlidersHorizontal size={14} strokeWidth={1.75} className="text-muted" aria-hidden="true" />
        <span>Tank Profile</span>
      </button>
    </header>
  );
}
