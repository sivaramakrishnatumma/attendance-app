import type { ComponentProps, ReactNode } from "react";

export function Logo({ label = "Attendance" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-brand">
        <ClockIcon className="h-[22px] w-[22px] text-white" />
      </div>
      <span className="text-[15px] font-semibold">{label}</span>
    </div>
  );
}

export function ClockIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

export function Field({
  label,
  id,
  hint,
  error,
  ...input
}: { label: string; id: string; hint?: ReactNode; error?: string | null } & ComponentProps<"input">) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`h-12 rounded-[10px] border bg-white px-3.5 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 ${error ? "border-danger" : "border-field"}`}
        {...input}
      />
      {hint && !error ? <span className="text-[13px] text-muted">{hint}</span> : null}
      {error ? (
        <span id={`${id}-error`} className="text-[13px] text-danger">
          {error}
        </span>
      ) : null}
    </div>
  );
}

export function PrimaryButton({ children, busy, ...rest }: { busy?: boolean } & ComponentProps<"button">) {
  return (
    <button
      {...rest}
      disabled={busy || rest.disabled}
      className={`h-[52px] rounded-xl bg-brand px-5 text-base font-semibold text-white hover:bg-brand-dark disabled:opacity-60 ${rest.className ?? ""}`}
    >
      {busy ? "Please wait…" : children}
    </button>
  );
}

export function Alert({ children, tone = "danger" }: { children: ReactNode; tone?: "danger" | "info" }) {
  const styles =
    tone === "danger" ? "border-[#fecdca] bg-danger-soft text-danger" : "border-line bg-white text-muted";
  return (
    <div role="alert" className={`rounded-xl border px-3.5 py-3 text-sm ${styles}`}>
      {children}
    </div>
  );
}

export function LoadingScreen() {
  return (
    <div className="flex min-h-dvh items-center justify-center text-sm text-muted" aria-busy="true">
      Loading…
    </div>
  );
}
