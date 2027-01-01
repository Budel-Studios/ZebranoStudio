import type { Metadata, Viewport } from "next";
import { RootShell } from "@/components/root-shell";
import { DEFAULT_OG_IMAGE } from "@/lib/seo";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Exclusieve binnendeuren op maat | Zebrano Studio",
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Zebrano Studio maakt exclusieve deuren op maat: elk ontwerp als taatsdeur, schuifdeur, draaideur of roomdivider. Luxe, bereikbaar gemaakt. Een merk van MTB Bouw.",
  applicationName: SITE_NAME,
  openGraph: {
    siteName: SITE_NAME,
    locale: "nl_NL",
    type: "website",
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE.url] },
  robots: { index: true, follow: true },
  // Google Search Console, only when the code is set in Vercel.
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION || undefined },
};

export const viewport: Viewport = {
  themeColor: "#f2f0ea",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <RootShell lang="nl">{children}</RootShell>;
}
