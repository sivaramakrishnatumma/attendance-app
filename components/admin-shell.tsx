import Link from "next/link";
import type { ReactNode } from "react";
import { SignOutButton } from "@/components/forms/sign-out-button";
import { ClockIcon } from "@/components/ui";
import { countPendingDevices } from "@/lib/devices";

const NAV = [
  { href: "/admin", label: "Today" },
  { href: "/admin/attendance", label: "Attendance" },
  { href: "/admin/employees", label: "Employees" },
  { href: "/admin/devices", label: "Devices" },
  { href: "/admin/settings", label: "Office settings" },
] as const;

export async function AdminShell({ active, children }: { active: (typeof NAV)[number]["href"]; children: ReactNode }) {
  const pendingDevices = await countPendingDevices();
  return (
    <div className="flex min-h-dvh flex-wrap items-stretch">
      <nav aria-label="Admin" className="flex max-w-full flex-[1_1_220px] flex-col gap-1 border-r border-line bg-white px-4 py-6">
        <div className="flex items-center gap-2.5 px-2 pb-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand">
            <ClockIcon className="h-[18px] w-[18px] text-white" />
          </div>
          <span className="text-[15px] font-semibold">Attendance Admin</span>
        </div>
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={item.href === active ? "page" : undefined}
            className={`rounded-lg px-3 py-2.5 text-sm ${item.href === active ? "bg-brand-soft font-semibold text-brand" : "font-medium text-[#344054] hover:bg-page"}`}
          >
            <span className="flex items-center justify-between">
              {item.label}
              {item.href === "/admin/devices" && pendingDevices > 0 ? (
                <span className="text-xs font-semibold text-warn" aria-label={`${pendingDevices} waiting`}>
                  {pendingDevices}
                </span>
              ) : null}
            </span>
          </Link>
        ))}
        <div className="mt-auto pt-4">
          <SignOutButton who="admin" />
        </div>
      </nav>
      <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-5 px-8 pt-7 pb-10">{children}</main>
    </div>
  );
}
