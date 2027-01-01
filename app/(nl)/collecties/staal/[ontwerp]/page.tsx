import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DesignPage } from "@/components/collection/design-page";
import { getSteelDoor, STEEL_DOORS } from "@/data/staaldeuren";
import { pageMetadata } from "@/lib/seo";
import { shareImage } from "@/lib/share-images";

type Params = { params: Promise<{ ontwerp: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return STEEL_DOORS.map((d) => ({ ontwerp: d.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const door = getSteelDoor((await params).ontwerp);
  if (!door) return {};
  return pageMetadata({
    title: `${door.name}: stalen glasdeur op maat`,
    description: `${door.tagline} Leverbaar als taatsdeur, schuifdeur, draaideur of roomdivider, volledig op maat.`,
    path: `/collecties/staal/${door.slug}`,
    image: shareImage(door.image),
  });
}

export default async function Page({ params }: Params) {
  const door = getSteelDoor((await params).ontwerp);
  if (!door) notFound();
  return <DesignPage door={door} doors={STEEL_DOORS} slug="staal" collection="Staalcollectie" />;
}
