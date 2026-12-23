"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Pages that fill exactly one screen, like an app, and so have no footer. */
const FULL_SCREEN = ["/configurator"];

export function FooterGate({ children }: { children: ReactNode }) {
  return FULL_SCREEN.includes(usePathname()) ? null : children;
}
