import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShellCard } from "@/components/ui/ShellCard";
import { loginWithPassword } from "@/lib/auth";
import { getRestaurantPostLoginRoute } from "@/lib/api";

export function LoginPage() {
  const navigate = useNavigate();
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

    await goByRole(result.role);
  };

  return (
    <main className="mx-auto max-w-md px-4 py-10 md:px-8">
      <ShellCard>
        <h1 className="text-2xl font-semibold">Sign in</h1>
        <p className="mt-2 text-sm text-slate-300">Login to your customer or restaurant account.</p>
        <form onSubmit={onSubmit} className="mt-6 grid gap-4">
          <label className="grid gap-2 text-sm">
            <span className="text-slate-300">Email</span>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
              className="rounded-xl border border-white/10 bg-slate-950 px-3 py-2 outline-none ring-violet-400 focus:ring"
              placeholder="you@example.com"
            />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="text-slate-300">Password</span>
            <input
              type="password"
              required
              value={form.password}
              onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
              className="rounded-xl border border-white/10 bg-slate-950 px-3 py-2 outline-none ring-violet-400 focus:ring"
              placeholder="Enter password"
            />
          </label>
          {error ? <p className="text-sm text-rose-300">{error}</p> : null}
          <button
            disabled={loading}
            type="submit"
            className="rounded-xl bg-violet-500 px-4 py-3 font-semibold text-white disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>
        <p className="mt-4 text-sm text-slate-300">
          New user?{" "}
          <Link className="text-violet-200 underline" to="/auth/signup">
            Create account
          </Link>
        </p>
      </ShellCard>
    </main>
  );
}
