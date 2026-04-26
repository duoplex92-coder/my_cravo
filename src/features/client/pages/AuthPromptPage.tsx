import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ShellCard } from "@/components/ui/ShellCard";

export function AuthPromptPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    email: "",
    address: "",
  });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    localStorage.setItem("cravo_client_profile", JSON.stringify(form));
    navigate("/client/checkout");
  };

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 md:px-8">
      <ShellCard>
        <h1 className="text-2xl font-semibold">Complete your profile</h1>
        <p className="mt-2 text-sm text-slate-300">
          To place order, please share your basic details.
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
            <span className="text-slate-300">Phone number</span>
            <input
              required
              value={form.phone}
              onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
              className="rounded-xl border border-white/10 bg-slate-950 px-3 py-2 outline-none ring-violet-400 focus:ring"
              placeholder="Enter phone number"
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
              placeholder="Enter email"
            />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="text-slate-300">Address</span>
            <input
              required
              value={form.address}
              onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
              className="rounded-xl border border-white/10 bg-slate-950 px-3 py-2 outline-none ring-violet-400 focus:ring"
              placeholder="Enter address"
            />
          </label>
          <button
            type="submit"
            className="mt-3 rounded-xl bg-violet-500 px-4 py-3 text-center font-semibold hover:bg-violet-400"
          >
            Continue to checkout
          </button>
        </form>
      </ShellCard>
    </main>
  );
}
