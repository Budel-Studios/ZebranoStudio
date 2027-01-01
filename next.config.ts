import type { NextConfig } from "next";

/**
 * Redirects from the URLs of the original Zebrano site (2025, React SPA) to
 * their Dutch equivalents. Every old URL points straight at its content
 * equivalent — no chains. `permanent: true` → 308 (treated as 301).
 * Pages that no longer exist (Shopify, materials database, downloads) go to
 * the closest real page.
 */
const redirects: Array<{ source: string; destination: string; permanent?: boolean }> = [
  { source: "/products", destination: "/" },
  { source: "/products/PivotDoor", destination: "/taatsdeuren" },
  { source: "/products/SlideDoor", destination: "/schuifdeuren" },
  { source: "/products/HingedDoors", destination: "/draaideuren" },
  { source: "/products/flushTowall", destination: "/draaideuren#wandvlak" },
  { source: "/products/wallPartition", destination: "/roomdividers" },
  { source: "/products/biosirie", destination: "/boiserie" },
  { source: "/products/material", destination: "/materialen" },
  { source: "/collection", destination: "/collecties" },
  { source: "/collections/GlassCollection", destination: "/collecties/glas" },
  { source: "/collections/glass-collection", destination: "/collecties/glas" },
  { source: "/collections/FineerCollection", destination: "/collecties/fineer" },
  { source: "/collections/ThreeDCollection", destination: "/collecties/3d" },
  { source: "/collections/AtelierCollection", destination: "/collecties/atelier" },
  { source: "/inspiration", destination: "/collecties" },
  { source: "/architects", destination: "/architecten" },
  { source: "/aboutus", destination: "/ons-verhaal" },
  { source: "/aboutus/ourStory", destination: "/ons-verhaal" },
  { source: "/aboutus/theMakers", destination: "/de-makers" },
  { source: "/aboutus/ConsciousNcrafts", destination: "/bewust-vakmanschap" },
  { source: "/aboutus/services", destination: "/service" },
  { source: "/privacy-Policy", destination: "/privacy" },
  { source: "/terms", destination: "/algemene-voorwaarden" },
  { source: "/library", destination: "/materialenbibliotheek" },
  // 01-11-2026: wandvlak is an option of the draaideur (four uitvoeringen, data/uitvoeringen.ts).
  { source: "/wandvlakke-deuren", destination: "/draaideuren#wandvlak" },
  // 23-12-2026: working names of Jim and Jesse.
  { source: "/collecties/glas/lange-greep", destination: "/collecties/glas/jim" },
  { source: "/collecties/glas/smalle-strook", destination: "/collecties/glas/jesse" },
  { source: "/search", destination: "/" },
  { source: "/projects", destination: "/" },
  { source: "/projects/:id", destination: "/" },
  { source: "/journal", destination: "/journaal" },
  { source: "/journal/:id", destination: "/journaal" },
  { source: "/downloads", destination: "/" },
  { source: "/allProduct", destination: "/" },
  { source: "/shopify", destination: "/" },
  { source: "/shopify/:id", destination: "/" },
];

/**
 * The other domains: zebranostudio.de opens the German pages, zebranostudio.nl
 * the Dutch ones. All pages live on www.zebranostudio.com, so Google sees one
 * website. Works once both domains point to this project in Vercel.
 */
const SITE = "https://www.zebranostudio.com";
const host = (value: string) => [{ type: "host" as const, value: `(?:www\\.)?${value}` }];
const domainRedirects = [
  { source: "/", has: host("zebranostudio\\.de"), destination: `${SITE}/de`, permanent: true },
  { source: "/de/:path*", has: host("zebranostudio\\.de"), destination: `${SITE}/de/:path*`, permanent: true },
  { source: "/:path*", has: host("zebranostudio\\.de"), destination: `${SITE}/de/:path*`, permanent: true },
  { source: "/:path*", has: host("zebranostudio\\.nl"), destination: `${SITE}/:path*`, permanent: true },
];

/**
 * GitHub Codespaces preview (.devcontainer): the dev server is reached via
 * <codespace>-3000.app.github.dev, so that host must be allowed for dev
 * assets and server actions. Only set inside a codespace.
 */
const codespacesHosts =
  process.env.CODESPACES === "true"
    ? [`*.${process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN || "app.github.dev"}`]
    : [];

const nextConfig: NextConfig = {
  ...(codespacesHosts.length ? { allowedDevOrigins: codespacesHosts } : {}),
  experimental: {
    // One 404 page for the whole site: there is a root layout per language (app/global-not-found.tsx).
    globalNotFound: true,
    serverActions: {
      // The request form can carry a few (client-side compressed) photos.
      bodySizeLimit: "6mb",
      ...(codespacesHosts.length ? { allowedOrigins: codespacesHosts } : {}),
    },
  },
  async redirects() {
    return [...domainRedirects, ...redirects.map((r) => ({ permanent: true, ...r }))];
  },
};

export default nextConfig;
