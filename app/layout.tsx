import type { Metadata } from "next";
import "./globals.css";
import { GeistSans } from "geist/font/sans";
export const metadata: Metadata = {
  title: "nook. — A little space to do your thing",
  description:
    "Find your next study spot or remote-work corner in London. An honest, curated guide to a more focused day.",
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
