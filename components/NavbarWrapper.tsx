"use client";

import { usePathname } from "next/navigation";
import Navbar from "./Navbar";

const HIDDEN_PATHS = ["/", "/embed"];
const DARK_PATHS: string[] = [];

export default function NavbarWrapper() {
  const pathname = usePathname();

  // Hide on home page and embed pages
  if (HIDDEN_PATHS.includes(pathname) || pathname.startsWith("/embed/")) {
    return null;
  }

  // Determine variant based on path
  const isDark = DARK_PATHS.some(p => pathname.startsWith(p));

  return <Navbar variant={isDark ? "dark" : "light"} />;
}
