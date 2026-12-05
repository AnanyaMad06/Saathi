"use client";

import { MapPin } from "lucide-react";
import { formatDate } from "@/components/UI";
import type { LocationSnapshot } from "@/lib/types";

export function LocationMap({
  location,
}: {
  location: LocationSnapshot | null | undefined;
}) {
  if (!location) {
    return (
      <div className="state">
        <div className="state-icon">
          <MapPin size={22} />
        </div>
        <p style={{ fontWeight: 700, color: "var(--text)", margin: "0 0 4px" }}>
          No location shared
        </p>
        <p style={{ margin: 0, fontSize: 13 }}>
          The patient has not shared a location, or permission was denied.
        </p>
      </div>
    );
  }

  const lat = Number(location.latitude);
  const lon = Number(location.longitude);
  const bbox = `${lon - 0.02},${lat - 0.02},${lon + 0.02},${lat + 0.02}`;
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(
    bbox
  )}&layer=mapnik&marker=${lat}%2C${lon}`;
  const link = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`;

  return (
    <div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          flexWrap: "wrap",
          marginBottom: 10,
        }}
      >
        {location.simulated && <span className="badge badge-warn">Demo Location</span>}
        {location.sharingStatus !== "authorized" && (
          <span className="badge badge-danger">{location.sharingStatus}</span>
        )}
        <span className="badge badge-info">
          {lat.toFixed(5)}, {lon.toFixed(5)}
        </span>
        {location.accuracy ? (
          <span className="timestamp">± {Math.round(location.accuracy)} m</span>
        ) : null}
      </div>

      <div style={{ position: "relative" }}>
        <iframe
          className="map-frame"
          title="Last known location"
          src={src}
          loading="lazy"
          referrerPolicy="no-referrer"
        />
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
          marginTop: 10,
          flexWrap: "wrap",
        }}
      >
        <div>
          <div style={{ fontSize: 12, fontWeight: 700 }}>
            Captured {formatDate(location.capturedAt)}
          </div>
          <div className="timestamp">
            This is a historical snapshot, not a live position.
          </div>
        </div>
        <a className="map-link" href={link} target="_blank" rel="noreferrer">
          Open in OpenStreetMap ↗
        </a>
      </div>
    </div>
  );
}
