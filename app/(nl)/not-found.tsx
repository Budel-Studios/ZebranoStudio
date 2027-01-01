import type { Metadata } from "next";
import { NotFoundView } from "@/components/not-found-view";

export const metadata: Metadata = {
  title: "Pagina niet gevonden (404)",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return <NotFoundView />;
}
