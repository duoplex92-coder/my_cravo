import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShellCard } from "@/components/ui/ShellCard";
import { signupWithRole } from "@/lib/auth";
import type { UserRole } from "@/types/domain";

export function SignupPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: "",
    restaurantName: "",
    phone: "",
    email: "",
    password: "",
    role: "restaurant" as UserRole,
  });
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    const timeoutPromise = new Promise<{ error: string; needsEmailVerification: false }>((resolve) => {
      setTimeout(() => {
        resolve({
          error:
            "Request timed out. Please check internet connection and Supabase settings, then try again.",
          needsEmailVerification: false,
        });
      }, 15000);
    });

    const result = await Promise.race([signupWithRole(form), timeoutPromise]);
    setLoading(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    if (result.needsEmailVerification) {
      setMessage("Account created. Please verify your email before signing in.");
      return;
    }

    navigate("/restaurant/onboarding", { replace: true });
  };

  return (
    <main className="mx-auto max-w-xl px-4 py-10 md:px-8">
      <ShellCard>
        <h1 className="text-2xl font-semibold">Create account</h1>
        <p className="mt-2 text-sm text-slate-300">Create your restaurant account to start setup.</p>
        <p className="mt-1 text-xs text-slate-400">
          After submit, wait for success/error message below the form button.
        </p>
        <form onSubmit={onSubmit} className="mt-6 grid gap-4">
          <label className="grid gap-2 text-sm">
            <span className="text-slate-300">Full name</span>
            <input
              required
              value={form.fullName}
              onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))}
              className="rounded-xl border border-white/10 bg-slate-950 px-3 py-2 outline-none ring-violet-400 focus:ring"
              placeholder="Enter full name"
            />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="text-slate-300">Phone</span>
            <input
              required
              value={form.phone}
              onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
              className="rounded-xl border border-white/10 bg-slate-950 px-3 py-2 outline-none ring-violet-400 focus:ring"
              placeholder="+92..."
            />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="text-slate-300">Restaurant name</span>
            <input
              required
              value={form.restaurantName}
              onChange={(e) => setForm((prev) => ({ ...prev, restaurantName: e.target.value }))}
              className="rounded-xl border border-white/10 bg-slate-950 px-3 py-2 outline-none ring-violet-400 focus:ring"
              placeholder="Enter restaurant name"
            />
          </label>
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
              minLength={6}
              value={form.password}
              onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
              className="rounded-xl border border-white/10 bg-slate-950 px-3 py-2 outline-none ring-violet-400 focus:ring"
              placeholder="Minimum 6 characters"
            />
          </label>
          {error ? <p className="text-sm text-rose-300">{error}</p> : null}
          {message ? <p className="text-sm text-emerald-300">{message}</p> : null}
          <button
            disabled={loading}
            type="submit"
            className="rounded-xl bg-violet-500 px-4 py-3 font-semibold text-white disabled:opacity-60"
          >
            {loading ? "Creating account..." : "Create account"}
          </button>
        </form>
        <p className="mt-4 text-sm text-slate-300">
          Already have an account?{" "}
          <Link className="text-violet-200 underline" to="/auth/login">
            Sign in
          </Link>
        </p>
      </ShellCard>
    </main>
  );
}
