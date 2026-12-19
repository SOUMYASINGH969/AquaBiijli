import { CloudFog, Sun } from "lucide-react";

export default function AlertBanner({ message, mode }) {
  const fog = String(mode).toLowerCase() === "fog";

  return (
    <section
      className={`flex items-start gap-3 border border-line border-l-[3px] bg-white px-4 py-3.5 ${
        fog ? "border-l-cold" : "border-l-heat"
      }`}
      aria-live="polite"
    >
      {fog ? (
        <CloudFog className="mt-0.5 shrink-0 text-cold" size={16} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Sun className="mt-0.5 shrink-0 text-heat" size={16} strokeWidth={1.75} aria-hidden="true" />
      )}
      <p className="text-sm leading-6 text-ink">{message}</p>
    </section>
  );
}
