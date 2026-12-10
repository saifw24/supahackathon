import Link from "next/link";
import photos from "@/data/venue-photos.json";
export default function PhotoCredits() {
  return (
    <main
      style={{
        maxWidth: 760,
        margin: "50px auto",
        padding: "0 24px",
        lineHeight: 1.8,
      }}
    >
      <Link href="/">← Back to Nook</Link>
      <h1>Photo credits</h1>
      <p>
        Venue photographs are reproduced under the licences below. Photos may be
        older than the current guide; interiors and trading status can change.
        Images are resized and cropped for display. Venues without an available
        licensed photo use a simple venue illustration.
      </p>
      {Object.entries(photos).map(([name, p]) => (
        <section
          key={name}
          style={{ padding: "20px 0", borderBottom: "1px solid #e5dcd2" }}
        >
          <h2>{name}</h2>
          <p>
            <a href={p.source}>{p.author} · original photo</a>
            <br />
            <a href={p.license_url}>{p.license}</a>
          </p>
        </section>
      ))}
    </main>
  );
}
