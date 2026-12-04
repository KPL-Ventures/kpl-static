import Link from "next/link";
import { MAILTO } from "@/lib/site";

export function SiteHeader({ page }: { page: "home" | "about" }) {
  const wordmark = (
    <>
      <span aria-hidden="true" className="wordmark">
        kpl
      </span>
      <span aria-hidden="true" className="wordmark-dot" />
    </>
  );
  return (
    <header className="site-header">
      <nav aria-label="Primary">
        {page === "home" ? (
          <a className="hd" href="#top" aria-label="KPL Ventures, back to top">
            {wordmark}
          </a>
        ) : (
          <Link className="hd" href="/" aria-label="KPL Ventures, home">
            {wordmark}
          </Link>
        )}
        <div className="links">
          <Link className="hd hd-about" href="/about/">
            about
          </Link>
          <a className="hd" href={MAILTO} aria-label="Email KPL Ventures">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true" shapeRendering="crispEdges">
              <path d="M2 4h16v12H2z" stroke="currentColor" strokeWidth="2" />
              <path d="M3 5l3 3h2l2 2 2-2h2l3-3" stroke="currentColor" strokeWidth="2" />
            </svg>
          </a>
        </div>
      </nav>
    </header>
  );
}
