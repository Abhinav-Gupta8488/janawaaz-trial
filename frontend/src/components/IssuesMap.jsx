import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const STATUS_COLOR = {
  REPORTED: "#475569",
  ASSIGNED: "#2563eb",
  RESOLUTION_PROPOSED: "#d97706",
  POLL_OPEN: "#7c3aed",
  VERIFIED_CLOSED: "#059669",
  REOPENED: "#dc2626",
  ESCALATED: "#991b1b",
};

function makeMarkerIcon(status, upvotes) {
  const bg = STATUS_COLOR[status] || "#f97316";
  return L.divIcon({
    className: "janawaaz-pin",
    html: `<div style="
      background:${bg};
      color:#fff;
      min-width:28px;
      height:28px;
      padding:0 6px;
      border-radius:9999px;
      border:2px solid #fff;
      box-shadow:0 2px 8px rgba(15,41,66,.35);
      display:flex;
      align-items:center;
      justify-content:center;
      font-size:11px;
      font-weight:700;
      font-family:system-ui,sans-serif;
    ">${upvotes}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

export default function IssuesMap({ t, lang, clusters, onSelectCluster }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [26.8467, 80.9462],
      zoom: 11,
      scrollWheelZoom: true,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (clusters.length === 0) return;

    const bounds = [];
    clusters.forEach((c) => {
      const marker = L.marker([c.lat, c.lng], {
        icon: makeMarkerIcon(c.status, c.upvote_count),
      });
      const title = lang === "hi" ? c.title_hi : c.title_en;
      const dept = lang === "hi" ? c.department.name_hi : c.department.name_en;
      const statusLabel = t.statusLabels[c.status] || c.status;

      const wrapper = document.createElement("div");
      wrapper.style.minWidth = "180px";
      wrapper.style.fontFamily = "system-ui, sans-serif";

      const badge = document.createElement("div");
      badge.textContent = `${statusLabel} • ${dept}`;
      badge.style.fontSize = "10px";
      badge.style.fontWeight = "700";
      badge.style.color = STATUS_COLOR[c.status] || "#334155";
      badge.style.marginBottom = "4px";
      wrapper.appendChild(badge);

      const h = document.createElement("div");
      h.textContent = title;
      h.style.fontSize = "13px";
      h.style.fontWeight = "700";
      h.style.color = "#0f172a";
      h.style.marginBottom = "4px";
      wrapper.appendChild(h);

      const meta = document.createElement("div");
      meta.textContent = `${c.upvote_count} votes • ${c.report_count} ${t.reportsCount}`;
      meta.style.fontSize = "11px";
      meta.style.color = "#64748b";
      meta.style.marginBottom = "8px";
      wrapper.appendChild(meta);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = `${t.details} →`;
      btn.style.background = "#0F2942";
      btn.style.color = "#fff";
      btn.style.border = "none";
      btn.style.borderRadius = "8px";
      btn.style.padding = "5px 10px";
      btn.style.fontSize = "11px";
      btn.style.fontWeight = "600";
      btn.style.cursor = "pointer";
      btn.onclick = () => onSelectCluster(c.id);
      wrapper.appendChild(btn);

      marker.bindPopup(wrapper);
      marker.addTo(layer);
      bounds.push([c.lat, c.lng]);
    });

    if (bounds.length === 1) {
      map.setView(bounds[0], 14);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }
  }, [clusters, lang, t, onSelectCluster]);

  return (
    <div className="bg-white rounded-2xl p-3 shadow-sm border border-slate-200 space-y-2">
      <div
        ref={containerRef}
        className="w-full h-[420px] rounded-xl overflow-hidden border border-slate-200 z-0"
      />
      <div className="flex flex-wrap gap-2 text-[10px] font-semibold text-slate-600 px-1">
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-600" /> {t.statusLabels.REPORTED}
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-purple-600" /> {t.statusLabels.POLL_OPEN}
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-red-600" /> {t.statusLabels.REOPENED}
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> {t.statusLabels.VERIFIED_CLOSED}
        </span>
      </div>
    </div>
  );
}
