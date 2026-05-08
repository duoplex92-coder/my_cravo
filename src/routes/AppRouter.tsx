import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAppSession } from "@/context/AppSessionContext";
import { RequireAuth, RequireGuest, RequireRole } from "@/routes/RouteGuards";

const MenuPage = lazy(() =>
  import("@/features/client/pages/MenuPage").then((m) => ({ default: m.MenuPage })),
);
const AuthPromptPage = lazy(() =>
  import("@/features/client/pages/AuthPromptPage").then((m) => ({ default: m.AuthPromptPage })),
);
const CheckoutPage = lazy(() =>
  import("@/features/client/pages/CheckoutPage").then((m) => ({ default: m.CheckoutPage })),
);
const CustomerDashboardPage = lazy(() =>
  import("@/features/client/pages/CustomerDashboardPage").then((m) => ({
    default: m.CustomerDashboardPage,
  })),
);
const CustomerSignupPage = lazy(() =>
  import("@/features/client/pages/CustomerSignupPage").then((m) => ({
    default: m.CustomerSignupPage,
  })),
);
const OrderStatusPage = lazy(() =>
  import("@/features/client/pages/OrderStatusPage").then((m) => ({ default: m.OrderStatusPage })),
);
const RestaurantOnboardingPage = lazy(() =>
  import("@/features/restaurant/pages/RestaurantOnboardingPage").then((m) => ({
    default: m.RestaurantOnboardingPage,
  })),
);
const RestaurantDashboardPage = lazy(() =>
  import("@/features/restaurant/pages/RestaurantDashboardPage").then((m) => ({
    default: m.RestaurantDashboardPage,
  })),
);
const RestaurantOrdersPage = lazy(() =>
  import("@/features/restaurant/pages/RestaurantOrdersPage").then((m) => ({
    default: m.RestaurantOrdersPage,
  })),
);
const AdminDashboardPage = lazy(() =>
  import("@/features/admin/pages/AdminDashboardPage").then((m) => ({
    default: m.AdminDashboardPage,
  })),
);
const LoginPage = lazy(() =>
  import("@/features/auth/pages/LoginPage").then((m) => ({ default: m.LoginPage })),
);
const SignupPage = lazy(() =>
  import("@/features/auth/pages/SignupPage").then((m) => ({ default: m.SignupPage })),
);

function RouteFallback() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 text-sm text-slate-300 md:px-8">Loading...</div>
  );
}

export function AppRouter() {
  const { tenantSlug } = useAppSession();

  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={tenantSlug ? <MenuPage /> : <Navigate to="/auth/login" replace />} />
        <Route element={<RequireGuest />}>
          <Route path="/auth/login" element={<LoginPage />} />
          <Route path="/auth/signup" element={<SignupPage />} />
          <Route path="/client/signup" element={<CustomerSignupPage />} />
        </Route>

        <Route path="/client/checkout" element={<CheckoutPage />} />
        <Route path="/client/order-status" element={<OrderStatusPage />} />

        <Route element={<RequireAuth />}>
          <Route element={<RequireRole allowed={["client"]} />}>
            <Route path="/client/auth" element={<AuthPromptPage />} />
            <Route path="/client/dashboard" element={<CustomerDashboardPage />} />
          </Route>

          <Route element={<RequireRole allowed={["restaurant"]} />}>
            <Route path="/restaurant/onboarding" element={<RestaurantOnboardingPage />} />
            <Route path="/restaurant/dashboard" element={<RestaurantDashboardPage />} />
            <Route path="/restaurant/orders" element={<RestaurantOrdersPage />} />
          </Route>

          <Route element={<RequireRole allowed={["admin"]} />}>
            <Route path="/admin" element={<AdminDashboardPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
