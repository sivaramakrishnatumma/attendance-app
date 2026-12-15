"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui";
import { sendJson } from "@/lib/client/api";
import { officeSettingsInput, WEEKDAYS } from "@/lib/validation";
import { AdminField } from "./fields";
import { OfficeMap } from "./office-map";

export type SettingsFormValues = {
  name: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  radiusM: number;
  maxAccuracyM: number;
  weeklyOffs: number[];
  timezone: string;
  requireDeviceApproval: boolean;
};

// Monday-first for display; values stay 0 = Sunday … 6 = Saturday.
const DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

const card = "flex flex-col gap-3.5 rounded-[14px] border border-line bg-white p-5";

export function SettingsForm({ initial }: { initial: SettingsFormValues }) {
  const router = useRouter();
  const [v, setV] = useState({
    ...initial,
    latitude: initial.latitude === null ? "" : String(initial.latitude),
    longitude: initial.longitude === null ? "" : String(initial.longitude),
    radiusM: String(initial.radiusM),
    maxAccuracyM: String(initial.maxAccuracyM),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: "danger" | "info"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [accuracyM, setAccuracyM] = useState<number | null>(null);

  const text = (key: keyof typeof v) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [key]: e.target.value }));

  function pickOnMap(latitude: number, longitude: number) {
    setAccuracyM(null);
    setV((s) => ({ ...s, latitude: latitude.toFixed(6), longitude: longitude.toFixed(6) }));
    setMessage({ tone: "info", text: "Office point moved on the map. Check it, then save." });
  }

  const asNumber = (value: string) => (value.trim() === "" || Number.isNaN(Number(value)) ? null : Number(value));

  function toggleDay(day: number) {
    setV((s) => ({
      ...s,
      weeklyOffs: s.weeklyOffs.includes(day) ? s.weeklyOffs.filter((d) => d !== day) : [...s.weeklyOffs, day],
    }));
  }

  function useCurrentLocation() {
    if (!("geolocation" in navigator)) {
      setMessage({ tone: "danger", text: "This browser can't share its location." });
      return;
    }
    setLocating(true);
    setMessage(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setAccuracyM(pos.coords.accuracy);
        setV((s) => ({
          ...s,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }));
        setMessage({
          tone: "info",
          text: `Location filled in (accurate to about ${Math.round(pos.coords.accuracy)} m). Check it, then save.`,
        });
      },
      (err) => {
        setLocating(false);
        setMessage({
          tone: "danger",
          text:
            err.code === err.PERMISSION_DENIED
              ? "Location permission was refused. Allow it for this site, or type the coordinates."
              : "Couldn't get the location. Try again, or type the coordinates.",
        });
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    const num = (value: string) => (value.trim() === "" ? Number.NaN : Number(value));
    const candidate = {
      name: v.name,
      address: v.address,
      latitude: num(v.latitude),
      longitude: num(v.longitude),
      radiusM: num(v.radiusM),
      maxAccuracyM: num(v.maxAccuracyM),
      weeklyOffs: v.weeklyOffs,
      timezone: v.timezone,
      requireDeviceApproval: v.requireDeviceApproval,
    };
    const check = officeSettingsInput.safeParse(candidate);
    if (!check.success) {
      setErrors(Object.fromEntries(check.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    setBusy(true);
    const result = await sendJson("PUT", "/api/admin/settings", check.data);
    setBusy(false);
    if (!result.ok) {
      setMessage({ tone: "danger", text: result.message });
      return;
    }
    setMessage({ tone: "info", text: "Settings saved. They apply from the next check-in." });
    router.refresh();
  }

  const offNames = DISPLAY_ORDER.filter((d) => v.weeklyOffs.includes(d)).map((d) => WEEKDAYS[d]);

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold">Office settings</h1>
          <p className="mt-1.5 text-sm text-muted">Changes apply from the next check-in and are recorded in the audit log.</p>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="h-11 rounded-[10px] bg-brand px-5 text-[15px] font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save changes"}
        </button>
      </div>

      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}

      {/* Left column: office location with its map. Right column: the other cards stacked. */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <section className={card}>
          <h2 className="text-base font-semibold">Office location</h2>
          <AdminField label="Office name" id="name" value={v.name} onChange={text("name")} error={errors.name} />
          <AdminField label="Address" id="address" value={v.address} onChange={text("address")} error={errors.address} />
          <OfficeMap
            latitude={asNumber(v.latitude)}
            longitude={asNumber(v.longitude)}
            radiusM={asNumber(v.radiusM)}
            accuracyM={accuracyM}
            onPick={pickOnMap}
          />
          <div className="grid grid-cols-2 gap-3">
            <AdminField label="Latitude" id="latitude" inputMode="decimal" value={v.latitude} onChange={text("latitude")} error={errors.latitude} placeholder="12.971599" />
            <AdminField label="Longitude" id="longitude" inputMode="decimal" value={v.longitude} onChange={text("longitude")} error={errors.longitude} placeholder="77.594566" />
          </div>
          <button
            type="button"
            onClick={useCurrentLocation}
            disabled={locating}
            className="h-10 self-start rounded-lg border border-field bg-white px-3.5 text-sm font-medium text-[#344054] hover:bg-page disabled:opacity-60"
          >
            {locating ? "Finding location…" : "Use this device's location"}
          </button>
          <p className="text-xs leading-[18px] text-muted">
            For the most accurate point, open this page on a phone while standing in the middle of the office. The grey
            circle on the map shows how accurate that reading was.
          </p>
        </section>

        <div className="flex flex-col gap-4">
          <section className={card}>
            <h2 className="text-base font-semibold">Check-in area</h2>
            <div className="flex flex-col gap-3">
              <AdminField label="Radius (metres)" id="radiusM" inputMode="numeric" value={v.radiusM} onChange={text("radiusM")} error={errors.radiusM} />
              <AdminField
                label="Worst GPS accuracy accepted (metres)"
                id="maxAccuracyM"
                inputMode="numeric"
                value={v.maxAccuracyM}
                onChange={text("maxAccuracyM")}
                error={errors.maxAccuracyM}
              />
            </div>
            <p className="text-xs leading-[18px] text-muted">
              Shown as the dashed circle on the map. Applies to both check-in and check-out. Indoors, phones often report ±20–50 m, so a radius under 100 m will
              reject people who are inside.
            </p>
          </section>

          <section className={card}>
            <h2 className="text-base font-semibold">Work week</h2>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-[13px] font-medium text-[#344054]">Weekly offs</legend>
              <div className="flex flex-wrap gap-2">
                {DISPLAY_ORDER.map((day) => {
                  const off = v.weeklyOffs.includes(day);
                  return (
                    <label
                      key={day}
                      className={`flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-sm ${off ? "border-brand bg-brand-soft font-semibold" : "border-field bg-white font-medium"}`}
                    >
                      <input type="checkbox" checked={off} onChange={() => toggleDay(day)} className="h-4 w-4 accent-brand" />
                      {WEEKDAYS[day]}
                    </label>
                  );
                })}
              </div>
              {errors.weeklyOffs ? <span className="text-[13px] text-danger">{errors.weeklyOffs}</span> : null}
              <p className="text-xs leading-[18px] text-muted">
                {offNames.length ? `Check-in is closed on ${offNames.join(", ")}.` : "Every day is a working day."} Other
                days count as working days.
              </p>
            </fieldset>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="timezone" className="text-[13px] font-medium text-[#344054]">
                Time zone
              </label>
              <select
                id="timezone"
                value={v.timezone}
                onChange={text("timezone")}
                className="h-11 rounded-lg border border-field bg-white px-3 text-[15px]"
              >
                {[...new Set(["Asia/Kolkata", v.timezone])].map((tz) => (
                  <option key={tz} value={tz}>
                    {tz === "Asia/Kolkata" ? "Asia/Kolkata (IST, UTC+05:30)" : tz}
                  </option>
                ))}
              </select>
              <p className="text-xs leading-[18px] text-muted">
                A day runs midnight to midnight in this time zone. No check-in by midnight means Absent.
              </p>
            </div>
          </section>

          <section className={card}>
            <h2 className="text-base font-semibold">Device approval</h2>
            <div className="flex items-start gap-3">
              <input
                id="requireDeviceApproval"
                type="checkbox"
                checked={v.requireDeviceApproval}
                onChange={(e) => setV((s) => ({ ...s, requireDeviceApproval: e.target.checked }))}
                className="mt-0.5 h-5 w-5 flex-none accent-brand"
              />
              <div>
                <label htmlFor="requireDeviceApproval" className="text-sm font-semibold">
                  Require admin approval for new phones
                </label>
                <p className="mt-1 text-[13px] leading-[19px] text-muted">
                  Recommended. Without it, anyone who knows an employee&apos;s password could register their own phone.
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </form>
  );
}
