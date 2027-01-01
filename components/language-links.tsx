"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LANG_NAMES, languageRows, type Lang } from "@/lib/intl";

const LANGS: Lang[] = ["nl", "de", "en"];

/** Language links in the footer: to the same page in the other language, or its homepage when there is none. */
export function LanguageLinks({ label }: { label: string }) {
  const pathname = usePathname();
  const row = languageRows.find((r) => LANGS.some((l) => r[l] === pathname));
  const current: Lang = /^\/(de|en)(\/|$)/.test(pathname) ? (pathname.slice(1, 3) as Lang) : "nl";
  return (
    <nav aria-label={label}>
      <ul className="flex gap-6">
        {LANGS.map((l) => (
          <li key={l}>
            <Link
              href={row?.[l] ?? (l === "nl" ? "/" : `/${l}`)}
              hrefLang={l}
              lang={l}
              aria-current={l === current ? "true" : undefined}
              className="link-line"
              data-active={l === current}
            >
              {LANG_NAMES[l]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
