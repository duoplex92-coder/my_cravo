import { Navigate, Route, Routes } from "react-router-dom";
import { AuthPromptPage } from "@/features/client/pages/AuthPromptPage";
import { CheckoutPage } from "@/features/client/pages/CheckoutPage";
import { OrderStatusPage } from "@/features/client/pages/OrderStatusPage";
import { RestaurantOnboardingPage } from "@/features/restaurant/pages/RestaurantOnboardingPage";
import { RestaurantDashboardPage } from "@/features/restaurant/pages/RestaurantDashboardPage";
import { AdminDashboardPage } from "@/features/admin/pages/AdminDashboardPage";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { SignupPage } from "@/features/auth/pages/SignupPage";
import { RequireAuth, RequireGuest, RequireRole } from "@/routes/RouteGuards";

export function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/auth/login" replace />} />
      <Route element={<RequireGuest />}>
        <Route path="/auth/login" element={<LoginPage />} />
        <Route path="/auth/signup" element={<SignupPage />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route element={<RequireRole allowed={["client"]} />}>
          <Route path="/client/auth" element={<AuthPromptPage />} />
          <Route path="/client/checkout" element={<CheckoutPage />} />
          <Route path="/client/order-status" element={<OrderStatusPage />} />
        </Route>

        <Route element={<RequireRole allowed={["restaurant"]} />}>
          <Route path="/restaurant/onboarding" element={<RestaurantOnboardingPage />} />
          <Route path="/restaurant/dashboard" element={<RestaurantDashboardPage />} />
        </Route>

        <Route element={<RequireRole allowed={["admin"]} />}>
          <Route path="/admin" element={<AdminDashboardPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
