import localFont from "next/font/local";
import type { ReactNode } from "react";
import "@/app/globals.css";
import { FooterGate } from "@/components/footer-gate";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getCopy } from "@/data/intl";
import { footerFor, headerFor } from "@/lib/intl-nav";
import type { Lang } from "@/lib/intl";
import { jsonLd, organizationSchema } from "@/lib/jsonld";

// Self-hosted (OFL) so builds never depend on Google Fonts.
const jost = localFont({
  src: "../app/fonts/Jost-latin-wght.woff2",
  variable: "--font-jost",
  weight: "100 900",
  display: "swap",
});

const instrumentSans = localFont({
  src: "../app/fonts/InstrumentSans-latin-wght.woff2",
  variable: "--font-instrument",
  weight: "400 700",
  display: "swap",
});

/** The document around every page: one per language (app/(nl), app/(de), app/(en)), with the right `lang`, menu and footer. */
export function RootShell({ lang, children }: { lang: Lang; children: ReactNode }) {
  const intl = lang === "nl" ? null : lang;
  return (
    <html lang={lang} className={`${jost.variable} ${instrumentSans.variable} h-full`}>
      {/* eslint-disable-next-line @next/next/no-head-element -- this is the root layout */}
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(organizationSchema(intl ? getCopy(intl).home.meta.description : undefined)) }}
        />
        {/* Scroll reveals need JS; without it, show everything straight away. */}
        <noscript>
          <style>{".reveal{opacity:1!important;transform:none!important}"}</style>
        </noscript>
      </head>
      <body className="flex min-h-full flex-col">
        <SiteHeader config={intl ? headerFor(intl) : undefined} />
        <main className="flex-1">{children}</main>
        <FooterGate>
          <SiteFooter config={intl ? footerFor(intl) : undefined} />
        </FooterGate>
      </body>
    </html>
  );
}
