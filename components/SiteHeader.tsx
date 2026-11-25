"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const navigation = [
  { href: "/api-keys", label: "API Keys" },
  { href: "/depin", label: "DePIN" },
  { href: "/thin-line-engine", label: "The Thin Line Engine" },
  { href: "/mirrorme", label: "MirrorME" },
  { href: "/#audiences", label: "Pitches" },
  { href: "/dashboard/civscore", label: "Global Hub" },
  { href: "/login", label: "Register Node" },
  { href: "/vireax", label: "VIREÁX" },
  { href: "/dashboard/civscore", label: "CivScore" },
] as const;

export default function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  return (
    <header className="siteHeader">
      <Link className="brand" href="/" aria-label="Civilisation.One home">
        <Image
          className="brandLogo"
          src="/civilisation-one-logo.jpg"
          alt="Civilisation.One — The Open University of Universe Mechanics"
          width={64}
          height={64}
          priority
        />
        <span className="brandWordmark">
          <strong>Civilisation.One</strong>
          <small>Open knowledge platform</small>
        </span>
      </Link>

      <button
        className="menuToggle"
        type="button"
        aria-label={menuOpen ? "Close navigation" : "Open navigation"}
        aria-expanded={menuOpen}
        aria-controls="primary-navigation"
        onClick={() => setMenuOpen((open) => !open)}
      >
        <span />
        <span />
      </button>

      <nav
        id="primary-navigation"
        className={`primaryNavigation${menuOpen ? " isOpen" : ""}`}
        aria-label="Primary navigation"
      >
        {navigation.map((item) => {
          const active =
            pathname === item.href ||
            (item.href === "/mirrorme" && pathname === "/login");

          return (
            <Link
              key={item.href}
              className={active ? "active" : undefined}
              href={item.href}
              aria-current={active ? "page" : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
