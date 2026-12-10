import { isCrowdEstimate } from "@/lib/crowd-estimates";
import { useState } from "react";
import Image from "next/image";
import { venuePhoto, venueGraphic } from "@/lib/venue-photos";
import {
  ArrowUpRight,
  Bookmark,
  CalendarClock,
  Check,
  Clock3,
  ExternalLink,
  GitCompareArrows,
  Laptop,
  MapPin,
  Music2,
  ShieldCheck,
  Volume2,
  PlugZap,
  PoundSterling,
  Wifi,
  X,
} from "lucide-react";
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
export default function VenueDetail({
  venue: v,
  onClose,
  onSave,
  onCompare,
  saved,
  compared,
  onReport,
  reportsError,
  reportingConfigured,
  signedIn,
}: {
  venue: Venue;
  onClose: () => void;
  onSave: () => void;
  onCompare: () => void;
  saved: boolean;
  compared: boolean;
  onReport: (score: number, present: boolean) => Promise<boolean>;
  reportsError: string;
  reportingConfigured: boolean;
  signedIn: boolean;
}) {
  const [present, setPresent] = useState(false);
  const [sending, setSending] = useState(false);
  const [reportError, setReportError] = useState("");
  const [sent, setSent] = useState(false);
  const score = currentCrowd(v),
    open = openingStatus(v);
  const known = (val: boolean | null) =>
    val === null ? "Unknown" : val ? "Yes" : "No";
  return (
    <div className="detail-backdrop" onClick={onClose}>
      <section
        className="venue-detail dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="detail-image">
          <Image
            src={venuePhoto(v)?.src || venueGraphic(v)}
            alt={
              venuePhoto(v)?.alt ||
              `${v.category === "Library" ? "Book" : "Coffee mug"} illustration`
            }
            fill
            sizes="520px"
            priority
          />
          <button
            className="close-button"
            onClick={onClose}
            aria-label="Close venue details"
          >
            <X size={20} />
          </button>
        </div>
        {venuePhoto(v) && (
          <p className="photo-credit">
            Photo:{" "}
            <a href={venuePhoto(v)!.source} target="_blank" rel="noreferrer">
              {venuePhoto(v)!.author}
            </a>{" "}
            ·{" "}
            <a
              href={venuePhoto(v)!.license_url}
              target="_blank"
              rel="noreferrer"
            >
              {venuePhoto(v)!.license}
            </a>
            . Archive image; appearance may have changed.
          </p>
        )}
        <div className="detail-body">
          <p className="eyebrow">
            {v.area} · {v.category}
          </p>
          <h2 id="detail-title">{v.name}</h2>
          <p className="detail-address">
            <MapPin size={15} />
            {v.address}
          </p>
          {v.is_demo && <span className="detail-demo-label">Demo place</span>}
          <div className="detail-facts">
            <span>{priceLabel(v)}</span>
            <span className={`opening-${open}`}>
              {open === "unknown"
                ? "Hours unknown"
                : `${open === "open" ? "Open" : "Closed"} · regular schedule`}
            </span>
            <span className="restriction">
              <ShieldCheck size={14} />
              {ACCESS_LABELS[v.access]}
            </span>
          </div>
          <div className="detail-actions">
            <button className="primary" onClick={onSave}>
              <Bookmark size={16} fill={saved ? "currentColor" : "none"} />
              {saved ? "Saved" : "Save space"}
            </button>
            <button className="secondary" onClick={onCompare}>
              {compared ? <Check size={16} /> : <GitCompareArrows size={16} />}
              Compare
            </button>
            <a
              className="secondary"
              href={directionsUrl(v)}
              target="_blank"
              rel="noreferrer"
            >
              {v.is_demo ? "View area" : "Directions"}
              <ArrowUpRight size={16} />
            </a>
          </div>
          <section className="detail-section">
            <h3>About this place</h3>
            <p>{v.study_notes}</p>
            <small>
              {v.is_demo
                ? "Original fictional study notes"
                : v.reported
                  ? "Study notes"
                  : "Independent study notes · not Google reviews"}
            </small>
          </section>
          {v.reported && (
            <section className="detail-section reported-details">
              <h3>Practical details</h3>
              <p>Laptop rules, facilities and time to settle in.</p>
              <dl>
                {(
                  [
                    ["laptops", "Laptop policy"],
                    ["wifi", "Wi-Fi"],
                    ["sockets", "Power sockets"],
                    ["noise", "Noise"],
                    ["time_limit", "Stay"],
                    ["access", "Access"],
                    ["price_note", "Prices"],
                    ["hours_as_reported", "Hours as reported"],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field}>
                    <dt>{label}</dt>
                    <dd>{venueFact(v, field) || "Ask the venue"}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          <section className="detail-section">
            <h3>{v.reported ? "At a glance" : "Good to know"}</h3>
            <div className="fact-grid">
              {[
                [
                  <Wifi key="w" size={17} />,
                  v.free_wifi === null ? "Wi-Fi" : "Free Wi-Fi",
                  v.free_wifi === null
                    ? venueFact(v, "wifi") ||
                      (v.wifi_available ? "Available" : "Unknown")
                    : known(v.free_wifi),
                ],
                [
                  <Laptop key="l" size={17} />,
                  "Laptops allowed",
                  venueFact(v, "laptops") || known(v.laptops_allowed),
                ],
                [
                  <Volume2 key="n" size={17} />,
                  "Noise level",
                  venueFact(v, "noise") || v.noise || "Unknown",
                ],
                [
                  <Music2 key="m" size={17} />,
                  "Loud music",
                  known(v.loud_music),
                ],
                [
                  <PlugZap key="p" size={17} />,
                  "Power sockets",
                  venueFact(v, "sockets") || "Ask the venue",
                ],
                [
                  <PoundSterling key="price" size={17} />,
                  "Prices",
                  venueFact(v, "price_note") || priceLabel(v),
                ],
                [
                  <Clock3 key="c" size={17} />,
                  "Stay policy",
                  venueFact(v, "time_limit") || stayLabel(v),
                ],
                [
                  <ShieldCheck key="s" size={17} />,
                  "Access",
                  ACCESS_LABELS[v.access],
                ],
              ].map(([icon, label, value], i) => (
                <div key={i}>
                  {icon}
                  <span>
                    {label}
                    <strong>{value}</strong>
                  </span>
                </div>
              ))}
            </div>
          </section>
          {v.reported?.university && (
            <section className="detail-section reported-details">
              <h3>Library access</h3>
              <p>
                These are supplied reports, not confirmation of admission.
                Arrange access before travelling.
              </p>
              <dl>
                {(
                  [
                    ["university", "University"],
                    ["access_type", "Access type"],
                    ["public_access", "Public access"],
                    ["other_uni_students", "Other universities"],
                    ["how_to_get_in", "Before visiting"],
                    ["verification", "Source status"],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field}>
                    <dt>{label}</dt>
                    <dd>{venueFact(v, field) || "Ask the venue"}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          <section className="detail-section">
            <h3>How busy is it?</h3>
            <div className="crowd-detail">
              <i style={{ background: crowdColor(score) }} />
              <strong>
                {crowdLabel(score)}
                {isCrowdEstimate(v) ? " · Estimated" : ""}
              </strong>
            </div>
            <p>
              {score === null
                ? "No recent crowd information. Unknown does not mean quiet."
                : isCrowdEstimate(v)
                  ? "Illustrative estimate. No current visitor report is available."
                  : v.busyness_source === "visitor_report"
                    ? `Based on ${v.busyness_report_count ?? 1} recent visitor report${v.busyness_report_count === 1 ? "" : "s"}. Self-reported, not a venue occupancy measurement.`
                    : `Source: ${v.busyness_source?.replace("_", " ")}.`}
            </p>
            {score !== null && v.busyness_observed_at && (
              <small>
                {isCrowdEstimate(v) ? "Estimate refreshed" : "Updated"}{" "}
                {new Date(v.busyness_observed_at).toLocaleTimeString("en-GB", {
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: "Europe/London",
                })}{" "}
                London time · expires{" "}
                {new Date(v.busyness_expires_at!).toLocaleTimeString("en-GB", {
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: "Europe/London",
                })}
              </small>
            )}
            {!v.is_demo && (
              <div className="visitor-report-form">
                <h4>Here now? Share how busy it feels.</h4>
                <p>
                  Visitor reports last 30 minutes. Your identity and location
                  are not displayed.
                </p>
                {reportsError && (
                  <small role="status">
                    {reportsError} Existing reports expire automatically.
                  </small>
                )}
                {reportingConfigured ? (
                  <>
                    <label>
                      <input
                        type="checkbox"
                        checked={present}
                        onChange={(e) => {
                          setPresent(e.target.checked);
                          setSent(false);
                        }}
                      />{" "}
                      I’m at this venue now
                    </label>
                    <div className="report-options">
                      {(
                        [
                          [20, "Not too busy"],
                          [50, "A little busy"],
                          [85, "Busy"],
                        ] as const
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          className="secondary"
                          disabled={!present || sending || sent}
                          onClick={async () => {
                            setSending(true);
                            setReportError("");
                            try {
                              const submitted = await onReport(value, present);
                              setSent(submitted);
                            } catch (e) {
                              setReportError(
                                e instanceof Error
                                  ? e.message
                                  : "Your report could not be sent.",
                              );
                            } finally {
                              setSending(false);
                            }
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    {!signedIn && (
                      <small>
                        Sign in to submit. Browsing and preferences stay
                        available without an account.
                      </small>
                    )}
                    {sent && <p role="status">Report shared. Thank you.</p>}
                    {reportError && <p role="alert">{reportError}</p>}
                  </>
                ) : (
                  <small>Visitor reporting is coming soon.</small>
                )}
                {v.reported?.university === "UCL" && (
                  <a
                    href="https://www.ucl.ac.uk/library/using-library/libraries-and-study-spaces/available-study-spaces"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Check official UCL seat availability{" "}
                    <ExternalLink size={13} />
                  </a>
                )}
              </div>
            )}
          </section>
          <section className="detail-section">
            <h3>
              <CalendarClock size={17} /> Opening hours
            </h3>
            {v.opening_intervals?.length ? (
              <>
                <div className="hours-list">
                  {[1, 2, 3, 4, 5, 6, 0].map((day) => {
                    const hours = v.opening_intervals?.filter(
                      (h) => h.day === day,
                    );
                    return (
                      <div key={day}>
                        <span>
                          {
                            [
                              "Sunday",
                              "Monday",
                              "Tuesday",
                              "Wednesday",
                              "Thursday",
                              "Friday",
                              "Saturday",
                            ][day]
                          }
                        </span>
                        <span>
                          {v.opening_days_known &&
                          !v.opening_days_known.includes(day)
                            ? "Not recorded"
                            : hours?.length
                              ? hours
                                  .map(
                                    (h) =>
                                      `${h.opens.padStart(5, "0")}–${h.closes.padStart(5, "0")}`,
                                  )
                                  .join(", ")
                              : "Closed"}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <small>
                  Regular schedule in Europe/London. Special hours may differ;
                  check before travelling.
                </small>
              </>
            ) : (
              <p>
                {venueFact(v, "hours_as_reported") ||
                  "Opening hours haven’t been recorded. Check directly before visiting."}
              </p>
            )}
          </section>
          <section className="detail-section source-section">
            <h3>Sources & details</h3>
            {isCrowdEstimate(v) && (
              <p>
                Crowd estimates are simulated visual values, not measured
                occupancy or a prediction from historical data. They refresh
                every 15 minutes. Recent visitor reports take priority when
                available.
              </p>
            )}
            <p>
              {v.is_demo
                ? "Fictional dataset. No real venue policies or reviews are claimed."
                : v.verified_at
                  ? `Attributes last checked ${new Date(v.verified_at).toLocaleDateString("en-GB")}. Policies may change.`
                  : "This venue has not yet been verified."}
            </p>
            {v.official_source && (
              <p>
                Selected details checked on the{" "}
                <a href={v.official_source} target="_blank" rel="noreferrer">
                  venue’s official website
                </a>{" "}
                on {v.official_checked_at}. Other details come from the supplied
                guide and may need confirming.
              </p>
            )}
            {v.reported && (
              <p>
                These supplied reports have not been independently verified.
                Source date: {v.reported.source_date || "not supplied"}.{" "}
                {v.reported.verification}. Other policies and trading status may
                differ.
              </p>
            )}
            {v.coordinate_precision === "postcode" && (
              <p className="coordinate-note">
                The map pin is the postcode area, not the venue entrance.
              </p>
            )}
            {v.coordinate_precision === "unknown" && (
              <p className="coordinate-note">
                Location needs confirming. No map pin has been invented.
              </p>
            )}
            {v.recommendation_block && (
              <p className="coordinate-note">
                Not automatically recommended: {v.recommendation_block}
              </p>
            )}
            {(v.source_urls ?? (v.source_url ? [v.source_url] : [])).map(
              (url, index) => (
                <a
                  className="source-link"
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {v.reported
                    ? `Guide source ${index + 1}`
                    : "Independent source"}{" "}
                  <ExternalLink size={13} />
                </a>
              ),
            )}
            <p className="review-fallback">
              Google reviews aren’t connected. The notes above come from the
              listed sources, not Google reviews.
            </p>
            {!v.is_demo && (
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.name + " " + v.address)}${v.google_place_id ? "&query_place_id=" + encodeURIComponent(v.google_place_id) : ""}`}
                target="_blank"
                rel="noreferrer"
              >
                Check on Google Maps <ArrowUpRight size={14} />
              </a>
            )}
          </section>
        </div>
      </section>
    </div>
  );
}
