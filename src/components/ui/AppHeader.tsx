import { Link, NavLink } from "react-router-dom";
import { signOut } from "@/lib/auth";
import type { UserRole } from "@/types/domain";

const restaurantLinks = [
  { to: "/restaurant/onboarding", label: "Restaurant Setup" },
  { to: "/restaurant/dashboard", label: "Restaurant Dashboard" },
];

type AppHeaderProps = {
  tenantSlug: string | null;
  isLoggedIn: boolean;
  role: UserRole | null;
};

export function AppHeader({ tenantSlug, isLoggedIn, role }: AppHeaderProps) {
  const links = role === "restaurant" ? restaurantLinks : [];

  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-slate-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 md:px-8">
        <div className="flex items-center gap-3">
          <Link to="/restaurant/dashboard" className="text-lg font-semibold text-white">
            Cravo Prime
          </Link>
          {tenantSlug ? (
            <span className="rounded-full border border-teal-300/30 bg-teal-500/15 px-3 py-1 text-xs font-semibold text-teal-100">
              tenant: {tenantSlug}
            </span>
          ) : null}
          {role ? (
            <span className="rounded-full border border-violet-300/30 bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-100">
              role: {role}
            </span>
          ) : null}
        </div>
        <nav className="flex items-center gap-2 overflow-x-auto">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition ${
                  isActive
                    ? "bg-violet-500/30 text-violet-100"
                    : "text-slate-300 hover:bg-white/5"
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
          {isLoggedIn ? (
            <button
              type="button"
              onClick={() => void signOut()}
              className="whitespace-nowrap rounded-full border border-white/20 px-3 py-1.5 text-sm text-slate-200 hover:bg-white/5"
            >
              Logout
            </button>
          ) : (
            <Link
              to="/auth/login"
              className="whitespace-nowrap rounded-full border border-violet-300/40 px-3 py-1.5 text-sm text-violet-100 hover:bg-violet-500/20"
            >
              Login
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
