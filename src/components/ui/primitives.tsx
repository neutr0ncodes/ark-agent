import type { ReactNode } from "react";

export function Panel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`border border-slate-200 bg-white ${className}`}>{children}</div>;
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "accent" | "success" | "warning";
}) {
  const toneClass =
    tone === "accent"
      ? "bg-[var(--accent-soft)] text-[var(--accent-strong)]"
      : tone === "success"
        ? "bg-emerald-100 text-emerald-800"
        : tone === "warning"
          ? "bg-amber-100 text-amber-800"
          : "bg-slate-100 text-slate-700";

  return (
    <span
      className={`inline-flex px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide ${toneClass}`}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  return (
    <div className="border border-dashed border-slate-300 bg-slate-50 p-5">
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      <p className="mt-1 text-sm text-slate-600">{body}</p>
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse bg-slate-200/70 ${className}`} />;
}

export function AlertBanner({ children }: { children: ReactNode }) {
  return (
    <div className="border-l-2 border-amber-400 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      {children}
    </div>
  );
}
