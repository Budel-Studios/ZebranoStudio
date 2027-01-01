import type { Viewport } from "next";
import { intlLayoutMetadata } from "@/components/intl/page";
import { RootShell } from "@/components/root-shell";

export const metadata = intlLayoutMetadata("en");

export const viewport: Viewport = {
  themeColor: "#f2f0ea",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <RootShell lang="en">{children}</RootShell>;
}
