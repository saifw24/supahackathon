import Image from "next/image";
import { venuePhoto, venueGraphic } from "@/lib/venue-photos";
import {
  BookOpen,
  Building2,
  Monitor,
  Bookmark,
  Clock3,
  Coffee,
  GitCompareArrows,
  Laptop,
  Volume1,
  VolumeX,
  Wifi,
} from "lucide-react";
import { venueFact } from "@/lib/venue-facts";
import { isCrowdEstimate } from "@/lib/crowd-estimates";
import { Venue } from "@/lib/types";
import {
  ACCESS_LABELS,
  crowdColor,
  crowdLabel,
  currentCrowd,
  openingStatus,
  priceLabel,
  stayLabel,
} from "@/lib/discovery";
export default function VenueCard({
  venue: v,
  selected,
  saved,
  compared,
  onSelect,
  onSave,
  onCompare,
  onHover,
  reasons = [],
  distance,
}: {
  venue: Venue;
  selected: boolean;
  saved: boolean;
  compared: boolean;
  onSelect: () => void;
  onSave: () => void;
  onCompare: () => void;
  onHover: (value: boolean) => void;
  reasons?: string[];
  distance?: number;
}) {
  const score = currentCrowd(v);
  const open = openingStatus(v);
  return (
    <article
      id={`venue-${v.id}`}
      className={`venue-card ${selected ? "card-selected" : ""}`}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
    >
      <button
        className="card-main"
        onClick={onSelect}
        aria-label={`View ${v.name}`}
      >
        <div className="venue-image">
          <Image
            src={venuePhoto(v)?.src || venueGraphic(v)}
            alt={
              venuePhoto(v)?.alt ||
              `${v.category === "Library" ? "Book" : "Coffee mug"} illustration`
            }
            fill
            sizes="(max-width: 600px) 110px, 132px"
          />
          <span className="image-type">
            {v.category === "Library" ? (
              <BookOpen size={12} />
            ) : v.category === "Coworking" ? (
              <Monitor size={12} />
            ) : v.category === "Hotel lounge" ? (
              <Building2 size={12} />
            ) : (
              <Coffee size={12} />
            )}
          </span>
        </div>
        <div className="venue-info">
          <div className="card-meta">
            {distance !== undefined && Number.isFinite(distance)
              ? `${v.coordinate_precision === "postcode" ? "≈ " : ""}${distance < 1 ? Math.round(distance * 1000) + " m" : distance.toFixed(1) + " km"} away · `
              : ""}
            {v.area}
            <span>·</span>
            {v.category}
          </div>
          <h3>{v.name}</h3>
          <div className="venue-tags">
            <span>
              {v.noise === "quiet" ? (
                <VolumeX size={13} />
              ) : (
                <Volume1 size={13} />
              )}{" "}
              {v.noise === null
                ? venueFact(v, "noise") || "Noise unknown"
                : v.noise === "moderate"
                  ? "Background buzz"
                  : v.noise.charAt(0).toUpperCase() + v.noise.slice(1)}
            </span>
            <span>{priceLabel(v)}</span>
          </div>
          <div className="venue-tags second-tags">
            <span>
              <Wifi size={13} />
              {v.free_wifi === true
                ? "Free Wi-Fi"
                : v.free_wifi === false
                  ? "No free Wi-Fi"
                  : v.wifi_available
                    ? "Wi-Fi"
                    : "Wi-Fi unknown"}
            </span>
            <span>
              <Laptop size={13} />
              {v.laptops_allowed === true
                ? v.reported
                  ? "Laptops welcome"
                  : "Laptops welcome"
                : v.laptops_allowed === false
                  ? "No laptops"
                  : venueFact(v, "laptops") || "Laptops unknown"}
            </span>
          </div>
          <div className="card-bottom">
            <span className="crowd-tag">
              <i style={{ background: crowdColor(score) }} />
              {crowdLabel(score)}
              {isCrowdEstimate(v) ? " · Estimated" : ""}
              {score !== null && v.busyness_source === "visitor_report"
                ? " · Visitor report"
                : ""}
            </span>
            <span className={`opening opening-${open}`}>
              {open === "open"
                ? "Open · regular hours"
                : open === "closed"
                  ? "Closed · regular hours"
                  : venueFact(v, "hours_as_reported")
                    ? "See reported hours"
                    : "Hours unknown"}
            </span>
          </div>
        </div>
      </button>
      <div className="card-controls">
        <button
          className={saved ? "icon-button is-saved" : "icon-button"}
          onClick={onSave}
          aria-label={`${saved ? "Unsave" : "Save"} ${v.name}`}
          title={saved ? "Unsave" : "Save"}
        >
          <Bookmark size={18} fill={saved ? "currentColor" : "none"} />
        </button>
        <button
          className={compared ? "icon-button is-compared" : "icon-button"}
          onClick={onCompare}
          aria-label={`${compared ? "Remove from compare" : "Compare"} ${v.name}`}
          title="Compare"
        >
          <GitCompareArrows size={17} />
        </button>
      </div>
      <div className="card-footnote">
        <span className={v.access === "public" ? "" : "restricted"}>
          {ACCESS_LABELS[v.access]}
        </span>
        <span>
          <Clock3 size={11} />
          {stayLabel(v)}
        </span>
      </div>
      {reasons.length > 0 && (
        <div className="match-reasons">For you: {reasons.join(" · ")}</div>
      )}
    </article>
  );
}
