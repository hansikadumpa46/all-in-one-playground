import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-10", className)} aria-hidden="true">
      <rect width="64" height="64" rx="16" className="fill-primary" />
      <path d="M32 52V30" className="stroke-primary-foreground" strokeWidth="4" strokeLinecap="round" />
      <path d="M32 34c0-10 6-17 17-18 1 11-6 18-17 18Z" className="fill-secondary" />
      <path d="M32 40c0-8-5-13-14-14-1 9 5 14 14 14Z" className="fill-gold" />
    </svg>
  );
}

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span
        className={cn(
          "font-display text-2xl font-bold tracking-tight",
          light ? "text-primary-foreground" : "text-primary-deep",
        )}
      >
        FarmConnect
      </span>
    </span>
  );
}
