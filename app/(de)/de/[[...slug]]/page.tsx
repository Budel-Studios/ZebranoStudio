import { IntlPage, intlMetadata, intlParams } from "@/components/intl/page";

/** All German pages; the addresses are in lib/intl.ts, the texts in data/intl/de.ts. */
type Props = { params: Promise<{ slug?: string[] }> };

export const dynamicParams = false;
export const generateStaticParams = () => intlParams("de");

export async function generateMetadata({ params }: Props) {
  return intlMetadata("de", (await params).slug);
}

export default async function Page({ params }: Props) {
  return <IntlPage lang="de" slug={(await params).slug} />;
}
