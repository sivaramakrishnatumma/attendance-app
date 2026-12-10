import Link from "next/link";

/** Bottom tab bar of the employee app. */
export function TabBar({ active }: { active: "today" | "history" }) {
  const item = (key: "today" | "history", href: string, label: string, icon: React.ReactNode) => (
    <Link
      href={href}
      aria-current={active === key ? "page" : undefined}
      className={`flex flex-1 flex-col items-center gap-1 p-1.5 text-xs no-underline ${active === key ? "font-semibold text-brand" : "font-medium text-muted"}`}
    >
      {icon}
      {label}
    </Link>
  );
  return (
    <nav aria-label="Main" className="sticky bottom-0 mt-auto flex border-t border-line bg-white pt-2 pb-[max(env(safe-area-inset-bottom),16px)]">
      {item(
        "today",
        "/",
        "Today",
        <svg className="h-[22px] w-[22px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>,
      )}
      {item(
        "history",
        "/history",
        "History",
        <svg className="h-[22px] w-[22px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <rect x="3" y="4" width="18" height="17" rx="2" />
          <path d="M3 9h18M8 2v4M16 2v4" />
        </svg>,
      )}
    </nav>
  );
}
