import type { Metadata } from "next";
import Link from "next/link";
import { NotFoundView } from "@/components/not-found-view";
import { RootShell } from "@/components/root-shell";
import { button } from "@/components/ui/button";
import { getCopy } from "@/data/intl";
import { INTL_LANGS, intlPath } from "@/lib/intl";
import { cn } from "@/lib/utils";

/** 404 for addresses that match no page; Dutch, with a line in German and English, because this page does not know the address. */
export const metadata: Metadata = {
  title: "Pagina niet gevonden (404) | Zebrano Studio",
  robots: { index: false, follow: true },
};

export default function GlobalNotFound() {
  return (
    <RootShell lang="nl">
      <NotFoundView />
      <ul className="mx-auto grid max-w-3xl gap-10 px-4 pb-24 sm:grid-cols-2">
        {INTL_LANGS.map((lang) => {
          const t = getCopy(lang);
          return (
            <li key={lang} lang={lang} className="border-t pt-6 text-sm leading-relaxed text-muted-foreground">
              <p>{t.notFound.text}</p>
              <Link href={intlPath(lang, "home")} className={cn(button({ variant: "text" }), "mt-4")}>
                {t.thanks.back}
              </Link>
            </li>
          );
        })}
      </ul>
    </RootShell>
  );
}
