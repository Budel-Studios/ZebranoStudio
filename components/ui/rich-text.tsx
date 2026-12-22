import Link from "next/link";
import { Fragment, type ReactNode } from "react";

const linkClass =
  "text-foreground underline decoration-copper decoration-1 underline-offset-4 transition-colors duration-300 hover:text-copper";

function links(text: string): ReactNode[] {
  return text.split(/(\[[^\]]+\]\([^)]+\))/).map((part, i) => {
    const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (!m) return <Fragment key={i}>{part}</Fragment>;
    const [, label, href] = m as unknown as [string, string, string];
    return href.startsWith("/") ? (
      <Link key={i} href={href} className={linkClass}>
        {label}
      </Link>
    ) : (
      <a key={i} href={href} className={linkClass} rel="noopener">
        {label}
      </a>
    );
  });
}

/** Text from data/*.ts with **bold** and [label](href) — a link may sit inside bold. */
export function RichText({ children }: { children: string }) {
  return (
    <>
      {children.split(/(\*\*.+?\*\*)/).map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={i} className="font-medium text-foreground">
            {links(part.slice(2, -2))}
          </strong>
        ) : (
          <Fragment key={i}>{links(part)}</Fragment>
        ),
      )}
    </>
  );
}
