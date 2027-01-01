import type { Finish } from "@/data/glasdeuren";
import type { QA } from "@/data/service";
import type { LegalDoc } from "@/data/privacy";
import type { UitvoeringSlug } from "@/data/uitvoeringen";

export type Meta = { title: string; description: string };
export type TextBlock = { label: string; title: string; text: string };

export type DoorCopy = {
  /** Singular and plural, e.g. "Pivottür" / "Pivottüren". */
  label: string;
  plural: string;
  /** "Anfrage" button and prefilled message, mid-sentence: "als Pivottür". */
  as: string;
  motion: string;
  h1: string;
  intro: string;
  meta: Meta;
  alt: string;
  blocks: [TextBlock, TextBlock, TextBlock, TextBlock];
  option?: TextBlock & { points: string[]; alt: string };
};

export type DesignCopy = { tagline: string; description: string; glass: string; layout: string; grip?: string; caption?: string };

/** Every text of the German and English pages. */
export type IntlCopy = {
  ogLocale: string;
  nav: { doors: string; collections: string; trade: string; faq: string; doorsIntro: string; collectionsIntro: string };
  ui: {
    request: string; requestFor: string; configure: string; dutchOnly: string; orCall: string; call: string; viewCollections: string; allCollections: string;
    menu: string; close: string; openMenu: string; closeMenu: string; mainMenu: string; toHome: string; home: string; breadcrumb: string;
    visit: string; tradeName: string; country: string; languages: string; service: string; terms: string;
    otherDesigns: string; otherCollections: string; next: string; design: string;
  };
  footerLine: string;
  cta: { eyebrow: string; title: string; text: string };
  home: {
    meta: Meta; eyebrow: string; h1: [string, string, string]; intro: string; heroAlt: string;
    facts: Array<[string, string]>;
    doors: { eyebrow: string; title: [string, string]; text: string };
    why: { eyebrow: string; title: string; text: string; reasons: Array<[string, string]> };
    steps: { eyebrow: string; title: string; text: string; items: Array<[string, string]> };
    collections: { eyebrow: string; title: string };
    story: { eyebrow: string; title: string; text: string[]; alts: [string, string] };
    family: string;
  };
  doors: Record<UitvoeringSlug, DoorCopy>;
  doorPage: { type: string; designs: string; designsTitle: string; designsText: string; others: string; othersTitle: string; flush: string };
  collections: {
    meta: Meta; eyebrow: string; h1: string; intro: string;
    items: Record<"glas" | "staal" | "fineer" | "3d" | "atelier", { name: string; tagline: string; text: string; alt: string }>;
  };
  collectionPages: Record<"glas" | "staal", { meta: Meta; intro: string }>;
  designs: { glas: Record<string, DesignCopy>; staal: Record<string, DesignCopy> };
  designPage: {
    metaTitle: { glas: string; staal: string }; metaTail: string; shownAs: string; glass: string; layout: string; finish: string; grip: string; size: string; sizeValue: string;
    available: string; chooseType: string; allFour: string;
  };
  finishes: Record<Finish, string>;
  trade: { meta: Meta; h1: string; eyebrow: string; intro: string; split: { title: string; text: string }; benefits: Array<[string, string]>; cta: string; alt: string };
  faq: { meta: Meta; h1: string; intro: string; items: QA[] };
  contact: { meta: Meta; label: string; h1: string; intro: string; phone: string; formTitle: string };
  form: FormCopy;
  thanks: { title: string; text: string; back: string };
  legal: { eyebrow: string; updated: string; updatedOn: string; concept: string; contents: string; draft: string };
  notFound: { text: string };
  /** Confirmation mail after a request; {x} is the phone number. */
  mail: { subject: string; title: string; hello: string; thanks: string; sent: string; questions: string; bye: string; brand: string };
  privacy: LegalDoc & { meta: Meta };
  imprint: LegalDoc & { meta: Meta };
};

/** Texts of the request form; the Dutch ones are in components/aanvraag-form.tsx. */
export type FormCopy = {
  iAm: string; types: Record<string, string>; reason: string; reasons: Record<string, string>;
  which: string; whichHint: string; whichNote: string; products: Record<string, string>;
  optional: string; name: string; company: string; city: string; email: string; phone: string; message: string; placeholder: string;
  files: string; filesHint: string; filesChosen: string; consent: [string, string, string]; send: string; sending: string;
  /** Message per field, shown when that field is not valid. */
  errors: Record<string, string>;
  tooLarge: string; failed: string; notConnected: string;
  /** Prefilled message: interest in {x}. */
  interest: string;
};
