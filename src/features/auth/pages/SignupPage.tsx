import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { SignupForm } from "@/components/signup-form";
import { useAppSession } from "@/context/AppSessionContext";
import { signupWithRole } from "@/lib/auth";
import type { UserRole } from "@/types/domain";

export function SignupPage() {
  const navigate = useNavigate();
  const { refreshRole } = useAppSession();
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

    await refreshRole();
    navigate("/restaurant/onboarding", { replace: true });
  };

  return (
    <main className="grid min-h-[calc(100vh-64px)] lg:grid-cols-2">
      <div className="flex flex-col justify-center px-6 py-10 md:px-10">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 text-sm font-semibold">Cravo Prime</div>
          <SignupForm
            values={{
              fullName: form.fullName,
              phone: form.phone,
              restaurantName: form.restaurantName,
              email: form.email,
              password: form.password,
            }}
            loading={loading}
            error={error}
            message={message}
            onSubmit={onSubmit}
            onFieldChange={(field, value) => setForm((prev) => ({ ...prev, [field]: value }))}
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
