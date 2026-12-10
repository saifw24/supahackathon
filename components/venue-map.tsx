"use client";
import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker, GeoJSONSource } from "maplibre-gl";
import { Layers2, LocateFixed, Minus, Plus } from "lucide-react";
import type { Bounds, Venue } from "@/lib/types";
import { crowdColor, currentCrowd, hasCoordinates } from "@/lib/discovery";
import "maplibre-gl/dist/maplibre-gl.css";
interface Props {
  venues: Venue[];
  selected: string | null;
  hovered: string | null;
  onSelect: (id: string) => void;
  onBounds: (b: Bounds) => void;
  heat: boolean;
  onHeat: (v: boolean) => void;
  simulated: boolean;
}
export default function VenueMap({
  venues,
  selected,
  hovered,
  onSelect,
  onBounds,
  heat,
  onHeat,
  simulated,
}: Props) {
  const container = useRef<HTMLDivElement>(null),
    map = useRef<MapLibreMap | null>(null);
  const markers = useRef<{ marker: Marker; venue: Venue }[]>([]);
  const latest = useRef({ onBounds, onSelect, venues, selected, hovered });
  const fitted = useRef(false);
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
        button.title = v.name;
        button.setAttribute("aria-label", `View ${v.name} on map`);
        button.style.setProperty("--pin-color", crowdColor(currentCrowd(v)));
        button.dataset.venueId = v.id;
        const dot = document.createElement("span");
        dot.className = "marker-dot";
        button.append(dot);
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
  function recenter() {
    if (!map.current) return;
    const points = latest.current.venues.filter(hasCoordinates);
    if (!points.length) {
      map.current.flyTo({ center: [-0.127, 51.518], zoom: 11.3 });
      return;
    }
    const lngs = points.map((v) => v.longitude),
      lats = points.map((v) => v.latitude);
    map.current.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      {
        padding: { top: 85, bottom: 100, left: 55, right: 55 },
        maxZoom: 13,
        duration: 450,
      },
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
        <span className="map-area">London</span>
      </div>
      {error && (
        <div className="tile-warning">
          Some map detail is unavailable. Venue positions may still be visible;
          the list remains available.
        </div>
      )}
      <div className="map-tools">
        <button aria-label="Recenter map" onClick={recenter}>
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
        <div className="legend-title">
          {simulated ? "Busyness · Demo" : "Venue busyness"}
        </div>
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
            {venues.filter((v) => currentCrowd(v) !== null).length} current
            observations · Relative venue busyness, not street population.
          </small>
        )}
      </div>
    </div>
  );
}
