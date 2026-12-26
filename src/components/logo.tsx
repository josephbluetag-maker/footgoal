import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <svg viewBox="11 18 42 28" className="h-6 w-9" aria-hidden="true">
        <circle cx="25" cy="32" r="14" className="fill-primary" />
        <circle cx="39" cy="32" r="14" className="fill-primary-glow" fillOpacity="0.88" />
      </svg>
      <span className="font-display text-xl font-semibold tracking-tight">Kindred</span>
    </span>
  );
}
