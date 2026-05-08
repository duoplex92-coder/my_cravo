import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type SignupFormValues = {
  fullName: string;
  phone: string;
  restaurantName: string;
  email: string;
  password: string;
};

type SignupFormProps = Omit<React.ComponentProps<"form">, "onSubmit"> & {
  values: SignupFormValues;
  loading?: boolean;
  error?: string | null;
  message?: string | null;
  onFieldChange: (field: keyof SignupFormValues, value: string) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
};

export function SignupForm({
  className,
  values,
  loading = false,
  error = null,
  message = null,
  onFieldChange,
  onSubmit,
  ...props
}: SignupFormProps) {
  return (
    <form className={cn("flex flex-col gap-6", className)} onSubmit={onSubmit} {...props}>
      <FieldGroup>
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="text-2xl font-bold">Create your restaurant account</h1>
          <p className="text-sm text-balance text-muted-foreground">
            Fill in the details below to continue.
          </p>
        </div>

        <Field>
          <FieldLabel htmlFor="fullName">Full name</FieldLabel>
          <Input
            id="fullName"
            required
            value={values.fullName}
            onChange={(event) => onFieldChange("fullName", event.target.value)}
            placeholder="Enter full name"
            className="bg-background"
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="phone">Phone</FieldLabel>
          <Input
            id="phone"
            required
            value={values.phone}
            onChange={(event) => onFieldChange("phone", event.target.value)}
            placeholder="+92..."
            className="bg-background"
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="restaurantName">Restaurant name</FieldLabel>
          <Input
            id="restaurantName"
            required
            value={values.restaurantName}
            onChange={(event) => onFieldChange("restaurantName", event.target.value)}
            placeholder="Enter restaurant name"
            className="bg-background"
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input
            id="email"
            type="email"
            required
            value={values.email}
            onChange={(event) => onFieldChange("email", event.target.value)}
            placeholder="you@example.com"
            className="bg-background"
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <Input
            id="password"
            type="password"
            minLength={6}
            required
            value={values.password}
            onChange={(event) => onFieldChange("password", event.target.value)}
            placeholder="Minimum 6 characters"
            className="bg-background"
          />
        </Field>

        {error ? <p className="text-sm text-rose-300">{error}</p> : null}
        {message ? <p className="text-sm text-emerald-300">{message}</p> : null}

        <Field>
          <Button type="submit" disabled={loading}>
            {loading ? "Creating account..." : "Create account"}
          </Button>
        </Field>

        <FieldDescription className="text-center">
          Already have an account?{" "}
          <Link to="/auth/login" className="underline underline-offset-4">
            Sign in
          </Link>
        </FieldDescription>
      </FieldGroup>
    </form>
  );
}
