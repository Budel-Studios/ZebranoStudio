import { notFound } from "next/navigation";
import { Configurator } from "@/components/configurator/configurator";
import { decodeState } from "@/data/configurator";
import { pageMetadata } from "@/lib/seo";
import { isModuleOn } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Stel je deur samen in 3D",
  description:
    "Stel je binnendeur op maat samen in 3D: kies ontwerp, uitvoering, hout, glas en beslag, bekijk hem in een ruimte naar keuze en vraag een voorstel aan.",
  path: "/configurator",
});

export default async function ConfiguratorPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  if (!isModuleOn("configurator")) notFound();
  const { c } = await searchParams;
  return <Configurator initial={decodeState(c)} />;
}
