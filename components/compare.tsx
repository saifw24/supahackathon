import { isCrowdEstimate } from "@/lib/crowd-estimates";
import Image from "next/image";
import { venuePhoto, venueGraphic } from "@/lib/venue-photos";
import { ArrowUpRight, X } from "lucide-react";
import { venueFact } from "@/lib/venue-facts";
import { Venue } from "@/lib/types";
import {
  ACCESS_LABELS,
  crowdColor,
  crowdLabel,
  currentCrowd,
  directionsUrl,
  openingStatus,
  priceLabel,
  stayLabel,
} from "@/lib/discovery";
export default function Compare({
  venues,
  onClose,
  onRemove,
}: {
  venues: Venue[];
  onClose: () => void;
  onRemove: (id: string) => void;
}) {
  const bool = (v: boolean | null) =>
    v === null ? "Unknown" : v ? "Yes" : "No";
  const rows: [string, (v: Venue) => string][] = [
    ["Area", (v) => v.area],
    ["Type", (v) => v.category],
    ["Price", priceLabel],
    ["Access", (v) => ACCESS_LABELS[v.access]],
    ["Noise", (v) => venueFact(v, "noise") || v.noise || "Unknown"],
    ["Loud music", (v) => bool(v.loud_music)],
    ["Wi-Fi available", (v) => bool(v.wifi_available ?? v.free_wifi)],
    ["Free Wi-Fi", (v) => bool(v.free_wifi)],
    [
      "Map position",
      (v) =>
        v.coordinate_precision === "postcode"
          ? "Approximate postcode area"
          : v.latitude === null
            ? "Unconfirmed; no pin"
            : v.is_demo
              ? "Fictional"
              : "Catalog position",
    ],
    ["Laptops", (v) => venueFact(v, "laptops") || bool(v.laptops_allowed)],
    ["Stay", (v) => venueFact(v, "time_limit") || stayLabel(v)],
    [
      "Opening",
      (v) => {
        const s = openingStatus(v);
        return s === "unknown"
          ? "Unknown"
          : `${s === "open" ? "Open" : "Closed"} · regular hours`;
      },
    ],
  ];
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        className="compare-dialog dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="compare-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="compare-heading">
          <div>
            <p className="eyebrow">FIND YOUR BETTER FIT</p>
            <h2 id="compare-title">Compare places.</h2>
          </div>
          <button
            className="icon-button"
            aria-label="Close comparison"
            onClick={onClose}
          >
            <X size={22} />
          </button>
        </div>
        <p className="compare-intro">
          Compare price, facilities and access. Check entry requirements before
          visiting.
        </p>
        <div className="compare-scroll">
          <table className="compare-table">
            <thead>
              <tr>
                <th>
                  <span className="sr-only">Attribute</span>
                </th>
                {venues.map((v) => (
                  <th key={v.id}>
                    <div className="compare-image">
                      <Image
                        src={venuePhoto(v)?.src || venueGraphic(v)}
                        alt={venuePhoto(v)?.alt || "Venue illustration"}
                        fill
                        sizes="220px"
                      />
                      <button
                        aria-label={`Remove ${v.name} from comparison`}
                        onClick={() => onRemove(v.id)}
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <h3>{v.name}</h3>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([name, fn]) => (
                <tr key={name}>
                  <th>{name}</th>
                  {venues.map((v) => (
                    <td key={v.id}>{fn(v)}</td>
                  ))}
                </tr>
              ))}
              <tr>
                <th>Current crowd</th>
                {venues.map((v) => (
                  <td key={v.id}>
                    <span className="crowd-tag">
                      <i style={{ background: crowdColor(currentCrowd(v)) }} />
                      {crowdLabel(currentCrowd(v))}
                      {isCrowdEstimate(v) ? " · Estimated" : ""}
                    </span>
                    <small>
                      {isCrowdEstimate(v)
                        ? "Illustrative estimate"
                        : v.busyness_source === "visitor_report"
                          ? "Visitor report"
                          : "Current observation"}
                    </small>
                  </td>
                ))}
              </tr>
              <tr>
                <th>Source</th>
                {venues.map((v) => (
                  <td key={v.id}>
                    {v.source_url ? (
                      <a href={v.source_url} target="_blank" rel="noreferrer">
                        Independent source <ArrowUpRight size={12} />
                      </a>
                    ) : (
                      "Not yet verified"
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <th></th>
                {venues.map((v) => (
                  <td key={v.id}>
                    <a
                      className="text-button"
                      href={directionsUrl(v)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {v.is_demo ? "View approximate area" : "Directions"}
                      <ArrowUpRight size={14} />
                    </a>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <p className="photo-credit">
          Photo sources and licences are available in each venue’s details and{" "}
          <a href="/photo-credits" target="_blank" rel="noreferrer">
            photo credits
          </a>
          .
        </p>
      </section>
    </div>
  );
}
