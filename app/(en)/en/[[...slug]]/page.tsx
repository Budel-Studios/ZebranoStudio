import { IntlPage, intlMetadata, intlParams } from "@/components/intl/page";

/** All English pages; the addresses are in lib/intl.ts, the texts in data/intl/en.ts. */
type Props = { params: Promise<{ slug?: string[] }> };

export const dynamicParams = false;
export const generateStaticParams = () => intlParams("en");

export async function generateMetadata({ params }: Props) {
  return intlMetadata("en", (await params).slug);
}

export default async function Page({ params }: Props) {
  return <IntlPage lang="en" slug={(await params).slug} />;
}
