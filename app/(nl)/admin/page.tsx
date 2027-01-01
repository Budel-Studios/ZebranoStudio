import { notFound } from "next/navigation";
import { DrawingTool } from "@/components/admin/drawing-tool";
import { decodeTech } from "@/lib/tekening/model";
import { pageMetadata } from "@/lib/seo";
import { isModuleOn } from "@/lib/site";

/** Drawing tool for our own use. Open to everyone for now, so no customer data or prices on this page. */
export const metadata = pageMetadata({
  title: "Admin: technische tekeningen",
  description: "Technische tekening, berekende maten en stuklijst van een deur op maat.",
  path: "/admin",
  noindex: true,
});

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ t?: string | string[] }> }) {
  if (!isModuleOn("admin")) notFound();
  const { t } = await searchParams;
  const date = new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date());
  return <DrawingTool initial={decodeTech(t)} date={date} />;
}
