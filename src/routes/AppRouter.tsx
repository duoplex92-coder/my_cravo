import { Navigate, Route, Routes } from "react-router-dom";
import { useAppSession } from "@/context/AppSessionContext";
import { AuthPromptPage } from "@/features/client/pages/AuthPromptPage";
import { CheckoutPage } from "@/features/client/pages/CheckoutPage";
import { CustomerDashboardPage } from "@/features/client/pages/CustomerDashboardPage";
import { CustomerSignupPage } from "@/features/client/pages/CustomerSignupPage";
import { MenuPage } from "@/features/client/pages/MenuPage";
import { OrderStatusPage } from "@/features/client/pages/OrderStatusPage";
import { RestaurantOnboardingPage } from "@/features/restaurant/pages/RestaurantOnboardingPage";
import { RestaurantDashboardPage } from "@/features/restaurant/pages/RestaurantDashboardPage";
import { RestaurantOrdersPage } from "@/features/restaurant/pages/RestaurantOrdersPage";
import { AdminDashboardPage } from "@/features/admin/pages/AdminDashboardPage";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { SignupPage } from "@/features/auth/pages/SignupPage";
import { RequireAuth, RequireGuest, RequireRole } from "@/routes/RouteGuards";

export function AppRouter() {
  const { tenantSlug } = useAppSession();

  return (
    <Routes>
      <Route path="/" element={tenantSlug ? <MenuPage /> : <Navigate to="/auth/login" replace />} />
      <Route element={<RequireGuest />}>
        <Route path="/auth/login" element={<LoginPage />} />
        <Route path="/auth/signup" element={<SignupPage />} />
      </Route>

      <Route path="/client/checkout" element={<CheckoutPage />} />
      <Route path="/client/order-status" element={<OrderStatusPage />} />
      <Route path="/client/signup" element={<CustomerSignupPage />} />
      <Route path="/client/dashboard" element={<CustomerDashboardPage />} />

      <Route element={<RequireAuth />}>
        <Route element={<RequireRole allowed={["client"]} />}>
          <Route path="/client/auth" element={<AuthPromptPage />} />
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
  );
}
