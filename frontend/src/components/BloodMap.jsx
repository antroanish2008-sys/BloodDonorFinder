import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { formatRelativeFreshness } from "../api";

export default function BloodMap({ results = [], donors = [] }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current).setView([12.9716, 77.5946], 6);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();
    const bounds = [];

    (results || []).forEach((bank) => {
      if (!bank.latitude || !bank.longitude) return;
      const color = bank.available ? "#e11d48" : "#64748b";
      const marker = L.circleMarker([bank.latitude, bank.longitude], {
        radius: 10,
        color: "#ffffff",
        weight: 2,
        fillColor: color,
        fillOpacity: 0.92,
      });

      const directionsUrl = `https://www.openstreetmap.org/?mlat=${bank.latitude}&mlon=${bank.longitude}#map=16/${bank.latitude}/${bank.longitude}`;
      const popupHtml = `
        <div style="min-width:210px;font-family:Inter,sans-serif;font-size:13px;color:#0f172a;">
          <div style="font-weight:700;margin-bottom:4px;">${bank.name}</div>
          <div style="color:#475569;margin-bottom:6px;">${bank.address}, ${bank.city}</div>
          <div style="margin-bottom:4px;">
            <strong>${bank.blood_group}:</strong> ${bank.units} unit(s)
          </div>
          <div style="color:#64748b;font-size:11px;margin-bottom:6px;">
            ${formatRelativeFreshness(bank.updated_at)} &bull; ${bank.source}
          </div>
          <a href="${directionsUrl}" target="_blank" rel="noreferrer" style="color:#e11d48;font-weight:600;">
            View on OpenStreetMap &rarr;
          </a>
        </div>
      `;
      marker.bindPopup(popupHtml);
      marker.addTo(layerGroup);
      bounds.push([bank.latitude, bank.longitude]);
    });

    (donors || []).forEach((donor) => {
      if (!donor.approx_latitude || !donor.approx_longitude) return;
      const zone = L.circle([donor.approx_latitude, donor.approx_longitude], {
        radius: 900,
        color: "#14b8a6",
        weight: 1.5,
        fillColor: "#2dd4bf",
        fillOpacity: 0.22,
      });
      zone.bindPopup(`
        <div style="min-width:190px;font-family:Inter,sans-serif;font-size:12px;color:#0f172a;">
          <div style="font-weight:700;">${donor.display_name} (${donor.blood_group})</div>
          <div>Approx. Area: ${donor.area}, ${donor.city}</div>
          <div>AI Match Score: <strong>${donor.match_score || 85}%</strong></div>
          <div style="color:#0f766e;margin-top:4px;">Exact location hidden for donor privacy</div>
        </div>
      `);
      zone.addTo(layerGroup);
      bounds.push([donor.approx_latitude, donor.approx_longitude]);
    });

    if (bounds.length === 1) {
      map.setView(bounds[0], 13);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36] });
    }
  }, [results, donors]);

  return (
    <div>
      <div ref={containerRef} style={{ height: "350px", width: "100%" }} aria-label="Interactive donor and blood bank map" />
      <p className="text-xs text-slate-400 mt-2">
        Red pins show sample blood banks; teal circles indicate approximate donor zones (exact addresses remain private).
      </p>
    </div>
  );
}
