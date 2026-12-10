import photos from "../data/venue-photos.json";
import type { Venue } from "./types";
export interface VenuePhoto {
  src: string;
  alt: string;
  author: string;
  license: string;
  license_url: string;
  source: string;
  historical: boolean;
}
export function venuePhoto(venue: Venue): VenuePhoto | undefined {
  return (photos as Record<string, VenuePhoto>)[venue.name];
}

export function venueGraphic(v: Venue) {
  return v.category === "Library"
    ? "/venue-library.svg"
    : v.category === "Café" ||
        /caf[eé]/i.test(`${v.reported?.category ?? ""} ${v.name}`)
      ? "/venue-cafe.svg"
      : "/venue-space.svg";
}
