import { DesignCollection } from "@/components/collection/design-collection";
import { GLASS_DOORS } from "@/data/glasdeuren";
import { pageMetadata } from "@/lib/seo";
import { shareImage } from "@/lib/share-images";
import { getCollectie } from "@/data/collecties";

export const metadata = pageMetadata({
  title: "Glascollectie: glazen deuren in massief hout",
  description:
    "Ontdek onze glazen deuren in massief hout, van Bo met één doorlopend glasvlak tot Mees met negen vakken: elk ontwerp als taatsdeur, schuifdeur, draaideur of roomdivider.",
  path: "/collecties/glas",
  image: shareImage(getCollectie("glas")?.hero),
});

export default function GlasCollectionPage() {
  return (
    <DesignCollection
      slug="glas"
      name="Glascollectie"
      short="Glas"
      doors={GLASS_DOORS}
      intro="Acht ontwerpen van glas in een slanke rand van massief hout, elk met een eigen karakter. Ieder ontwerp maken we volledig op maat, in het hout en glas dat bij jouw huis past. En in de uitvoering die jij kiest."
    />
  );
}
