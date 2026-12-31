import { getDesign, inConfigurator } from "@/data/configurator";
import { GLASS_DOORS, type GlassDoor } from "@/data/glasdeuren";
import { MATERIALS, type Material } from "@/data/materialenbibliotheek";
import { HANDLES } from "@/lib/tekening/handles";
import { isModuleOn } from "@/lib/site";

const profileOf = (d: GlassDoor) => (d.configurator && inConfigurator(d.configurator) ? getDesign(d.configurator).slim?.profile : undefined);
/** "Vouw, gevouwen rand" → "Vouw", the first word of the grip on a design page. */
const gripOf = (d: GlassDoor) => HANDLES.find((h) => h.id !== "eigen" && d.grip?.split(",")[0] === h.name.split(",")[0])?.id;

/** The doors of the Glascollectie that show a profile or grip from the library. */
export function doorsWithDetail({ detail }: Material): GlassDoor[] {
  if (!detail) return [];
  return GLASS_DOORS.filter((d) => (detail.kind === "profiel" ? profileOf(d) : gripOf(d)) === detail.id);
}

/** Library pages of the profile and the grip of a design, when they are in the library. */
export function detailOfDoor(d: GlassDoor): { profile?: string; grip?: string } {
  if (!isModuleOn("materialenbibliotheek")) return {};
  const href = (kind: "profiel" | "greep", id?: string) => {
    const m = id && MATERIALS.find((x) => x.detail?.kind === kind && x.detail.id === id);
    return m ? `/materialenbibliotheek/${m.slug}` : undefined;
  };
  return { profile: href("profiel", profileOf(d)), grip: href("greep", gripOf(d)) };
}
