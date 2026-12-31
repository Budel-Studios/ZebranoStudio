import { DesignCollection } from "@/components/collection/design-collection";
import { STEEL_DOORS } from "@/data/staaldeuren";
import { pageMetadata } from "@/lib/seo";
import { shareImage } from "@/lib/share-images";
import { getCollectie } from "@/data/collecties";

export const metadata = pageMetadata({
  title: "Staalcollectie: vijf glazen deuren met stalen profiel",
  description:
    "Ontdek de stalen glasdeuren Jesse, Bo, Merle, Lucas en Guus: elk ontwerp als taatsdeur, schuifdeur, draaideur of roomdivider, volledig op maat.",
  path: "/collecties/staal",
  image: shareImage(getCollectie("staal")?.hero),
});

export default function StaalCollectionPage() {
  return (
    <DesignCollection
      slug="staal"
      name="Staalcollectie"
      short="Staal"
      doors={STEEL_DOORS}
      intro="Vijf ontwerpen van glas en staal, elk met een eigen karakter. Ieder ontwerp maken we volledig op maat, in het profiel en glas dat bij jouw huis past, met veiligheidsglas en verfijnde afwerkingen. En in de uitvoering die jij kiest."
    />
  );
}
