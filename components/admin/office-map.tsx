"use client";

import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useEffect, useRef, useState } from "react";

type Props = {
  latitude: number | null;
  longitude: number | null;
  /** Check-in radius, drawn as a green circle around the office. */
  radiusM: number | null;
  /** How accurate the last device location was, drawn as a grey circle. */
  accuracyM: number | null;
  /** Called when the admin clicks the map or drags the pin. */
  onPick: (latitude: number, longitude: number) => void;
};

const INDIA: Leaflet.LatLngTuple = [21.0, 78.0];
const BRAND = "#0b6e4f";

const PIN_HTML = `
  <svg width="30" height="40" viewBox="0 0 30 40" aria-hidden="true">
    <path d="M15 1C7.3 1 1 7.2 1 14.9 1 25.3 15 39 15 39s14-13.7 14-24.1C29 7.2 22.7 1 15 1z" fill="${BRAND}" stroke="#fff" stroke-width="2"/>
    <circle cx="15" cy="15" r="5" fill="#fff"/>
  </svg>`;

/**
 * OpenStreetMap view of the office point and check-in radius. The admin can click the map or
 * drag the pin to set the point; the latitude/longitude fields stay the source of truth.
 */
export function OfficeMap({ latitude, longitude, radiusM, accuracyM, onPick }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const parts = useRef<{
    L: typeof Leaflet;
    map: Leaflet.Map;
    pin: Leaflet.Marker;
    area: Leaflet.Circle;
    fix: Leaflet.Circle;
  } | null>(null);
  const pickRef = useRef(onPick);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    pickRef.current = onPick;
  }, [onPick]);

  // Create the map once. Leaflet needs `window`, so it is loaded in the browser only.
  useEffect(() => {
    let cancelled = false;
    let created: Leaflet.Map | undefined;
    import("leaflet").then((mod) => {
      const L = (mod as unknown as { default?: typeof Leaflet }).default ?? (mod as typeof Leaflet);
      if (cancelled || !box.current) return;
      const map = L.map(box.current, { zoomControl: true, attributionControl: true }).setView(INDIA, 4);
      created = map;
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        // OpenStreetMap refuses tile requests that don't say which site they come from. The app's
        // own policy (same-origin) sends nothing to other sites, so allow just our address here.
        referrerPolicy: "strict-origin-when-cross-origin",
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      const icon = L.divIcon({ html: PIN_HTML, className: "", iconSize: [30, 40], iconAnchor: [15, 39] });
      const pin = L.marker(INDIA, { icon, draggable: true, keyboard: true, title: "Office location", alt: "Office location" });
      const area = L.circle(INDIA, { radius: 1, color: BRAND, weight: 2, dashArray: "6 6", fillColor: BRAND, fillOpacity: 0.12 });
      const fix = L.circle(INDIA, { radius: 1, color: "#667085", weight: 1, fillColor: "#667085", fillOpacity: 0.08, interactive: false });
      pin.on("dragend", () => {
        const p = pin.getLatLng();
        pickRef.current(p.lat, p.lng);
      });
      map.on("click", (e: Leaflet.LeafletMouseEvent) => pickRef.current(e.latlng.lat, e.latlng.lng));
      parts.current = { L, map, pin, area, fix };
      setReady(true);
    });
    return () => {
      cancelled = true;
      created?.remove();
      parts.current = null;
    };
  }, []);

  const hasPoint = latitude !== null && longitude !== null && Number.isFinite(latitude) && Number.isFinite(longitude);

  // Keep the pin and circles in step with the form fields.
  useEffect(() => {
    const p = parts.current;
    if (!ready || !p) return;
    if (!hasPoint) {
      p.pin.remove();
      p.area.remove();
      p.fix.remove();
      return;
    }
    const at: Leaflet.LatLngTuple = [latitude, longitude];
    p.pin.setLatLng(at).addTo(p.map);
    if (radiusM && radiusM > 0) p.area.setLatLng(at).setRadius(radiusM).addTo(p.map);
    else p.area.remove();
    if (accuracyM && accuracyM > 0) p.fix.setLatLng(at).setRadius(accuracyM).addTo(p.map);
    else p.fix.remove();
    // Bring the point and the whole check-in circle into view, but leave the map alone
    // when they are already visible so the admin's own zooming isn't undone.
    const wanted = radiusM && radiusM > 0 ? p.area.getBounds() : p.L.latLngBounds([at, at]);
    if (!p.map.getBounds().contains(wanted) || p.map.getZoom() < 12) {
      p.map.fitBounds(wanted, { padding: [24, 24], maxZoom: 17 });
    }
  }, [ready, hasPoint, latitude, longitude, radiusM, accuracyM]);

  return (
    <div className="flex flex-col gap-1.5">
      <div
        ref={box}
        role="application"
        aria-label="Map of the office location. Click the map or drag the pin to move it."
        className="relative z-0 h-[260px] w-full overflow-hidden rounded-xl border border-line bg-[#f2f4f7]"
      />
      <p className="text-xs leading-[18px] text-muted">
        Click the map or drag the pin to adjust the point. The dashed circle is the check-in area.
      </p>
    </div>
  );
}
