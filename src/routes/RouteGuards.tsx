import { Navigate, Outlet } from "react-router-dom";
import { useAppSession } from "@/context/AppSessionContext";
import type { UserRole } from "@/types/domain";

export function RequireAuth() {
  const { session, loading } = useAppSession();
  if (loading) {
    return null;
  }
  if (!session) {
    return <Navigate to="/auth/login" replace />;
  }
  return <Outlet />;
}

export function RequireGuest() {
  const { session, role, loading } = useAppSession();
  if (loading) {
    return null;
  }
  if (session) {
    // Right after signup/login, role can be briefly unresolved.
    // Wait here instead of redirecting to avoid navigation loops/blank screens.
    if (!role) {
      return null;
    }
    if (role === "restaurant") {
      return <Navigate to="/restaurant/dashboard" replace />;
    }
    if (role === "client") {
      return <Navigate to="/client/dashboard" replace />;
    }
    if (role === "admin") {
      return <Navigate to="/admin" replace />;
    }
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}

export function RequireRole({ allowed }: { allowed: UserRole[] }) {
  const { session, role, loading } = useAppSession();
  if (loading) {
    return null;
  }
  if (!session) {
    return <Navigate to="/auth/login" replace />;
  }
  if (!role) {
    // Session exists but role not loaded yet: hold render briefly.
    return null;
  }
  if (!allowed.includes(role)) {
    if (role === "restaurant") {
      return <Navigate to="/restaurant/dashboard" replace />;
    }
    if (role === "client") {
      return <Navigate to="/client/dashboard" replace />;
    }
    if (role === "admin") {
      return <Navigate to="/admin" replace />;
    }
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}
