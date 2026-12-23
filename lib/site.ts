/**
 * Canonical site URL — one source for metadata, sitemap, robots and JSON-LD.
 * Hosted on Vercel; set `NEXT_PUBLIC_SITE_URL` in Vercel → Settings →
 * Environment Variables once the primary domain is chosen (.com or .nl).
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.zebranostudio.com"
).replace(/\/$/, "");

export const SITE_NAME = "Zebrano Studio";

/**
 * Module switches — which optional parts of the site are public (same
 * pattern as De Kozijnstudio). A module that is off is left out of the menu
 * and the sitemap, and its routes do not exist, so nothing half-finished is
 * published. Switch one on only when its content is real.
 */
export const MODULES = {
  /** Door configurator (/configurator) — 3D, sample range in data/configurator.ts (since 13-12-2026). */
  configurator: true,
  /** "Atelier" (/atelier) — the visitor divides the door himself; sample limits in data/atelier.ts (since 23-12-2026). */
  atelier: true,
  /** "Alle projecten" — only real projects with permission (data/projecten.ts). */
  projecten: false,
  /** "Studiojournaal" (/journaal) — articles in data/journaal.ts (since 23-12-2026). */
  journal: true,
  /** "Catalogi & downloads" — needs real PDF catalogues. */
  downloads: false,
  /** "Materialenbibliotheek" (/materialenbibliotheek) — rebuilt from the old site with a starter set (data/materialenbibliotheek.ts). */
  materialenbibliotheek: true,
  /** "Admin" (/admin) — drawing tool for our own use. In the menu without a password at the owner's request (23-12-2026); a login follows. Never show customer data or prices here until then. */
  admin: true,
} as const;

export type ModuleKey = keyof typeof MODULES;

export function isModuleOn(key?: ModuleKey): boolean {
  return key ? MODULES[key] : true;
}

/** Internal design pages are never public in production. */
export const SHOW_INTERNAL_PAGES = process.env.NODE_ENV !== "production";
