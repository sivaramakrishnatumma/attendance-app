import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminShell } from "@/components/admin-shell";
import { LoadingScreen } from "@/components/ui";
import { requireAdminPage } from "@/lib/auth/guards";
import { getOfficeSettings, isOfficeLocationSet } from "@/lib/settings";

export const metadata: Metadata = { title: "Admin" };

// Admin Today. The live dashboard arrives in module 6; until then this points to what's ready.
export default function AdminTodayPage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <AdminToday />
    </Suspense>
  );
}

async function AdminToday() {
  await requireAdminPage();
  const settings = await getOfficeSettings();
  return (
    <AdminShell active="/admin">
      <h1 className="text-[26px] font-bold">Today</h1>
      {!isOfficeLocationSet(settings) ? (
        <Link
          href="/admin/settings"
          className="self-start rounded-[10px] border border-[#fedf89] bg-warn-soft px-3.5 py-2.5 text-sm font-medium text-[#7a2e0e]"
        >
          Set the office location before employees can check in
        </Link>
      ) : null}
      <section className="rounded-[14px] border border-line bg-white p-5 text-[15px] leading-[22px] text-muted">
        The attendance dashboard arrives in a later module. For now you can{" "}
        <Link href="/admin/employees">manage employees</Link> and <Link href="/admin/settings">set up the office</Link>.
      </section>
    </AdminShell>
  );
}
