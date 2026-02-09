"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, LogOut } from "lucide-react";
import SearchBar from "./SearchBar";
import NotificationBell from "./NotificationBell";
import { supabase } from "@/lib/supabase/client";

interface NavbarProps {
  variant?: "light" | "dark";
}

interface AuthUser {
  id: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
}

const NAV_LINKS = [
  { href: "/feed", label: "Feed" },
  { href: "/leaderboard", label: "Leaderboard" },
];

export default function Navbar({ variant = "dark" }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUser({
          id: session.user.id,
          email: session.user.email || "",
          displayName: session.user.user_metadata?.full_name || null,
          avatarUrl: session.user.user_metadata?.avatar_url || null,
        });
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      if (session?.user) {
        setUser({
          id: session.user.id,
          email: session.user.email || "",
          displayName: session.user.user_metadata?.full_name || null,
          avatarUrl: session.user.user_metadata?.avatar_url || null,
        });
      } else {
        setUser(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const isDark = variant === "dark";

  const bgClass = isDark
    ? "bg-slate-900/80 backdrop-blur-lg border-b border-slate-800"
    : "bg-white/80 backdrop-blur-lg border-b border-slate-100";

  const logoTextClass = isDark ? "text-white" : "text-slate-900";
  const linkClass = isDark ? "text-slate-400 hover:text-white" : "text-slate-600 hover:text-slate-900";
  const activeLinkClass = isDark ? "text-white font-semibold" : "text-primary-600 font-semibold";
  const mobileBgClass = isDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200";

  async function handleSignIn() {
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}${pathname}` },
    });
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    setUser(null);
    setShowUserMenu(false);
  }

  return (
    <nav className={`sticky top-0 z-50 ${bgClass}`}>
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center flex-shrink-0">
          <span className={`text-xl font-bold ${logoTextClass}`}>TrustBlade</span>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden lg:flex items-center gap-6">
          {NAV_LINKS.map(link => (
            <Link
              key={link.href}
              href={link.href}
              className={`text-sm transition-colors ${
                pathname === link.href ? activeLinkClass : linkClass
              }`}
            >
              {link.label}
            </Link>
          ))}
        </div>

        {/* Search + Notifications + Auth */}
        <div className="hidden md:flex items-center gap-3">
          <div className="w-56">
            <SearchBar variant={isDark ? "dark" : "light"} />
          </div>
          <NotificationBell variant={variant} />

          {user ? (
            <div className="relative">
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className={`flex items-center gap-2 text-sm font-medium ${isDark ? "text-slate-300 hover:text-white" : "text-slate-700 hover:text-slate-900"} transition-colors`}
              >
                <div className={`w-7 h-7 rounded-full flex items-center justify-center ${isDark ? "bg-slate-700" : "bg-primary-100"}`}>
                  <span className={`text-xs font-semibold ${isDark ? "text-slate-300" : "text-primary-600"}`}>
                    {(user.displayName || user.email)[0].toUpperCase()}
                  </span>
                </div>
                <span className="hidden sm:inline max-w-[120px] truncate">{user.displayName || user.email}</span>
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-slate-200 py-1 z-50">
                  <div className="px-3 py-2 border-b border-slate-100">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {user.displayName || user.email}
                    </p>
                    <p className="text-xs text-slate-500 truncate">{user.email}</p>
                  </div>
                  <button
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={handleSignIn}
              className="text-sm font-medium px-3 py-1.5 rounded-lg bg-primary-600 text-white hover:bg-primary-700 transition-colors"
            >
              Sign in
            </button>
          )}
        </div>

        {/* Mobile Hamburger */}
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className={`lg:hidden p-2 rounded-lg ${linkClass}`}
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className={`lg:hidden border-t ${mobileBgClass} px-4 py-4 space-y-3`}>
          <div className="mb-3">
            <SearchBar variant={isDark ? "dark" : "light"} />
          </div>
          {NAV_LINKS.map(link => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className={`block py-2 text-sm transition-colors ${
                pathname === link.href ? activeLinkClass : linkClass
              }`}
            >
              {link.label}
            </Link>
          ))}
          <div className="pt-2 border-t border-slate-200/20">
            {user ? (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center ${isDark ? "bg-slate-700" : "bg-primary-100"}`}>
                    <span className={`text-xs font-semibold ${isDark ? "text-slate-300" : "text-primary-600"}`}>
                      {(user.displayName || user.email)[0].toUpperCase()}
                    </span>
                  </div>
                  <span className={`text-sm ${isDark ? "text-slate-300" : "text-slate-700"}`}>
                    {user.displayName || user.email}
                  </span>
                </div>
                <button
                  onClick={handleSignOut}
                  className={`text-sm ${isDark ? "text-slate-400 hover:text-white" : "text-slate-500 hover:text-slate-900"}`}
                >
                  Sign out
                </button>
              </div>
            ) : (
              <button
                onClick={handleSignIn}
                className="w-full text-sm font-medium py-2 rounded-lg bg-primary-600 text-white hover:bg-primary-700 transition-colors"
              >
                Sign in with Google
              </button>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
