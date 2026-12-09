"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calculator,
  CalendarDays,
  Camera,
  Crown,
  Dumbbell,
  Home,
  LayoutGrid,
  LineChart,
  MapPin,
  Moon,
  PlayCircle,
  Salad,
  Shield,
  Sparkles,
  Sun,
  User
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { Wordmark } from "@/components/Brand";

const NAV = [
  { href: "/today", label: "Today" },
  { href: "/plan", label: "Plan" },
  { href: "/scanner", label: "Food scan" },
  { href: "/progress", label: "Progress" },
  { href: "/demos", label: "Videos" },
  { href: "/experts", label: "Find care" },
  { href: "/pricing", label: "Pricing" }
];

const MORE = [
  { href: "/progress", label: "Progress", icon: LineChart },
  { href: "/demos", label: "Exercise videos", icon: PlayCircle },
  { href: "/experts", label: "Doctors, physios & gyms", icon: MapPin },
  { href: "/nutrition", label: "Indian foods", icon: Salad },
  { href: "/calculator", label: "Calculators", icon: Calculator },
  { href: "/profile", label: "My profile", icon: User },
  { href: "/pricing", label: "Pro & pricing", icon: Crown },
  { href: "/", label: "About FitSaathi", icon: Home }
];

export default function Navbar() {
  const pathname = usePathname() || "/";
  const { user, displayName, isPro, isAdmin, theme, toggleTheme, setAuthOpen, setAiOpen, aiOpen } = useApp();
  const [sheet, setSheet] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 4);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  useEffect(() => setSheet(false), [pathname]);

  const isCur = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <>
      <a href="#main" className="sr-only">
        Skip to content
      </a>
      <header className={`topbar${scrolled ? " scrolled" : ""}`}>
        <div className="shell topbar-in">
          <Link className="brand" href="/" aria-label="FitSaathi home">
            <Wordmark />
          </Link>

          <nav className="nav" aria-label="Main">
            {NAV.map(item => (
              <Link key={item.href} href={item.href} aria-current={isCur(item.href) ? "page" : undefined}>
                {item.label}
              </Link>
            ))}
            {isAdmin && (
              <Link href="/admin" aria-current={isCur("/admin") ? "page" : undefined}>
                Admin
              </Link>
            )}
          </nav>

          <div className="topbar-right">
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Light mode" : "Dark mode"}
            >
              {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            {user ? (
              <button type="button" className="acct-btn" onClick={() => setAuthOpen(true)} aria-label="Account">
                <span className={`avatar${isPro ? " pro" : ""}`}>{(displayName[0] || "A").toUpperCase()}</span>
                <span className="nm hide-sm">{displayName}</span>
              </button>
            ) : (
              <button type="button" className="btn btn-quiet btn-sm signin-btn" onClick={() => setAuthOpen(true)}>
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile tab bar */}
      <nav className="tabbar" aria-label="App">
        <Link href="/today" aria-current={isCur("/today") ? "page" : undefined}>
          <Home size={22} />
          Today
        </Link>
        <Link href="/plan" aria-current={isCur("/plan") ? "page" : undefined}>
          <Dumbbell size={22} />
          Plan
        </Link>
        <button type="button" className="tab-coach" onClick={() => setAiOpen(!aiOpen)} aria-label="Open AI coach">
          <span className="tab-ico">
            <Sparkles size={22} />
          </span>
          Coach
        </button>
        <Link href="/scanner" aria-current={isCur("/scanner") ? "page" : undefined}>
          <Camera size={22} />
          Food
        </Link>
        <button type="button" onClick={() => setSheet(true)} aria-expanded={sheet} aria-haspopup="dialog">
          <LayoutGrid size={22} />
          More
        </button>
      </nav>

      {sheet && (
        <>
          <div className="drawer-backdrop" onClick={() => setSheet(false)} />
          <div className="drawer" role="dialog" aria-label="More">
            <div className="drawer-grip" />
            <div className="drawer-grid">
              {MORE.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} onClick={() => setSheet(false)}>
                  <Icon size={22} />
                  {label}
                </Link>
              ))}
              {isAdmin && (
                <Link href="/admin" onClick={() => setSheet(false)}>
                  <Shield size={22} />
                  Admin
                </Link>
              )}
              <Link href="/plan" onClick={() => setSheet(false)}>
                <CalendarDays size={22} />
                Edit my plan
              </Link>
            </div>
          </div>
        </>
      )}
    </>
  );
}
