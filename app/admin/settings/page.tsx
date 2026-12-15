import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsForm } from "@/components/admin/settings-form";
import { AdminShell } from "@/components/admin-shell";
import { AdminFormSkeleton } from "@/components/skeletons";
import { requireAdminPage } from "@/lib/auth/guards";
import { getOfficeSettings, isOfficeLocationSet } from "@/lib/settings";

export const metadata: Metadata = { title: "Office settings" };

export default function SettingsPage() {
  return (
    <Suspense fallback={<AdminFormSkeleton active="/admin/settings" />}>
      <Settings />
    </Suspense>
  );
}

async function Settings() {
  await requireAdminPage();
  const s = await getOfficeSettings();
  return (
    <AdminShell active="/admin/settings">
      {!isOfficeLocationSet(s) ? (
        <div role="status" className="rounded-xl border border-[#fedf89] bg-warn-soft px-4 py-3 text-sm text-[#7a2e0e]">
          Set the office location before employees can check in.
        </div>
      ) : null}
      <SettingsForm
        initial={{
          name: s.name,
          address: s.address,
          latitude: s.latitude,
          longitude: s.longitude,
          radiusM: s.radiusM,
          maxAccuracyM: s.maxAccuracyM,
          weeklyOffs: s.weeklyOffs,
          timezone: s.timezone,
          requireDeviceApproval: s.requireDeviceApproval,
        }}
      />
    </AdminShell>
  );
}
