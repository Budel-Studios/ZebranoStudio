"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, type ComponentProps } from "react";
import { AanvraagForm } from "@/components/aanvraag-form";
import type { FormCopy } from "@/data/intl/types";

type FormProps = ComponentProps<typeof AanvraagForm>;
type Props = {
  form: FormProps & { copy: FormCopy };
  /** Names for the prefilled message: per design ("glas-bo"), per door type and for the flush door. */
  subjects: Record<string, string>;
  /** "als Pivottür", per door type. */
  as: Record<string, string>;
};

/**
 * The request form on a static page: what was chosen comes from the address
 * (?design=glas-bo&type=taatsdeur, ?option=flush, ?client=business) in the browser.
 */
export function IntlRequestForm(props: Props) {
  return (
    <Suspense fallback={<AanvraagForm {...props.form} />}>
      <Prefilled {...props} />
    </Suspense>
  );
}

function Prefilled({ subjects, as, form }: Props) {
  const q = useSearchParams();
  const design = subjects[q.get("design") ?? ""];
  const type = q.get("type") ?? "";
  const known = Object.hasOwn(as, type);
  const subject = design ? `${design}${known ? ` ${as[type]}` : ""}` : q.get("option") === "flush" ? subjects.flush : known ? subjects[type] : undefined;
  return (
    <AanvraagForm
      {...form}
      initialType={q.get("client") === "business" ? "zakelijk" : "particulier"}
      initialMessage={subject ? `${form.copy.interest.replace("{x}", subject)}\n\n` : undefined}
      initialProducten={known ? [type] : []}
    />
  );
}
