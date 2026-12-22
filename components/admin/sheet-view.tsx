import { memo, type ReactNode } from "react";
import { fontSize, PAPER, PENS, type Prim, type Sheet } from "@/lib/tekening/sheets";

const Y = (y: number) => PAPER[1] - y;
const n = (v: number) => Math.round(v * 1000) / 1000;
const ANCHOR = { l: "start", c: "middle", r: "end" } as const;

function shapes(prims: Prim[], id: string): ReactNode[] {
  return prims.map((p, i) => {
    if (p.k === "text")
      return (
        <text key={i} x={n(p.at[0])} y={n(Y(p.at[1]))} fontSize={n(fontSize(p.h))} fontWeight={p.bold ? 700 : 400} textAnchor={ANCHOR[p.al]}
          transform={p.rot ? `rotate(${-p.rot} ${n(p.at[0])} ${n(Y(p.at[1]))})` : undefined}>
          {p.s}
        </text>
      );
    if (p.k === "clip") {
      const clip = `${id}-${i}`;
      return (
        <g key={i}>
          <clipPath id={clip}>
            <rect x={n(p.r[0])} y={n(Y(p.r[3]))} width={n(p.r[2] - p.r[0])} height={n(p.r[3] - p.r[1])} />
          </clipPath>
          <g clipPath={`url(#${clip})`}>{shapes(p.items, clip)}</g>
        </g>
      );
    }
    const pen = PENS[p.line], stroke = { stroke: pen.c, strokeWidth: pen.w, strokeDasharray: pen.dash?.join(" ") };
    if (p.k === "line") return <line key={i} x1={n(p.a[0])} y1={n(Y(p.a[1]))} x2={n(p.b[0])} y2={n(Y(p.b[1]))} {...stroke} />;
    const path = p.loops.map((l) => `M${l.map(([x, y]) => `${n(x)} ${n(Y(y))}`).join("L")}Z`).join("");
    return <path key={i} d={path} fill={p.fill ?? "none"} fillRule="evenodd" {...stroke} />;
  });
}

/** One A3 sheet on screen: the same shapes as in the PDF. */
export const SheetView = memo(function SheetView({ sheet, label }: { sheet: Sheet; label: string }) {
  return (
    <svg viewBox={`0 0 ${PAPER[0]} ${PAPER[1]}`} role="img" aria-label={label} className="block h-auto w-full bg-white" fontFamily="Arial, Helvetica, sans-serif">
      {shapes(sheet.prims, "blad")}
    </svg>
  );
});
