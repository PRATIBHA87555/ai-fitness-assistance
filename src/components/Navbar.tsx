"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Moon, Sun, X } from "lucide-react";
import { useApp } from "@/context/AppContext";

const NAV_LINKS = [
  { href: "/plan", label: "Plan" },
  { href: "/scanner", label: "Food Scan" },
  { href: "/progress", label: "Progress" },
  { href: "/demos", label: "Videos" },
  { href: "/experts", label: "Specialists" },
  { href: "/pricing", label: "Pricing" }
];

const MOBILE_LINKS = [
  { href: "/", label: "Home" },
  { href: "/profile", label: "My Profile & Saved Plan" },
  { href: "/plan", label: "Workout & Meal Plan" },
  { href: "/scanner", label: "AI Meal Photo Scanner" },
  { href: "/progress", label: "Progress & Hydration" },
  { href: "/nutrition", label: "Indian Nutrition Guide" },
  { href: "/calculator", label: "Body & TDEE Calculator" },
  { href: "/demos", label: "Exercise Videos (27)" },
  { href: "/experts", label: "Nearby Specialists & Gyms" },
  { href: "/pricing", label: "FitSaathi Pro & Pricing", isProCta: true }
];

export default function Navbar() {
  const pathname = usePathname() || "/";
  const { user, displayName, isPro, isAdmin, theme, toggleTheme, setAuthOpen } = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <>
      <nav className="fs-topbar">
        <div className="wrap fs-nav-in">
          <Link className="logo" href="/">
            Fit<b>Saathi</b>
          </Link>

          <div className="nav-r">
            {NAV_LINKS.map(item => (
              <Link
                key={item.href}
                href={item.href}
                className="h"
                aria-current={pathname === item.href ? "page" : undefined}
              >
                {item.label}
              </Link>
            ))}

            {isAdmin && (
              <Link href="/admin" className="h" aria-current={pathname === "/admin" ? "page" : undefined}>
                Admin
              </Link>
            )}

            <button
              type="button"
              id="fsAuthBtn"
              className={`fs-auth-pill${isPro ? " is-pro" : ""}`}
              onClick={() => setAuthOpen(true)}
              title={user ? "Account & Cloud Sync" : "Sign in to sync progress across devices"}
            >
              {user ? (
                <>
                  <span className="fs-av">{(displayName[0] || "A").toUpperCase()}</span>
                  <span>{displayName.slice(0, 12)}</span>
                  {isPro && <span className="fs-pro-mini">PRO</span>}
                </>
              ) : (
                <>
                  <span>{isPro ? "Account" : "Sign in"}</span>
                  {isPro && <span className="fs-pro-mini">PRO</span>}
                </>
              )}
            </button>

            <button
              type="button"
              className="tgl"
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <button
              type="button"
              className="fs-mob-btn"
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(v => !v)}
            >
              {drawerOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </nav>

      {drawerOpen && (
        <div id="fsMobDrawer" className="fs-mob-drawer">
          {MOBILE_LINKS.map(item => (
            <Link
              key={item.href}
              href={item.href}
              className={item.isProCta ? "fs-mob-pro" : undefined}
              onClick={() => setDrawerOpen(false)}
            >
              {item.label}
            </Link>
          ))}
          {isAdmin && (
            <Link href="/admin" onClick={() => setDrawerOpen(false)}>
              Admin Control Center
            </Link>
          )}
        </div>
      )}
    </>
  );
}
