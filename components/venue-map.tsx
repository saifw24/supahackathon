"use client";
import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker, GeoJSONSource } from "maplibre-gl";
import { isCrowdEstimate } from "@/lib/crowd-estimates";
import { Layers2, LocateFixed, Minus, Plus } from "lucide-react";
import type { Bounds, Venue } from "@/lib/types";
import {
  crowdColor,
  currentCrowd,
  hasCoordinates,
  type UserLocation,
} from "@/lib/discovery";
import "maplibre-gl/dist/maplibre-gl.css";
interface Props {
  venues: Venue[];
  origin: UserLocation | null;
  onLocation: (location: UserLocation) => void;
  onLocationError: (message: string) => void;
  selected: string | null;
  hovered: string | null;
  onSelect: (id: string) => void;
  onBounds: (b: Bounds) => void;
  heat: boolean;
  onHeat: (v: boolean) => void;
}
export default function VenueMap({
  venues,
  origin,
  onLocation,
  onLocationError,
  selected,
  hovered,
  onSelect,
  onBounds,
  heat,
  onHeat,
}: Props) {
  const container = useRef<HTMLDivElement>(null),
    map = useRef<MapLibreMap | null>(null);
  const markers = useRef<{ marker: Marker; venue: Venue }[]>([]);
  const latest = useRef({ onBounds, onSelect, venues, selected, hovered });
  const fitted = useRef(false);
  const userMarker = useRef<Marker | null>(null);
  const [locating, setLocating] = useState(false);
  const [ready, setReady] = useState(0),
    [error, setError] = useState(false);
  useEffect(() => {
    latest.current = { onBounds, onSelect, venues, selected, hovered };
  }, [onBounds, onSelect, venues, selected, hovered]);
  useEffect(() => {
    let active = true;
    void import("maplibre-gl").then((L) => {
      if (!active || !container.current) return;
      try {
        L.setWorkerUrl("/maplibre-worker.mjs");
        const instance = new L.Map({
          container: container.current,
          style:
            process.env.NEXT_PUBLIC_MAP_STYLE_URL || "/nook-map-style.json",
          center: [-0.127, 51.518],
          zoom: 11.3,
          minZoom: 9,
          maxZoom: 18,
          attributionControl: false,
          dragRotate: false,
          pitchWithRotate: false,
          canvasContextAttributes: { preserveDrawingBuffer: true },
        });
        instance.addControl(
          new L.AttributionControl({
            compact: false,
            customAttribution:
              '<a href="/map-notices.html" target="_blank" rel="noopener">Map credits</a>',
          }),
          "bottom-right",
        );
        map.current = instance;
        setReady((value) => value + 1);
        const report = () => {
          const b = instance.getBounds();
          latest.current.onBounds({
            west: b.getWest(),
            south: b.getSouth(),
            east: b.getEast(),
            north: b.getNorth(),
          });
        };
        instance.on("moveend", report);
        instance.on("load", () => {
          if (!active) return;
          instance.addSource("nook-crowd", {
            type: "geojson",
            data: { type: "FeatureCollection", features: [] },
          });
          instance.addLayer({
            id: "nook-crowd-heat",
            type: "heatmap",
            source: "nook-crowd",
            paint: {
              "heatmap-weight": [
                "interpolate",
                ["linear"],
                ["get", "score"],
                0,
                0.08,
                100,
                1,
              ],
              "heatmap-intensity": 0.7,
              "heatmap-radius": [
                "interpolate",
                ["linear"],
                ["zoom"],
                9,
                15,
                13,
                35,
                17,
                65,
              ],
              "heatmap-opacity": 0.5,
              "heatmap-color": [
                "interpolate",
                ["linear"],
                ["heatmap-density"],
                0,
                "rgba(87,150,108,0)",
                0.2,
                "rgba(87,150,108,.22)",
                0.45,
                "rgba(214,160,74,.4)",
                0.75,
                "rgba(199,86,76,.55)",
                1,
                "rgba(199,86,76,.65)",
              ],
            },
          });
          setReady((value) => value + 1);
          report();
        });
        instance.on("error", () => {
          if (active) setError(true);
        });
        const observer = new ResizeObserver(() => instance.resize());
        observer.observe(container.current);
        instance.on("remove", () => observer.disconnect());
      } catch {
        if (active) setError(true);
      }
    });
    return () => {
      active = false;
      markers.current.forEach((m) => m.marker.remove());
      markers.current = [];
      userMarker.current?.remove();
      map.current?.remove();
      map.current = null;
    };
  }, []);
  useEffect(() => {
    if (!map.current) return;
    let active = true;
    void import("maplibre-gl").then((L) => {
      if (!active || !map.current) return;
      const instance = map.current;
      markers.current.forEach((m) => m.marker.remove());
      markers.current = [];
      venues.filter(hasCoordinates).forEach((v) => {
        const button = document.createElement("button");
        button.className = "nook-marker";
        button.type = "button";
        button.classList.toggle(
          "marker-selected",
          v.id === latest.current.selected || v.id === latest.current.hovered,
        );
        button.title = `${v.name}${isCrowdEstimate(v) ? " · Estimated crowd level" : ""}`;
        button.setAttribute("aria-label", `View ${v.name} on map`);
        button.style.setProperty("--pin-color", crowdColor(currentCrowd(v)));
        button.dataset.venueId = v.id;
        const dot = document.createElement("span");
        dot.className = "marker-dot";
        const colors: Record<string, string> = {
          Café: "#B7654E",
          Library: "#678678",
          Coworking: "#7585A0",
          "Hotel lounge": "#AE8B55",
        };
        button.style.setProperty(
          "--category-color",
          colors[v.category] || "#958578",
        );
        const paths: Record<string, string> = {
          Café: '<path d="M18 8h1a4 4 0 0 1 0 8h-1M3 8h15v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4ZM6 1v3M10 1v3M14 1v3"/>',
          Library:
            '<path d="M12 7v14M3 3h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5v17h-5a4 4 0 0 0-4 1 4 4 0 0 0-4-1H3Z"/>',
          Coworking:
            '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
          "Hotel lounge":
            '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M8 10h.01M16 10h.01M12 10h.01M8 14h.01M16 14h.01M12 14h.01"/>',
        };
        const icon = document.createElement("span");
        icon.className = "marker-icon";
        icon.setAttribute("aria-hidden", "true");
        icon.innerHTML = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[v.category] || paths["Café"]}</svg>`;
        button.append(icon, dot);
        button.addEventListener("click", () => latest.current.onSelect(v.id));
        const marker = new L.Marker({ element: button })
          .setLngLat([v.longitude, v.latitude])
          .addTo(instance);
        markers.current.push({ marker, venue: v });
      });
      if (!fitted.current && markers.current.length) {
        const points = venues.filter(hasCoordinates);
        const b = new L.LngLatBounds();
        points.forEach((v) => b.extend([v.longitude, v.latitude]));
        instance.fitBounds(b, {
          padding: { top: 85, bottom: 100, left: 55, right: 55 },
          maxZoom: 13,
          duration: 0,
        });
        fitted.current = true;
      }
      const source = instance.getSource("nook-crowd") as
        GeoJSONSource | undefined;
      if (source)
        source.setData({
          type: "FeatureCollection",
          features: venues
            .filter(hasCoordinates)
            .filter((v) => currentCrowd(v) !== null)
            .map((v) => ({
              type: "Feature",
              geometry: {
                type: "Point",
                coordinates: [v.longitude, v.latitude],
              },
              properties: { score: currentCrowd(v) },
            })),
        });
      if (instance.getLayer("nook-crowd-heat"))
        instance.setLayoutProperty(
          "nook-crowd-heat",
          "visibility",
          heat ? "visible" : "none",
        );
    });
    return () => {
      active = false;
    };
  }, [venues, ready, heat]);
  useEffect(() => {
    markers.current.forEach(({ marker, venue }) =>
      marker
        .getElement()
        .classList.toggle(
          "marker-selected",
          venue.id === selected || venue.id === hovered,
        ),
    );
  }, [selected, hovered, venues, ready]);
  useEffect(() => {
    if (!origin || !map.current) return;
    let active = true;
    void import("maplibre-gl").then((L) => {
      if (!active || !map.current) return;
      userMarker.current?.remove();
      const dot = document.createElement("div");
      dot.className = "user-location-dot";
      dot.setAttribute("role", "img");
      dot.setAttribute("aria-label", "Your current location");
      userMarker.current = new L.Marker({ element: dot })
        .setLngLat([origin.longitude, origin.latitude])
        .addTo(map.current);
      fitted.current = true;
      map.current.flyTo({
        center: [origin.longitude, origin.latitude],
        zoom: 14.2,
        duration: 800,
      });
    });
    return () => {
      active = false;
    };
  }, [origin, ready]);
  function locate() {
    if (!navigator.geolocation) {
      onLocationError(
        "This browser cannot share your location. Search an area instead.",
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        onLocation({
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: coords.accuracy,
        });
      },
      (error) => {
        setLocating(false);
        onLocationError(
          error.code === 1
            ? "Location access was denied. Allow location in your browser settings, then try again."
            : "Your location couldn’t be found. Try again or search an area.",
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    );
  }
  return (
    <div className="map-shell">
      <div
        ref={container}
        className="map-canvas"
        aria-label="Minimal interactive map of London venues"
      />
      <div className="map-top">
        <div className="map-mode">
          <button
            className={!heat ? "active" : ""}
            aria-pressed={!heat}
            onClick={() => onHeat(false)}
          >
            <LocateFixed size={15} /> Places
          </button>
          <button
            className={heat ? "active" : ""}
            aria-pressed={heat}
            onClick={() => onHeat(true)}
          >
            <Layers2 size={15} /> Busyness
          </button>
        </div>
        <span className="map-area">
          {locating ? "Finding you…" : origin ? "Around you" : "London"}
        </span>
      </div>
      {error && (
        <div className="tile-warning">
          Some map detail is unavailable. Venue positions may still be visible;
          the list remains available.
        </div>
      )}
      <div className="map-tools">
        <button
          aria-label="Use my location"
          title="Use my location · nearest first"
          disabled={locating}
          onClick={locate}
        >
          <LocateFixed size={18} />
        </button>
        <div>
          <button aria-label="Zoom in" onClick={() => map.current?.zoomIn()}>
            <Plus size={19} />
          </button>
          <button aria-label="Zoom out" onClick={() => map.current?.zoomOut()}>
            <Minus size={19} />
          </button>
        </div>
      </div>
      <div className="map-legend">
        <div className="legend-title">Venue busyness</div>
        <div className="legend-items">
          {[
            ["#57966C", "Low"],
            ["#D6A04A", "Medium"],
            ["#C7564C", "High"],
            ["#A9A6A0", "Unknown"],
          ].map(([color, label]) => (
            <span key={label}>
              <i style={{ background: color }} />
              {label}
            </span>
          ))}
        </div>
        {heat && (
          <small>
            {
              venues.filter(
                (v) => currentCrowd(v) !== null && !isCrowdEstimate(v),
              ).length
            }{" "}
            recent reports · {venues.filter(isCrowdEstimate).length} estimates.
            Estimates are illustrative, not measured occupancy.
          </small>
        )}
      </div>
    </div>
  );
}
