import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DesignPage } from "@/components/collection/design-page";
import { getGlassDoor, GLASS_DOORS } from "@/data/glasdeuren";
import { pageMetadata } from "@/lib/seo";
import { shareImage } from "@/lib/share-images";

type Params = { params: Promise<{ ontwerp: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return GLASS_DOORS.map((d) => ({ ontwerp: d.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const door = getGlassDoor((await params).ontwerp);
  if (!door) return {};
  return pageMetadata({
    title: `${door.name}: glazen deur op maat`,
    description: `${door.tagline} Leverbaar als taatsdeur, schuifdeur, draaideur of roomdivider, volledig op maat.`,
    path: `/collecties/glas/${door.slug}`,
    image: shareImage(door.image),
  });
}

export default async function Page({ params }: Params) {
  const door = getGlassDoor((await params).ontwerp);
  if (!door) notFound();
  return <DesignPage door={door} doors={GLASS_DOORS} slug="glas" collection="Glascollectie" />;
}
