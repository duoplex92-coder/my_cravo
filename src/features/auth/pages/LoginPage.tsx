import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { LoginForm } from "@/components/login-form";
import { useAppSession } from "@/context/AppSessionContext";
import { loginWithPassword } from "@/lib/auth";
import { getRestaurantPostLoginRoute } from "@/lib/api";

export function LoginPage() {
  const navigate = useNavigate();
  const { refreshRole } = useAppSession();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const goByRole = async (role: "admin" | "restaurant" | "client" | null) => {
    if (role === "restaurant") {
      const nextRoute = await getRestaurantPostLoginRoute();
      navigate(nextRoute, { replace: true });
      return;
    }
    if (role === "client") {
      navigate("/client/dashboard", { replace: true });
      return;
    }
    if (role === "admin") {
      navigate("/admin", { replace: true });
      return;
    }
    navigate("/", { replace: true });
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);

    const result = await loginWithPassword(form.email, form.password);
    if (result.error) {
      setError(result.error);
      setLoading(false);
      return;
    }

    await refreshRole();
    await goByRole(result.role);
  };

  return (
    <main className="grid min-h-[calc(100vh-64px)] lg:grid-cols-2">
      <div className="flex flex-col justify-center px-6 py-10 md:px-10">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 text-sm font-semibold">Cravo Prime</div>
          <LoginForm
            email={form.email}
            password={form.password}
            loading={loading}
            error={error}
            onSubmit={onSubmit}
            onEmailChange={(value) => setForm((prev) => ({ ...prev, email: value }))}
            onPasswordChange={(value) => setForm((prev) => ({ ...prev, password: value }))}
          />
        </div>
      </div>
      <div className="relative hidden bg-muted lg:block">
        <img
          src="https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=80"
          alt="Restaurant interior"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-black/30" />
      </div>
    </main>
  );
}
