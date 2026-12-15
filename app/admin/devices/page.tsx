import type { Metadata } from "next";
import { Suspense } from "react";
import { DeviceActionButton } from "@/components/admin/device-actions";
import { AdminShell } from "@/components/admin-shell";
import { AdminTableSkeleton } from "@/components/skeletons";
import { requireAdminPage } from "@/lib/auth/guards";
import { describeBrowser, listPendingDevices, listRegisteredDevices, type DeviceStatus } from "@/lib/devices";

export const metadata: Metadata = { title: "Devices" };

export default function DevicesPage() {
  return (
    <Suspense fallback={<AdminTableSkeleton active="/admin/devices" />}>
      <Devices />
    </Suspense>
  );
}

const STATUS: Partial<Record<DeviceStatus, { label: string; className: string }>> = {
  active: { label: "Active", className: "bg-brand-soft text-good" },
  revoked: { label: "Revoked", className: "bg-[#f2f4f7] text-[#344054]" },
  blocked: { label: "Blocked", className: "bg-danger-soft text-danger" },
  rejected: { label: "Not approved", className: "bg-[#f2f4f7] text-muted" },
};

const fmt = (d: Date | null) =>
  d
    ? d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" })
    : "—";
const fmtTime = (d: Date) =>
  d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

async function Devices() {
  await requireAdminPage();
  const [pending, registered] = await Promise.all([listPendingDevices(), listRegisteredDevices()]);

  return (
    <AdminShell active="/admin/devices">
      <div>
        <h1 className="text-[26px] font-bold">Devices</h1>
        <p className="mt-1.5 text-sm text-muted">
          Each employee can have one approved phone. Approving a replacement revokes their old phone.
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">Waiting for approval ({pending.length})</h2>
        {pending.length === 0 ? (
          <p className="rounded-[14px] border border-line bg-white p-5 text-sm text-muted">No phones are waiting.</p>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-3">
            {pending.map((p) => (
              <article key={p.id} className="flex flex-col gap-3 rounded-[14px] border border-[#fedf89] bg-white p-[18px]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[15px] font-semibold">{p.employeeName}</div>
                    <div className="mt-0.5 text-[13px] text-muted">
                      {p.employeeEmail} · {p.replaces ? "Replacement" : "New registration"} · {fmtTime(p.requestedAt)}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-[3px] text-xs font-semibold whitespace-nowrap ${p.replaces ? "bg-[#eff8ff] text-[#175cd3]" : "bg-warn-soft text-warn"}`}
                  >
                    {p.replaces ? `Replaces ${p.replaces.name}` : "First phone"}
                  </span>
                </div>
                <div className="text-sm text-[#344054]">
                  {p.name} · {describeBrowser(p.userAgent)}
                </div>
                <div className="flex gap-2">
                  <DeviceActionButton
                    deviceId={p.id}
                    action="approve"
                    employeeName={p.employeeName}
                    label={p.replaces ? "Approve and revoke old" : "Approve"}
                    size="large"
                  />
                  <DeviceActionButton deviceId={p.id} action="reject" employeeName={p.employeeName} label="Reject" size="large" />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="overflow-x-auto rounded-[14px] border border-line bg-white">
        <h2 className="p-4 text-base font-semibold">Registered phones</h2>
        {registered.length === 0 ? (
          <p className="px-4 pb-5 text-sm text-muted">No phones have been approved yet.</p>
        ) : (
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr className="bg-[#f9fafb] text-left text-xs text-muted">
                <th className="px-4 py-2.5 font-semibold">Employee</th>
                <th className="px-4 py-2.5 font-semibold">Phone</th>
                <th className="px-4 py-2.5 font-semibold">Decided</th>
                <th className="px-4 py-2.5 font-semibold">Last used</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {registered.map((d) => (
                <tr key={d.id} className="border-t border-[#f2f4f7]">
                  <td className="px-4 py-3">
                    <div className="font-medium">{d.employeeName}</div>
                    <div className="text-xs text-muted">{d.employeeEmail}</div>
                  </td>
                  <td className="px-4 py-3 text-[#344054]">
                    {d.name}
                    <div className="text-xs text-muted">{describeBrowser(d.userAgent)}</div>
                  </td>
                  <td className="px-4 py-3 text-muted">{fmt(d.decidedAt)}</td>
                  <td className="px-4 py-3 text-muted">{fmt(d.lastUsedAt)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-[3px] text-xs font-semibold whitespace-nowrap ${STATUS[d.status]?.className ?? ""}`}>
                      {STATUS[d.status]?.label ?? d.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {d.status === "active" ? (
                      <span className="inline-flex gap-2">
                        <DeviceActionButton deviceId={d.id} action="revoke" employeeName={d.employeeName} label="Revoke" />
                        <DeviceActionButton deviceId={d.id} action="block" employeeName={d.employeeName} label="Block" />
                      </span>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </AdminShell>
  );
}
