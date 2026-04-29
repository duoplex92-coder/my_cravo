import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ShellCard } from "@/components/ui/ShellCard";
import { signupWithRole } from "@/lib/auth";

export function CustomerSignupPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    email: "",
    address: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    if (form.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Password and confirm password do not match.");
      return;
    }

    setLoading(true);
    const result = await signupWithRole({
      fullName: form.fullName,
      phone: form.phone,
      email: form.email,
      password: form.password,
      role: "client",
    });
    setLoading(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    localStorage.setItem(
      "cravo_client_profile",
      JSON.stringify({
        fullName: form.fullName,
        phone: form.phone,
        email: form.email,
        address: form.address,
      }),
    );

    if (result.needsEmailVerification) {
      setMessage("Account created. Please verify your email, then login to continue.");
      return;
    }

    navigate("/client/auth");
  };

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 md:px-8">
      <ShellCard>
        <h1 className="text-2xl font-semibold">Customer signup</h1>
        <p className="mt-2 text-sm text-slate-300">
          Before placing your order, please share your delivery details.
        </p>
        <form onSubmit={onSubmit} className="mt-6 grid gap-4">
          <label className="grid gap-2 text-sm">
            <span className="text-slate-300">Name</span>
            <input
              required
              value={form.fullName}
              onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))}
              className="rounded-xl border border-white/10 bg-slate-950 px-3 py-2 outline-none ring-violet-400 focus:ring"
              placeholder="Enter your name"
            />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="text-slate-300">Phone</span>
            <input
              required
              value={form.phone}
              onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
              className="rounded-xl border border-white/10 bg-slate-950 px-3 py-2 outline-none ring-violet-400 focus:ring"
              placeholder="Enter your phone"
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
              placeholder="Enter your email"
            />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="text-slate-300">Address</span>
            <input
              required
              value={form.address}
              onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
              className="rounded-xl border border-white/10 bg-slate-950 px-3 py-2 outline-none ring-violet-400 focus:ring"
              placeholder="Enter your address"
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
              placeholder="Enter password"
            />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="text-slate-300">Confirm password</span>
            <input
              type="password"
              required
              minLength={6}
              value={form.confirmPassword}
              onChange={(e) => setForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
              className="rounded-xl border border-white/10 bg-slate-950 px-3 py-2 outline-none ring-violet-400 focus:ring"
              placeholder="Confirm password"
            />
          </label>
          {error ? <p className="text-sm text-rose-300">{error}</p> : null}
          {message ? <p className="text-sm text-emerald-300">{message}</p> : null}
          <button
            type="submit"
            disabled={loading}
            className="mt-3 rounded-xl bg-violet-500 px-4 py-3 text-center font-semibold hover:bg-violet-400 disabled:opacity-60"
          >
            {loading ? "Creating account..." : "Continue"}
          </button>
        </form>
      </ShellCard>
    </main>
  );
}
