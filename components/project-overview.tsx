import Link from "next/link";
import {
  BookOpen,
  Coffee,
  MapPin,
  SlidersHorizontal,
  Users,
} from "lucide-react";
export default function ProjectOverview() {
  return (
    <section
      id="about-nook"
      className="project-overview"
      aria-labelledby="about-nook-title"
    >
      <div className="overview-intro">
        <p className="eyebrow">ABOUT NOOK</p>
        <h2 id="about-nook-title">Find your place to focus.</h2>
        <p>
          Nook helps students and remote workers find a study or work spot in
          London. Explore cafés, public and university libraries, and workspaces
          on a calm map, then choose a place that fits your day.
        </p>
      </div>
      <div className="overview-features">
        <article>
          <MapPin size={21} />
          <h3>See what’s nearby</h3>
          <p>
            Use your location to zoom into the neighbourhood and see venues
            nearest first. Search by place, area or what you need.
          </p>
        </article>
        <article>
          <SlidersHorizontal size={21} />
          <h3>Make it yours</h3>
          <p>
            Choose your atmosphere, budget and favourite spaces. Preferences
            save in your browser immediately; optional sign-in carries them
            across devices.
          </p>
        </article>
        <article>
          <BookOpen size={21} />
          <h3>Choose with confidence</h3>
          <p>
            Compare up to three places, check laptop rules, Wi-Fi, access and
            reported hours, and save a shortlist. University recommendations
            respect your institution.
          </p>
        </article>
        <article>
          <Users size={21} />
          <h3>Share the view from your table</h3>
          <p>
            Signed-in visitors can report how busy a venue feels. Reports are
            clearly labelled, expire after 30 minutes and never reveal the
            visitor’s identity.
          </p>
        </article>
      </div>
      <div className="overview-footer">
        <span>
          <Coffee size={16} /> Built for finding a little focus in London.
        </span>
        <p>
          Venue details may change. Some map positions are approximate. Crowd
          levels are visitor reports, not official occupancy measurements. Check
          venue access and current policies before travelling.{" "}
          <Link href="/photo-credits">Photo credits</Link>
        </p>
        <a href="#">Back to the map ↑</a>
      </div>
    </section>
  );
}
