import type { Material } from "@/data/materialenbibliotheek";
import { PROFILES } from "@/lib/profiel";
import { BACK, BAR, VLEUGEL, VOUW, VOUW_GROOVE } from "@/lib/tekening/handles";
import { cn } from "@/lib/utils";

type P = [number, number];
/** Visible width of the stile, in mm. */
const STILE = 42;
const GLASS = 8;
const pts = (p: P[]) => p.map((q) => q.map((v) => +v.toFixed(2)).join(",")).join(" ");

/**
 * Cross-section of the closing stile with this profile or grip, drawn to scale
 * from the same shapes as the 3D configurator and the drawings on /admin.
 * x = distance from the closing edge, y = depth from the front of the leaf.
 */
export function DetailSection({ detail, name, className }: { detail: NonNullable<Material["detail"]>; name: string; className?: string }) {
  const profile = PROFILES[detail.kind === "profiel" ? detail.id : "dagkant"];
  // The glass of the pillow profile (Guus) lies deeper, behind the round bars.
  const glass = profile.round ? 35 : 22;
  const front = profile.front.map(([t, y]): P => [STILE - t, y]).reverse();
  const back = profile.back.map(([t, y]): P => [STILE - t, BACK - y]);
  const groove: P[] = detail.id === "vouw" ? [[VOUW_GROOVE.x[0], 0], [VOUW_GROOVE.x[0], VOUW_GROOVE.depth], [STILE, VOUW_GROOVE.depth]] : front;
  const wood: P[] = [[0, 0], ...groove, ...back, [0, BACK]];
  const top = detail.kind === "greep" ? (detail.id === "rondstaaf" ? -72 : -52) : -10;
  const grip = "fill-copper/35 stroke-foreground";
  return (
    <figure className={className}>
      <div className="rounded-sm bg-sand px-6 py-8">
        <svg viewBox={`-30 ${top} 170 ${BACK + 10 - top}`} role="img" aria-label={`Doorsnede van ${name}`} className="mx-auto block w-full max-w-md" strokeWidth={0.6} strokeLinejoin="round">
          <rect x={STILE - 10} y={glass} width={98} height={GLASS} className="fill-sage/60 stroke-foreground/60" />
          <polygon points={pts(wood)} className="fill-background stroke-none" />
          <polygon points={pts(wood)} className={cn(detail.kind === "profiel" ? grip : "fill-background stroke-foreground")} />
          {detail.id === "vleugel" && <polygon points={pts(VLEUGEL)} className={grip} />}
          {detail.id === "vouw" && <polygon points={pts(VOUW)} className={grip} />}
          {detail.id === "rondstaaf" && (
            <>
              <rect x={BAR.x - BAR.spacer / 2} y={BAR.y} width={BAR.spacer} height={-BAR.y} className={grip} />
              <circle cx={BAR.x} cy={BAR.y} r={BAR.r} className="fill-background stroke-none" />
              <circle cx={BAR.x} cy={BAR.y} r={BAR.r} className={grip} />
            </>
          )}
          <g className="fill-muted-foreground stroke-none" fontSize={5}>
            <text x={100} y={glass - 4}>glas</text>
            <text x={STILE / 2 - 4} y={BACK - 7} textAnchor="middle">hout</text>
          </g>
        </svg>
      </div>
      <figcaption className="mt-3 max-w-[60ch] text-[0.9375rem] text-muted-foreground">
        Doorsnede van de deurrand, van boven gezien.{" "}
        {detail.kind === "greep" ? "Een taatsdeur heeft de greep aan beide kanten, een draai- of schuifdeur aan één kant met een vlakke kom aan de andere." : profile.round ? "Aan de achterkant is de bolling kleiner." : "Aan de achterkant loopt het hout op dezelfde manier af."}
      </figcaption>
    </figure>
  );
}
