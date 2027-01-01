import { de } from "@/data/intl/de";
import { en } from "@/data/intl/en";
import type { IntlCopy } from "@/data/intl/types";
import type { IntlLang } from "@/lib/intl";

export const getCopy = (lang: IntlLang): IntlCopy => (lang === "de" ? de : en);

/** Fills the {x} in a text. */
export const fill = (text: string, x: string) => text.replaceAll("{x}", x);
