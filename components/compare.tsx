import Image from "next/image";
import { ArrowUpRight, X } from "lucide-react";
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
    ["Noise", (v) => v.noise ?? "Unknown"],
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
    ["Laptops", (v) => bool(v.laptops_allowed)],
    ["Stay", stayLabel],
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
          {venues.some((v) => v.is_demo)
            ? "Fictional spaces for preview. Simulated values are never live."
            : "Compare price, facilities and access. Check entry requirements before visiting."}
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
                        src={`/space-${v.image_variant}.svg`}
                        alt="Interior illustration"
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
                    </span>
                    <small>
                      {v.busyness_source === "demo"
                        ? "Simulated"
                        : (v.busyness_source ?? "No current observation")}
                    </small>
                  </td>
                ))}
              </tr>
              <tr>
                <th>Source</th>
                {venues.map((v) => (
                  <td key={v.id}>
                    {v.is_demo ? (
                      "Fictional demo"
                    ) : v.source_url ? (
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
      </section>
    </div>
  );
}
