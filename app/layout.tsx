import type { Metadata } from "next";
import "./globals.css";
import { GeistSans } from "geist/font/sans";
export const metadata: Metadata = {
  title: "Nook — Find your place to focus in London",
  description:
    "Discover London cafés, libraries and workspaces. Find nearby places, compare facilities, save your preferences and share recent visitor busyness reports.",
  openGraph: {
    title: "Nook — Find your place to focus",
    description:
      "A calmer way to find cafés, libraries and workspaces in London. Personal recommendations, nearby places and recent visitor reports.",
    siteName: "Nook",
    type: "website",
    locale: "en_GB",
  },
  twitter: {
    card: "summary",
    title: "Nook — Find your place to focus",
    description: "Find your next study spot or remote-work corner in London.",
  },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={GeistSans.variable}>
      <body>{children}</body>
    </html>
  );
}
